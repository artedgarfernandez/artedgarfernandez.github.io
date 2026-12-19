package com.artedgar.contenido

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobParameters
import android.app.job.JobService
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL

private const val WORKER_URL = "https://panel-contenido.artedgarfernandez.workers.dev"

class ColaOfflineService : JobService() {
    private val handler = Handler(Looper.getMainLooper())

    @Volatile
    private var ocupado = false

    override fun onStartJob(params: JobParameters): Boolean {
        if (ocupado) return false
        ocupado = true
        Thread {
            var reprogramar = false
            try {
                val prefs = getSharedPreferences("contenido", Context.MODE_PRIVATE)
                val token = prefs.getString("token", "") ?: ""
                if (token.isNotBlank()) reprogramar = procesarCola(prefs, token)
            } catch (_: Exception) {
            } finally {
                ocupado = false
                handler.post { jobFinished(params, reprogramar) }
            }
        }.start()
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean {
        ocupado = false
        return true
    }

    private fun procesarCola(prefs: android.content.SharedPreferences, token: String): Boolean {
        var lock: java.nio.channels.FileLock? = null
        try {
            lock = try {
                RandomAccessFile(File(filesDir, "cola-offline.lock"), "rw").channel.tryLock()
            } catch (_: Exception) {
                null
            }
            if (lock == null) return false
            val cola = try { JSONArray(prefs.getString("colaOffline", "[]") ?: "[]") } catch (_: Exception) { JSONArray() }
            if (cola.length() == 0) return false
            var publicados = 0
            var corteRed = false
            var ultimoError = ""
            val pendientes = JSONArray()
            for (i in 0 until cola.length()) {
                val item = cola.optJSONObject(i) ?: continue
                if (corteRed) {
                    pendientes.put(item)
                    continue
                }
                val id = item.optString("id")
                val res = try { publicarItem(item, token) } catch (e: Exception) { Pair(false, e.message ?: "Error al publicar.") }
                if (res.first) {
                    publicados++
                    File(File(filesDir, "cola-offline"), id).deleteRecursively()
                } else {
                    item.put("intentos", item.optInt("intentos") + 1)
                    item.put("error", res.second)
                    pendientes.put(item)
                    ultimoError = res.second
                    if (esErrorRed(res.second)) corteRed = true
                }
            }
            prefs.edit().putString("colaOffline", pendientes.toString()).apply()
            if (publicados > 0) {
                prefs.edit().putLong("colaUltimaPublicacion", System.currentTimeMillis()).apply()
                val texto = if (publicados == 1) "Se publicó 1 borrador guardado sin conexión." else "Se publicaron ${publicados} borradores guardados sin conexión."
                notificar("Borradores publicados", texto)
            } else if (ultimoError.isNotBlank() && !corteRed) {
                notificar("No se pudo publicar un borrador", ultimoError.take(180))
            }
            return corteRed && pendientes.length() > 0
        } finally {
            try { lock?.release() } catch (_: Exception) { }
        }
    }

    private fun publicarItem(item: JSONObject, token: String): Pair<Boolean, String> {
        val tipo = item.optString("tipo")
        val esNueva = item.optBoolean("esNueva")
        val slug = item.optString("slug")
        val campos = item.optJSONObject("campos") ?: JSONObject()
        val arrFotos = item.optJSONArray("fotos") ?: JSONArray()
        val fotosPayload = JSONArray()
        for (i in 0 until arrFotos.length()) {
            val f = arrFotos.optJSONObject(i) ?: continue
            if (f.optString("tipo") == "existente") {
                if (tipo == "obra") {
                    fotosPayload.put(JSONObject().put("tipo", "existente").put("indice", f.optInt("indice")))
                } else {
                    val obj = JSONObject().put("tipo", "existente").put("id", f.optInt("id"))
                    if (f.optBoolean("captionCargado")) obj.put("caption", f.optString("caption").trim())
                    fotosPayload.put(obj)
                }
            } else {
                val archivo = File(f.optString("archivo"))
                if (!archivo.exists()) return Pair(false, "Una foto del borrador ya no está disponible.")
                val nombre = f.optString("nombre", "foto.jpg")
                val subida = subirFoto(archivo, nombre, token)
                if (!subida.first) return Pair(false, subida.second)
                val obj = JSONObject().put("tipo", "nueva").put("key", subida.second).put("nombre", nombre)
                if (tipo == "diario") obj.put("caption", f.optString("caption").trim())
                fotosPayload.put(obj)
            }
        }
        if (fotosPayload.length() == 0) return Pair(false, "El borrador no tiene fotos.")
        val payload = JSONObject()
            .put("modo", if (esNueva) "crear" else "editar")
            .put("slug", if (esNueva) JSONObject.NULL else slug)
            .put("campos", campos)
            .put("fotos", fotosPayload)
            .put("portada", item.optInt("portada"))
        if (tipo == "obra") payload.put("cambiosFotos", item.optBoolean("cambiosFotos", true))
        val endpoint = if (tipo == "diario") "publicar-diario" else "publicar-obra"
        val job = crearJob(token, endpoint, payload)
        if (!job.first) return Pair(false, job.second)
        return esperarTrabajo(job.second)
    }

    private fun subirFoto(archivo: File, nombre: String, token: String): Pair<Boolean, String> {
        var conn: HttpURLConnection? = null
        try {
            val bytes = archivo.readBytes()
            if (bytes.isEmpty()) return Pair(false, "La foto está vacía.")
            if (bytes.size > 25 * 1024 * 1024) return Pair(false, "La foto supera 25 MB.")
            val mime = when {
                nombre.lowercase().endsWith(".png") -> "image/png"
                nombre.lowercase().endsWith(".webp") -> "image/webp"
                else -> "image/jpeg"
            }
            val limite = "----Contenido" + System.currentTimeMillis()
            val nombreSeguro = nombre.replace("\"", "").replace("\n", " ").ifBlank { "foto.jpg" }
            val cabecera = "--$limite\r\nContent-Disposition: form-data; name=\"archivo\"; filename=\"$nombreSeguro\"\r\nContent-Type: $mime\r\n\r\n"
            val cierre = "\r\n--$limite--\r\n"
            val cabeceraBytes = cabecera.toByteArray(Charsets.UTF_8)
            val cierreBytes = cierre.toByteArray(Charsets.UTF_8)
            conn = URL("$WORKER_URL/api/subir").openConnection() as HttpURLConnection
            conn.requestMethod = "POST"
            conn.connectTimeout = 20000
            conn.readTimeout = 90000
            conn.doOutput = true
            conn.setRequestProperty("Authorization", "Bearer $token")
            conn.setRequestProperty("Accept", "application/json")
            conn.setRequestProperty("Content-Type", "multipart/form-data; boundary=$limite")
            conn.setFixedLengthStreamingMode(cabeceraBytes.size + bytes.size + cierreBytes.size)
            conn.outputStream.use { out ->
                out.write(cabeceraBytes)
                out.write(bytes)
                out.write(cierreBytes)
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            if (code !in 200..299) return Pair(false, "No se pudo subir la foto ($code): ${mensajeError(body)}")
            val j = JSONObject(body)
            if (!j.optBoolean("ok")) return Pair(false, j.optString("error", "No se pudo subir la foto."))
            val key = j.optString("key")
            if (key.isBlank()) return Pair(false, "El Worker no devolvió la foto.")
            return Pair(true, key)
        } catch (e: Exception) {
            return Pair(false, "No se pudo subir la foto: ${e.message ?: "error de red"}")
        } finally {
            conn?.disconnect()
        }
    }

    private fun crearJob(token: String, endpoint: String, payload: JSONObject): Pair<Boolean, String> {
        var conn: HttpURLConnection? = null
        try {
            conn = URL("$WORKER_URL/api/$endpoint").openConnection() as HttpURLConnection
            conn.requestMethod = "POST"
            conn.connectTimeout = 20000
            conn.readTimeout = 35000
            conn.doOutput = true
            conn.setRequestProperty("Authorization", "Bearer $token")
            conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            conn.setRequestProperty("Accept", "application/json")
            val bytes = payload.toString().toByteArray(Charsets.UTF_8)
            conn.setFixedLengthStreamingMode(bytes.size)
            conn.outputStream.use { it.write(bytes) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            if (code !in 200..299) return Pair(false, "No se pudo iniciar la publicación ($code): ${mensajeError(body)}")
            val j = JSONObject(body)
            if (!j.optBoolean("ok")) return Pair(false, j.optString("error", "No se pudo publicar."))
            val jobToken = j.optString("jobToken")
            if (jobToken.isBlank()) return Pair(false, "El Worker no devolvió el trabajo.")
            return Pair(true, jobToken)
        } catch (e: Exception) {
            return Pair(false, "No se pudo contactar con el Worker: ${e.message ?: "error de red"}")
        } finally {
            conn?.disconnect()
        }
    }

    private fun esperarTrabajo(jobToken: String): Pair<Boolean, String> {
        val fin = System.currentTimeMillis() + 4 * 60 * 1000
        while (System.currentTimeMillis() < fin) {
            var conn: HttpURLConnection? = null
            try {
                conn = URL("$WORKER_URL/api/trabajo/$jobToken").openConnection() as HttpURLConnection
                conn.requestMethod = "GET"
                conn.connectTimeout = 15000
                conn.readTimeout = 25000
                conn.setRequestProperty("Accept", "application/json")
                val code = conn.responseCode
                if (code == 404) return Pair(true, "")
                if (code == 200) {
                    val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                    val j = JSONObject(body)
                    val m = j.optJSONObject("manifest")
                    if (m != null && m.optString("estado") == "error") {
                        return Pair(false, m.optString("error", "No se pudo publicar."))
                    }
                }
            } catch (e: Exception) {
                return Pair(false, "Sin conexión durante la publicación: ${e.message ?: "error de red"}")
            } finally {
                conn?.disconnect()
            }
            try { Thread.sleep(3000) } catch (_: InterruptedException) { return Pair(false, "Publicación interrumpida.") }
        }
        return Pair(false, "La publicación está tardando más de lo normal.")
    }

    private fun esErrorRed(mensaje: String): Boolean {
        val m = mensaje.lowercase()
        return m.contains("sin conexión") || m.contains("no se pudo contactar") || m.contains("no se pudo subir") ||
            m.contains("timeout") || m.contains("timed out") || m.contains("unable to resolve host") ||
            m.contains("failed to connect") || m.contains("connection") || m.contains("network") || m.contains("(-1)")
    }

    private fun mensajeError(body: String): String {
        if (body.isBlank()) return ""
        return try {
            val j = JSONObject(body)
            val e = j.optString("error")
            if (e.isNotBlank()) e else j.optString("message")
        } catch (_: Exception) {
            body.take(160)
        }
    }

    private fun notificar(titulo: String, texto: String) {
        try {
            if (!getSharedPreferences("contenido", Context.MODE_PRIVATE).getBoolean("notificarCola", true)) return
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (Build.VERSION.SDK_INT >= 26) {
                nm.createNotificationChannel(NotificationChannel("cola_offline", "Borradores sin conexión", NotificationManager.IMPORTANCE_DEFAULT))
            }
            val intent = Intent(this, MainActivity::class.java)
            val pi = PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, "cola_offline") else Notification.Builder(this)
            builder.setSmallIcon(R.drawable.ic_cola_offline)
                .setContentTitle(titulo)
                .setContentText(texto)
                .setStyle(Notification.BigTextStyle().bigText(texto))
                .setContentIntent(pi)
                .setAutoCancel(true)
            nm.notify(9901, builder.build())
        } catch (_: Exception) {
        }
    }
}
