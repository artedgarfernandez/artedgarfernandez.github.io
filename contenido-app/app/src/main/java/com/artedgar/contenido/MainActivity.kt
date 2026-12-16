package com.artedgar.contenido

import android.app.Activity
import android.content.Context
import android.content.SharedPreferences
import android.content.res.ColorStateList
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.Base64
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class MainActivity : Activity() {

    private companion object {
        const val OWNER = "artedgarfernandez"
        const val REPO = "artedgarfernandez.github.io"
        const val HTML_BASE = "https://artedgarfernandez.github.io"
        val ACCENT = Color.parseColor("#004D91")
        val INK = Color.parseColor("#111111")
        val MUTED = Color.parseColor("#6B6862")
        val BG = Color.parseColor("#FAF9F6")
        val LINE = Color.parseColor("#E5E1D8")
        val SOFT = Color.parseColor("#EFEAE1")
    }

    private lateinit var prefs: SharedPreferences
    private var token: String = ""
    private var obras: JSONArray? = null
    private val executor = Executors.newSingleThreadExecutor()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = getSharedPreferences("contenido", Context.MODE_PRIVATE)
        token = prefs.getString("token", "") ?: ""
        window.statusBarColor = BG
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        if (token.isBlank()) {
            mostrarLogin()
        } else {
            cargarObras()
        }
    }

    // ---------------------------------------------------------------------
    // Utilidades de interfaz
    // ---------------------------------------------------------------------
    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun pantalla(): Pair<ScrollView, LinearLayout> {
        val scroll = ScrollView(this)
        scroll.setBackgroundColor(BG)
        scroll.isFillViewport = true
        val col = LinearLayout(this)
        col.orientation = LinearLayout.VERTICAL
        col.setPadding(dp(22), dp(26), dp(22), dp(36))
        scroll.addView(col)
        return Pair(scroll, col)
    }

    private fun tv(txt: String, sp: Float, color: Int = INK, bold: Boolean = false): TextView {
        val v = TextView(this)
        v.text = txt
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
        v.setTextColor(color)
        v.setTypeface(Typeface.create("sans-serif", if (bold) Typeface.BOLD else Typeface.NORMAL))
        v.setLineSpacing(0f, 1.2f)
        return v
    }

    private fun editText(hint: String, value: String, inputType: Int = InputType.TYPE_CLASS_TEXT, multiLine: Boolean = false): EditText {
        val e = EditText(this)
        e.hint = hint
        e.setText(value)
        e.inputType = inputType or if (multiLine) InputType.TYPE_TEXT_FLAG_MULTI_LINE else InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
        e.setTextColor(INK)
        e.setHintTextColor(MUTED)
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
        e.setBackgroundColor(Color.WHITE)
        e.setPadding(dp(12), dp(10), dp(12), dp(10))
        if (multiLine) {
            e.minLines = 3
            e.gravity = Gravity.TOP or Gravity.START
            e.setSingleLine(false)
        } else {
            e.setSingleLine(true)
        }
        return e
    }

    private fun boton(txt: String, primary: Boolean = true): Button {
        val b = Button(this)
        b.text = txt
        b.isAllCaps = false
        b.setTextColor(if (primary) Color.WHITE else ACCENT)
        b.backgroundTintList = ColorStateList.valueOf(if (primary) ACCENT else SOFT)
        b.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL))
        b.textSize = 15f
        b.minHeight = dp(48)
        b.minimumHeight = dp(48)
        b.setPadding(dp(16), dp(10), dp(16), dp(10))
        return b
    }

    private fun lp(top: Int = 0, bottom: Int = 0): LinearLayout.LayoutParams {
        val p = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        p.setMargins(0, dp(top), 0, dp(bottom))
        return p
    }

    private fun separador(): View {
        val v = View(this)
        v.setBackgroundColor(LINE)
        v.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)).apply {
            setMargins(0, dp(12), 0, dp(12))
        }
        return v
    }

    private fun agregarCampo(col: LinearLayout, label: String, campo: View) {
        col.addView(tv(label.uppercase(), 11f, MUTED, true).apply {
            letterSpacing = 0.12f
            layoutParams = lp(14, 6)
        })
        col.addView(campo, lp(0, 12))
    }

    private fun agregarCabecera(col: LinearLayout, titulo: String, subtitulo: String) {
        val marca = tv("EDGAR FERNÁNDEZ · CONTENIDO", 10f, ACCENT, true)
        marca.letterSpacing = 0.16f
        col.addView(marca, lp(0, 4))
        col.addView(tv(titulo, 29f, INK, true), lp(0, 2))
        col.addView(tv(subtitulo, 14f, MUTED), lp(0, 0))
        col.addView(separador())
    }

    private fun mostrarErrorEn(col: LinearLayout, mensaje: String) {
        runOnUiThread {
            col.removeAllViews()
            agregarCabecera(col, "Algo falló", "No se pudo completar la acción")
            col.addView(tv(mensaje, 14f, INK), lp(12, 16))
            val reintentar = boton("Volver a intentar")
            reintentar.setOnClickListener { cargarObras() }
            col.addView(reintentar, lp(0, 8))
        }
    }

    // ---------------------------------------------------------------------
    // Login
    // ---------------------------------------------------------------------
    private fun mostrarLogin(mensaje: String? = null) {
        val (scroll, col) = pantalla()
        agregarCabecera(col, "Contenido", "Administra las obras del portafolio desde el teléfono")

        val tokenEdit = editText("Token de GitHub", "", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        agregarCampo(col, "Token de acceso", tokenEdit)

        val nota = tv(
            "Crea un token fine-grained de GitHub con acceso al repositorio $OWNER/$REPO y permiso Contents: Read and write. " +
                "El token se guarda solo en este teléfono.\n\n" +
                "Al guardar una obra, el cambio se publica automáticamente en el sitio (tarda aproximadamente 1–2 minutos).",
            13f, MUTED
        )
        col.addView(nota, lp(0, 14))

        val estado = tv(mensaje ?: "", 13f, Color.parseColor("#A33A2A"))
        col.addView(estado, lp(0, 8))

        val entrar = boton("Entrar")
        col.addView(entrar, lp(4, 0))

        entrar.setOnClickListener {
            val valor = tokenEdit.text.toString().trim()
            if (valor.isEmpty()) {
                estado.text = "Escribe el token de GitHub."
                return@setOnClickListener
            }
            entrar.isEnabled = false
            estado.setTextColor(MUTED)
            estado.text = "Comprobando token…"
            executor.execute {
                val r = GitHubApi.request("GET", "https://api.github.com/repos/$OWNER/$REPO", valor, null)
                runOnUiThread {
                    if (r.code == 200) {
                        token = valor
                        prefs.edit().putString("token", token).apply()
                        cargarObras()
                    } else {
                        entrar.isEnabled = true
                        estado.setTextColor(Color.parseColor("#A33A2A"))
                        estado.text = when (r.code) {
                            401 -> "Token inválido o caducado."
                            403 -> "El token no tiene acceso al repositorio."
                            404 -> "No se encontró el repositorio. Revisa los permisos del token."
                            -1 -> "Sin conexión: ${r.error}"
                            else -> "No se pudo validar el token (${r.code}). ${GitHubApi.mensaje(r.body)}"
                        }
                    }
                }
            }
        }

        setContentView(scroll)
    }

    // ---------------------------------------------------------------------
    // Lista de obras
    // ---------------------------------------------------------------------
    private fun cargarObras() {
        val (scroll, col) = pantalla()
        agregarCabecera(col, "Obras", "Cargando las obras…")
        val contenido = LinearLayout(this)
        contenido.orientation = LinearLayout.VERTICAL
        col.addView(contenido, lp(0, 0))
        val cargando = tv("Cargando…", 14f, MUTED)
        contenido.addView(cargando, lp(18, 0))
        setContentView(scroll)

        executor.execute {
            val r = GitHubApi.request("GET", "$HTML_BASE/obras-datos.js?t=${System.currentTimeMillis()}", null, null)
            if (r.code != 200) {
                runOnUiThread { mostrarErrorEn(col, "No se pudieron cargar las obras. ${GitHubApi.mensaje(r.body)}") }
                return@execute
            }
            try {
                val arr = parsearObras(r.body)
                runOnUiThread {
                    obras = arr
                    mostrarLista(col, arr)
                }
            } catch (e: Exception) {
                runOnUiThread { mostrarErrorEn(col, "No se pudo leer la lista de obras. ${e.message ?: ""}") }
            }
        }
    }

    private fun parsearObras(raw: String): JSONArray {
        val ini = raw.indexOf('[')
        val fin = raw.lastIndexOf(']')
        if (ini < 0 || fin <= ini) throw IllegalStateException("Formato de obras-datos.js no reconocido")
        return JSONArray(raw.substring(ini, fin + 1))
    }

    private fun mostrarLista(col: LinearLayout, arr: JSONArray) {
        col.removeAllViews()
        agregarCabecera(col, "Obras", "${arr.length()} obras publicadas · toca una para editar")

        val acciones = LinearLayout(this)
        acciones.orientation = LinearLayout.HORIZONTAL
        acciones.weightSum = 2f
        val actualizar = boton("Actualizar", false)
        val salir = boton("Cerrar sesión", false)
        acciones.addView(actualizar, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6) })
        acciones.addView(salir, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(6) })
        col.addView(acciones, lp(12, 14))

        val buscar = editText("Buscar por título o técnica", "")
        col.addView(buscar, lp(0, 12))

        val lista = LinearLayout(this)
        lista.orientation = LinearLayout.VERTICAL
        col.addView(lista, lp(0, 0))

        val render = {
            val filtro = buscar.text.toString().trim().lowercase()
            lista.removeAllViews()
            var visibles = 0
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val t = o.optString("t")
                val te = o.optString("te")
                if (filtro.isNotEmpty() && !t.lowercase().contains(filtro) && !te.lowercase().contains(filtro)) continue
                visibles++
                val fila = LinearLayout(this)
                fila.orientation = LinearLayout.VERTICAL
                fila.setPadding(dp(14), dp(13), dp(14), dp(13))
                fila.setBackgroundColor(Color.WHITE)
                fila.addView(tv(t, 16f, INK, true))
                val sub = if (o.optString("m").isBlank()) te else "$te · ${o.optString("m")}"
                fila.addView(tv(sub, 12f, MUTED).apply { layoutParams = lp(3, 0) })
                fila.setOnClickListener { abrirEditor(JSONObject(o.toString())) }
                lista.addView(fila, lp(0, 8))
            }
            if (visibles == 0) {
                lista.addView(tv("No hay obras que coincidan con la búsqueda.", 14f, MUTED), lp(12, 0))
            }
        }

        buscar.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { render() }
            override fun afterTextChanged(s: Editable?) {}
        })

        actualizar.setOnClickListener { cargarObras() }
        salir.setOnClickListener {
            prefs.edit().remove("token").apply()
            token = ""
            mostrarLogin("Sesión cerrada.")
        }

        render()
        setContentView(col.parent as ScrollView)
    }

    // ---------------------------------------------------------------------
    // Editor de obra
    // ---------------------------------------------------------------------
    private fun abrirEditor(original: JSONObject) {
        val slug = original.optString("slug")
        val (scroll, col) = pantalla()

        val filaTop = LinearLayout(this)
        filaTop.orientation = LinearLayout.HORIZONTAL
        filaTop.gravity = Gravity.CENTER_VERTICAL
        val volver = boton("← Volver", false)
        volver.setOnClickListener { cargarObras() }
        filaTop.addView(volver, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        val slugTv = tv("/obras/$slug.html", 11f, MUTED)
        slugTv.setPadding(dp(10), 0, 0, 0)
        filaTop.addView(slugTv, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        col.addView(filaTop, lp(0, 12))

        col.addView(tv("Editar obra", 27f, INK, true), lp(0, 2))
        col.addView(tv("Los cambios se publican en la web al guardar", 13f, MUTED), lp(0, 16))

        val tEdit = editText("Título", original.optString("t"))
        agregarCampo(col, "Título", tEdit)

        val teEdit = editText("Técnica", original.optString("te"))
        agregarCampo(col, "Técnica", teEdit)

        val mEdit = editText("Medidas, por ejemplo 60 × 80 cm", original.optString("m"))
        agregarCampo(col, "Medidas", mEdit)

        // Categoría
        val cActual = original.optString("c")
        val opciones = mutableListOf("oleo" to "Óleo", "acrilico" to "Acrílico", "dibujo" to "Dibujo")
        if (cActual.isNotEmpty() && opciones.none { it.first == cActual }) opciones.add(cActual to cActual)
        val spinner = Spinner(this)
        val adapter = ArrayAdapter(this, android.R.layout.simple_spinner_item, opciones.map { it.second })
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
        spinner.adapter = adapter
        spinner.setSelection(opciones.indexOfFirst { it.first == cActual }.coerceAtLeast(0))
        spinner.setBackgroundColor(Color.WHITE)
        spinner.setPadding(dp(4), 0, dp(4), 0)
        agregarCampo(col, "Categoría", spinner)

        val altEdit = editText("Texto alternativo para SEO", original.optString("alt"), InputType.TYPE_CLASS_TEXT, true)
        agregarCampo(col, "Texto alternativo", altEdit)

        // Imágenes actuales (solo lectura en esta primera versión)
        val nVistas = original.optJSONArray("v")?.length() ?: 0
        val nFotos = if (nVistas > 0) nVistas else 1
        col.addView(tv("Imágenes", 11f, MUTED, true).apply { letterSpacing = 0.12f }, lp(2, 6))
        val fotoTexto = tv("$nFotos ${if (nFotos == 1) "vista" else "vistas"} · se conservan al guardar", 13f, MUTED)
        col.addView(fotoTexto, lp(0, 8))

        val portada = original.optString("g")
        if (portada.isNotEmpty()) {
            val imagen = ImageView(this)
            imagen.adjustViewBounds = true
            imagen.scaleType = ImageView.ScaleType.FIT_CENTER
            imagen.setBackgroundColor(SOFT)
            imagen.contentDescription = "Imagen principal de ${original.optString("t")}"
            imagen.layoutParams = lp(0, 14)
            col.addView(imagen)
            executor.execute {
                try {
                    val url = URL("$HTML_BASE/imagenes/$portada")
                    url.openStream().use { stream ->
                        val bmp = BitmapFactory.decodeStream(stream)
                        if (bmp != null) {
                            runOnUiThread {
                                imagen.setImageBitmap(bmp)
                                imagen.layoutParams = lp(0, 14)
                            }
                        }
                    }
                } catch (_: Exception) {
                }
            }
        }

        val estado = tv("", 13f, MUTED)
        col.addView(estado, lp(8, 8))

        val guardar = boton("Guardar y publicar")
        col.addView(guardar, lp(4, 0))

        guardar.setOnClickListener {
            val t = tEdit.text.toString().trim()
            val te = teEdit.text.toString().trim()
            if (t.isEmpty() || te.isEmpty()) {
                estado.setTextColor(Color.parseColor("#A33A2A"))
                estado.text = "El título y la técnica son obligatorios."
                return@setOnClickListener
            }
            val c = opciones[spinner.selectedItemPosition].first
            val m = mEdit.text.toString().trim()
            val alt = altEdit.text.toString().trim()
            guardar.isEnabled = false
            estado.setTextColor(MUTED)
            estado.text = "Guardando y publicando…"
            tEdit.isEnabled = false
            teEdit.isEnabled = false
            mEdit.isEnabled = false
            altEdit.isEnabled = false
            spinner.isEnabled = false

            executor.execute {
                val resultado = guardarObra(slug, t, te, m, c, alt)
                runOnUiThread {
                    if (resultado.primero) {
                        estado.setTextColor(ACCENT)
                        estado.text = "Guardado. La web se publica en aproximadamente 1–2 minutos."
                        guardar.text = "Guardado"
                    } else {
                        estado.setTextColor(Color.parseColor("#A33A2A"))
                        estado.text = resultado.segundo
                        guardar.isEnabled = true
                        tEdit.isEnabled = true
                        teEdit.isEnabled = true
                        mEdit.isEnabled = true
                        altEdit.isEnabled = true
                        spinner.isEnabled = true
                    }
                }
            }
        }

        setContentView(scroll)
    }

    private fun guardarObra(slug: String, t: String, te: String, m: String, c: String, alt: String): Pair<Boolean, String> {
        var ultimoError = "No se pudo guardar."
        for (intento in 0 until 2) {
            val get = GitHubApi.request("GET", "https://api.github.com/repos/$OWNER/$REPO/contents/obras-datos.js?ref=main", token, null)
            if (get.code != 200) {
                return Pair(false, "No se pudo leer obras-datos.js (${get.code}). ${GitHubApi.mensaje(get.body)}")
            }
            try {
                val meta = JSONObject(get.body)
                val sha = meta.getString("sha")
                val contenido = Base64.decode(meta.getString("content"), Base64.DEFAULT).toString(Charsets.UTF_8)
                val arr = parsearObras(contenido)
                var encontrada = false
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    if (o.optString("slug") == slug) {
                        o.put("t", t)
                        o.put("te", te)
                        o.put("m", m)
                        o.put("c", c)
                        o.put("alt", alt)
                        arr.put(i, o)
                        encontrada = true
                        break
                    }
                }
                if (!encontrada) return Pair(false, "No se encontró la obra en el archivo de datos.")
                val nuevo = "window.OBRAS = " + arr.toString() + ";\n"
                val body = JSONObject()
                    .put("message", "App: actualizar obra $slug")
                    .put("content", Base64.encodeToString(nuevo.toByteArray(Charsets.UTF_8), Base64.NO_WRAP))
                    .put("sha", sha)
                    .put("branch", "main")
                val put = GitHubApi.request("PUT", "https://api.github.com/repos/$OWNER/$REPO/contents/obras-datos.js", token, body)
                if (put.code in 200..299) return Pair(true, "")
                if (put.code == 409 || put.code == 422) {
                    ultimoError = "El archivo cambió mientras editabas. Intenta guardar de nuevo."
                    continue
                }
                if (put.code == 401) return Pair(false, "Token inválido o caducado. Cierra sesión y vuelve a entrar.")
                if (put.code == 403) return Pair(false, "El token no tiene permiso para escribir en el repositorio. Activa Contents: Read and write.")
                return Pair(false, "GitHub respondió ${put.code}: ${GitHubApi.mensaje(put.body)}")
            } catch (e: Exception) {
                return Pair(false, "Error al guardar: ${e.message ?: "desconocido"}")
            }
        }
        return Pair(false, ultimoError)
    }
}

// ---------------------------------------------------------------------
// Cliente GitHub
// ---------------------------------------------------------------------
data class Respuesta(val code: Int, val body: String, val error: String? = null)

object GitHubApi {
    fun mensaje(body: String): String {
        if (body.isBlank()) return ""
        return try {
            JSONObject(body).optString("message")
        } catch (_: Exception) {
            body.take(180)
        }
    }

    fun request(method: String, urlStr: String, token: String?, body: JSONObject?): Respuesta {
        var conn: HttpURLConnection? = null
        try {
            val url = URL(urlStr)
            conn = url.openConnection() as HttpURLConnection
            conn.requestMethod = method
            conn.connectTimeout = 20000
            conn.readTimeout = 35000
            conn.setRequestProperty("Accept", "application/vnd.github+json, application/json")
            conn.setRequestProperty("User-Agent", "ContenidoEdgar/0.1")
            conn.setRequestProperty("X-GitHub-Api-Version", "2022-11-28")
            if (!token.isNullOrBlank()) conn.setRequestProperty("Authorization", "Bearer $token")
            if (body != null) {
                conn.doOutput = true
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                val bytes = body.toString().toByteArray(Charsets.UTF_8)
                conn.setFixedLengthStreamingMode(bytes.size)
                conn.outputStream.use { it.write(bytes) }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            return Respuesta(code, text)
        } catch (e: Exception) {
            return Respuesta(-1, "", e.message ?: "Error de red")
        } finally {
            conn?.disconnect()
        }
    }
}
