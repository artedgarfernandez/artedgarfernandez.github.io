package com.artedgar.contenido

import android.animation.ValueAnimator
import android.app.Activity
import android.app.AlertDialog
import android.app.Dialog
import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.content.ComponentName
import android.content.Context
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.StateListDrawable
import android.media.ExifInterface
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.Uri
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.Base64
import android.util.LruCache
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.animation.DecelerateInterpolator
import android.view.Window
import android.view.WindowManager
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.nio.channels.FileLock
import java.text.Normalizer
import java.text.SimpleDateFormat
import java.net.URL
import java.util.concurrent.Executors
import java.util.Locale

class MainActivity : Activity() {

    private companion object {
        const val OWNER = "artedgarfernandez"
        const val REPO = "artedgarfernandez.github.io"
        const val HTML_BASE = "https://artedgarfernandez.github.io"
        const val WORKER_URL = "https://panel-contenido.artedgarfernandez.workers.dev"
        const val REQ_FOTOS = 7001
        const val REQ_CAMARA = 7002
        const val REQ_NOTIFICACIONES = 7003
        const val COLA_JOB_ID = 7301

        var PAPEL = Color.parseColor("#FFFFFF")
        var PAPEL_ALT = Color.parseColor("#F6F6F6")
        var LINEA = Color.parseColor("#E9E9E9")
        var LINEA_FUERTE = Color.parseColor("#D6D6D6")
        var BORDE_CONTROL = Color.parseColor("#8A8A8A")
        var TINTA = Color.parseColor("#101010")
        var TINTA_SUAVE = Color.parseColor("#2E2E2E")
        var APAGADO = Color.parseColor("#6E6E6E")
        var ACENTO = Color.parseColor("#004D91")
        var ACENTO_HOVER = Color.parseColor("#00397B")
        var ACENTO_TEXTO = Color.parseColor("#004885")
        var ACENTO_SUAVE = Color.parseColor("#EDF4FD")
        var ACENTO_BORDE = Color.parseColor("#D3E1F2")
        var ERROR = Color.parseColor("#A33A2A")
    }

    private lateinit var prefs: SharedPreferences
    private var temaOscuro: Boolean = false
    private var token: String = ""
    private var onFotosSeleccionadas: ((List<Uri>) -> Unit)? = null
    private var onCamaraTomada: ((Uri) -> Unit)? = null
    private var camaraUri: Uri? = null
    private var obrasActuales: JSONArray? = null
    private var diarioPosts: JSONArray? = null
    private var diarioHome: MutableSet<String> = mutableSetOf()
    private var diarioCaptions: MutableMap<Int, String> = mutableMapOf()
    private var diarioVersion: String = ""
    private var animacionSkeleton: ValueAnimator? = null
    private val executor = Executors.newSingleThreadExecutor()
    private val imageExecutor = Executors.newFixedThreadPool(3)
    private val cacheImagenes = LruCache<String, Bitmap>(120)
    private var usandoCacheOffline: Boolean = false
    private var volverPapelera: String = "obras"
    private var pantallaActual: String = ""
    private var procesandoCola: Boolean = false
    private var callbackRed: ConnectivityManager.NetworkCallback? = null
    private var ultimaPublicacionColaVista: Long = 0L

    private val outfit400: Typeface by lazy { Typeface.createFromAsset(assets, "fonts/Outfit-400.ttf") }
    private val outfit500: Typeface by lazy { Typeface.createFromAsset(assets, "fonts/Outfit-500.ttf") }
    private val outfit600: Typeface by lazy { Typeface.createFromAsset(assets, "fonts/Outfit-600.ttf") }
    private val dm400: Typeface by lazy { Typeface.createFromAsset(assets, "fonts/DMSans-400.ttf") }
    private val dm500: Typeface by lazy { Typeface.createFromAsset(assets, "fonts/DMSans-500.ttf") }
    private val dm700: Typeface by lazy { Typeface.createFromAsset(assets, "fonts/DMSans-700.ttf") }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = getSharedPreferences("contenido", Context.MODE_PRIVATE)
        temaOscuro = prefs.getBoolean("temaOscuro", false)
        aplicarTema()
        actualizarBarrasSistema()
        token = prefs.getString("token", "") ?: ""
        ultimaPublicacionColaVista = prefs.getLong("colaUltimaPublicacion", 0L)
        registrarCallbackRed()
        if (token.isBlank()) {
            mostrarLogin()
        } else {
            cargarObras()
        }
    }

    private fun registrarCallbackRed() {
        try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val cb = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    runOnUiThread { if (token.isNotBlank()) procesarColaOffline() }
                }
            }
            callbackRed = cb
            cm.registerNetworkCallback(NetworkRequest.Builder().addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build(), cb)
        } catch (_: Exception) { }
    }

    override fun onResume() {
        super.onResume()
        if (token.isNotBlank()) {
            cancelarJobCola()
            val publicada = prefs.getLong("colaUltimaPublicacion", 0L)
            if (publicada > ultimaPublicacionColaVista) {
                ultimaPublicacionColaVista = publicada
                when (pantallaActual) {
                    "obras" -> cargarObras()
                    "diario" -> cargarDiario()
                    "cola" -> cargarColaOffline()
                }
            }
            procesarColaOffline()
        }
    }

    override fun onPause() {
        super.onPause()
        if (token.isNotBlank() && contarColaOffline() > 0) programarJobCola()
    }

    private fun programarJobCola() {
        if (contarColaOffline() == 0) return
        try {
            val js = getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
            val job = JobInfo.Builder(COLA_JOB_ID, ComponentName(this, ColaOfflineService::class.java))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .setBackoffCriteria(15000L, JobInfo.BACKOFF_POLICY_LINEAR)
                .build()
            js.schedule(job)
        } catch (_: Exception) { }
    }

    private fun cancelarJobCola() {
        try {
            (getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler).cancel(COLA_JOB_ID)
        } catch (_: Exception) { }
    }

    private fun solicitarPermisoNotificaciones() {
        if (!prefs.getBoolean("notificarCola", true)) return
        if (Build.VERSION.SDK_INT >= 33) {
            try {
                val perm = android.Manifest.permission.POST_NOTIFICATIONS
                if (checkSelfPermission(perm) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(arrayOf(perm), REQ_NOTIFICACIONES)
                }
            } catch (_: Exception) { }
        }
    }

    override fun onDestroy() {
        try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            callbackRed?.let { cm.unregisterNetworkCallback(it) }
        } catch (_: Exception) { }
        callbackRed = null
        super.onDestroy()
    }

    // ---------------------------------------------------------------------
    // Base visual: tokens del portafolio
    // ---------------------------------------------------------------------
    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun rect(radiusDp: Int, fill: Int, stroke: Int? = null, strokeDp: Int = 1): GradientDrawable {
        val d = GradientDrawable()
        d.shape = GradientDrawable.RECTANGLE
        d.cornerRadius = dp(radiusDp).toFloat()
        d.setColor(fill)
        if (stroke != null) d.setStroke(dp(strokeDp), stroke)
        return d
    }

    private fun fondoInput(): StateListDrawable {
        val sd = StateListDrawable()
        sd.addState(intArrayOf(android.R.attr.state_focused), rect(8, PAPEL, ACENTO))
        sd.addState(intArrayOf(), rect(8, PAPEL, LINEA_FUERTE))
        return sd
    }

    private fun fondoPresionable(): StateListDrawable {
        val sd = StateListDrawable()
        sd.addState(intArrayOf(android.R.attr.state_pressed), rect(8, PAPEL_ALT))
        sd.addState(intArrayOf(android.R.attr.state_focused), rect(8, PAPEL_ALT, ACENTO))
        sd.addState(intArrayOf(), rect(8, Color.TRANSPARENT))
        return sd
    }

    private fun fondoFila(): StateListDrawable {
        val sd = StateListDrawable()
        sd.addState(intArrayOf(android.R.attr.state_pressed), rect(0, PAPEL_ALT))
        sd.addState(intArrayOf(), rect(0, Color.TRANSPARENT))
        return sd
    }

    private fun texto(
        txt: String,
        sp: Float,
        color: Int = TINTA,
        fuente: Typeface = dm400,
        tracking: Float = 0f,
        interlineado: Float = 1.15f
    ): TextView {
        val v = TextView(this)
        v.text = txt
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
        v.setTextColor(color)
        v.typeface = fuente
        v.letterSpacing = tracking
        v.setLineSpacing(0f, interlineado)
        v.includeFontPadding = false
        return v
    }

    private fun etiqueta(txt: String, color: Int = APAGADO): TextView =
        texto(txt.uppercase(), 10f, color, dm500, 0.14f)

    private fun pantalla(): Pair<ScrollView, LinearLayout> {
        val scroll = ScrollView(this)
        scroll.setBackgroundColor(PAPEL)
        scroll.isFillViewport = true
        scroll.overScrollMode = View.OVER_SCROLL_NEVER
        val col = LinearLayout(this)
        col.orientation = LinearLayout.VERTICAL
        col.setPadding(dp(22), dp(24), dp(22), dp(40))
        scroll.addView(col)
        return Pair(scroll, col)
    }

    private fun lp(top: Int = 0, bottom: Int = 0): LinearLayout.LayoutParams {
        val p = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        p.setMargins(0, dp(top), 0, dp(bottom))
        return p
    }

    private fun agregarDivisor(col: LinearLayout, top: Int = 0, bottom: Int = 0) {
        val v = View(this)
        v.setBackgroundColor(LINEA)
        col.addView(v, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)).apply {
            setMargins(0, dp(top), 0, dp(bottom))
        })
    }

    private fun agregarMarca(col: LinearLayout, grande: Boolean = false) {
        col.addView(
            texto("Edgar Fernández", if (grande) 29f else 21f, TINTA, outfit500, -0.01f),
            lp(0, 2)
        )
        col.addView(etiqueta("Artista visual figurativo"), lp(0, 0))
        agregarDivisor(col, 18, 20)
    }

    private fun agregarCabeceraSeccion(col: LinearLayout, eyebrow: String, titulo: String, lead: String? = null) {
        col.addView(etiqueta(eyebrow), lp(0, 7))
        col.addView(texto(titulo, 31f, TINTA, outfit500, -0.02f), lp(0, 5))
        if (!lead.isNullOrBlank()) {
            col.addView(texto(lead, 14f, APAGADO, dm400, 0f, 1.4f), lp(3, 0))
        }
        agregarDivisor(col, 18, 20)
    }

    private fun agregarPie(col: LinearLayout) {
        agregarDivisor(col, 28, 14)
        col.addView(etiqueta("© 2026 Edgar Fernández"), lp(0, 3))
        col.addView(texto("artedgarfernandez.github.io", 11f, APAGADO, dm400))
    }

    private fun aplicarTema() {
        if (!temaOscuro) {
            PAPEL = Color.parseColor("#FFFFFF")
            PAPEL_ALT = Color.parseColor("#F6F6F6")
            LINEA = Color.parseColor("#E9E9E9")
            LINEA_FUERTE = Color.parseColor("#D6D6D6")
            BORDE_CONTROL = Color.parseColor("#8A8A8A")
            TINTA = Color.parseColor("#101010")
            TINTA_SUAVE = Color.parseColor("#2E2E2E")
            APAGADO = Color.parseColor("#6E6E6E")
            ACENTO = Color.parseColor("#004D91")
            ACENTO_HOVER = Color.parseColor("#00397B")
            ACENTO_TEXTO = Color.parseColor("#004885")
            ACENTO_SUAVE = Color.parseColor("#EDF4FD")
            ACENTO_BORDE = Color.parseColor("#D3E1F2")
            ERROR = Color.parseColor("#A33A2A")
        } else {
            PAPEL = Color.parseColor("#0B0B0B")
            PAPEL_ALT = Color.parseColor("#141414")
            LINEA = Color.parseColor("#292929")
            LINEA_FUERTE = Color.parseColor("#3C3C3C")
            BORDE_CONTROL = Color.parseColor("#868686")
            TINTA = Color.parseColor("#F5F5F5")
            TINTA_SUAVE = Color.parseColor("#D8D8D8")
            APAGADO = Color.parseColor("#B0B0B0")
            ACENTO = Color.parseColor("#4C8FD8")
            ACENTO_HOVER = Color.parseColor("#5EA2ED")
            ACENTO_TEXTO = Color.parseColor("#7DBBFF")
            ACENTO_SUAVE = Color.parseColor("#0A1522")
            ACENTO_BORDE = Color.parseColor("#1D3147")
            ERROR = Color.parseColor("#E07A6A")
        }
    }

    private fun actualizarBarrasSistema() {
        window.statusBarColor = PAPEL
        window.navigationBarColor = PAPEL
        var flags = window.decorView.systemUiVisibility
        flags = if (temaOscuro) flags and View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv() else flags or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            flags = if (temaOscuro) flags and View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR.inv() else flags or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        }
        window.decorView.systemUiVisibility = flags
    }

    private fun alternarTema(activa: String) {
        temaOscuro = !temaOscuro
        prefs.edit().putBoolean("temaOscuro", temaOscuro).apply()
        aplicarTema()
        actualizarBarrasSistema()
        if (activa == "diario") cargarDiario() else if (activa == "papelera") cargarPapelera() else cargarObras()
    }

    private fun cerrarSesion() {
        prefs.edit().remove("token").apply()
        token = ""
        mostrarLogin("Sesión cerrada.")
    }

    private fun botonIcono(id: Int, descripcion: String, activo: Boolean = false, onClick: () -> Unit): ImageButton {
        val b = ImageButton(this)
        b.setImageResource(id)
        b.contentDescription = descripcion
        b.scaleType = ImageView.ScaleType.CENTER_INSIDE
        b.setPadding(dp(10), dp(10), dp(10), dp(10))
        b.background = if (activo) {
            EstadoPresionado(8, ACENTO_SUAVE, ACENTO_BORDE, ACENTO_BORDE).crear()
        } else {
            fondoPresionable()
        }
        b.setColorFilter(if (activo) ACENTO_TEXTO else APAGADO)
        b.layoutParams = LinearLayout.LayoutParams(dp(48), dp(48))
        b.setOnClickListener { onClick() }
        b.setOnLongClickListener {
            avisoCorto(descripcion)
            true
        }
        return b
    }

    private fun crearBarraInferior(activa: String, onRefresh: () -> Unit): LinearLayout {
        val barra = LinearLayout(this)
        barra.orientation = LinearLayout.HORIZONTAL
        barra.gravity = Gravity.CENTER_VERTICAL
        barra.setBackgroundColor(PAPEL)
        barra.setPadding(dp(6), dp(6), dp(6), dp(8))

        val enDiario = activa == "diario" || (activa == "papelera" && volverPapelera == "diario")
        val navObras = botonIcono(R.drawable.ic_obras, "Obras", activa == "obras") { cargarObras() }
        val navDiario = botonIcono(R.drawable.ic_diario, "Diario de Taller", activa == "diario") { cargarDiario() }
        val navCategorias = botonIcono(R.drawable.ic_categorias, "Gestionar categorías") {
            if (enDiario) abrirGestorCategoriasDiario() else abrirGestorCategoriasObras()
        }
        val navPapelera = botonIcono(R.drawable.ic_papelera, "Papelera", activa == "papelera") {
            abrirPapelera(if (enDiario) "diario" else "obras")
        }
        val tema = botonIcono(
            if (temaOscuro) R.drawable.ic_sun else R.drawable.ic_moon,
            if (temaOscuro) "Activar modo claro" else "Activar modo oscuro"
        ) { alternarTema(activa) }
        val refrescar = botonIcono(R.drawable.ic_refresh, "Actualizar") { onRefresh() }
        val salir = botonIcono(R.drawable.ic_logout, "Cerrar sesión") { cerrarSesion() }

        val botones = listOf(navObras, navDiario, navCategorias, navPapelera, tema, refrescar, salir)
        botones.forEach { b ->
            barra.addView(b, LinearLayout.LayoutParams(0, dp(48), 1f))
        }
        return barra
    }

    private fun mostrarConBarra(scroll: ScrollView, barra: View) {
        val padre = scroll.parent
        if (padre is ViewGroup) padre.removeView(scroll)
        val root = LinearLayout(this)
        root.orientation = LinearLayout.VERTICAL
        root.setBackgroundColor(PAPEL)
        root.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        val linea = View(this)
        linea.setBackgroundColor(LINEA)
        root.addView(linea, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)))
        root.addView(barra, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        setContentView(root)
    }

    private fun editText(
        hint: String,
        value: String,
        inputType: Int = InputType.TYPE_CLASS_TEXT,
        multiLine: Boolean = false
    ): EditText {
        val e = EditText(this)
        e.hint = hint
        e.setText(value)
        e.inputType = inputType or if (multiLine) InputType.TYPE_TEXT_FLAG_MULTI_LINE else InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
        e.setTextColor(TINTA)
        e.setHintTextColor(APAGADO)
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
        e.typeface = dm400
        e.background = fondoInput()
        e.setPadding(dp(14), dp(13), dp(14), dp(13))
        e.includeFontPadding = false
        e.minHeight = dp(50)
        e.stateListAnimator = null
        if (multiLine) {
            e.minLines = 3
            e.gravity = Gravity.TOP or Gravity.START
            e.setSingleLine(false)
        } else {
            e.setSingleLine(true)
        }
        return e
    }

    private fun boton(txt: String, primario: Boolean = true, compacto: Boolean = false): Button {
        val b = Button(this)
        b.text = txt
        b.isAllCaps = false
        b.setTextColor(if (primario) PAPEL else TINTA)
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, if (compacto) 13f else 15f)
        b.typeface = dm500
        b.letterSpacing = 0.01f
        b.includeFontPadding = false
        b.stateListAnimator = null
        b.minWidth = 0
        b.minimumWidth = 0
        b.minHeight = dp(if (compacto) 42 else 50)
        b.minimumHeight = dp(if (compacto) 42 else 50)
        b.setPadding(dp(if (compacto) 14 else 20), dp(if (compacto) 8 else 12), dp(if (compacto) 14 else 20), dp(if (compacto) 8 else 12))
        b.background = if (primario) {
            EstadoPresionado(8, ACENTO, ACENTO_HOVER, ACENTO).crear()
        } else {
            EstadoPresionado(8, PAPEL, PAPEL_ALT, BORDE_CONTROL).crear()
        }
        return b
    }

    private inner class EstadoPresionado(
        private val radio: Int,
        private val normal: Int,
        private val presionado: Int,
        private val borde: Int
    ) {
        fun crear(): StateListDrawable {
            val sd = StateListDrawable()
            sd.addState(intArrayOf(android.R.attr.state_pressed), rect(radio, presionado, borde))
            sd.addState(intArrayOf(android.R.attr.state_focused), rect(radio, normal, ACENTO))
            sd.addState(intArrayOf(), rect(radio, normal, borde))
            return sd
        }
    }

    private fun enlace(txt: String, color: Int = ACENTO_TEXTO): TextView {
        val t = texto(txt, 14f, color, dm500)
        t.setPadding(dp(6), dp(10), dp(6), dp(10))
        t.background = fondoPresionable()
        t.isClickable = true
        t.isFocusable = true
        return t
    }

    private fun abrirUrl(url: String) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: Exception) {
        }
    }

    private fun agregarCampo(col: LinearLayout, label: String, campo: View) {
        col.addView(etiqueta(label), lp(10, 7))
        col.addView(campo, lp(0, 15))
    }

    private fun estiloChip(chip: Button, activo: Boolean) {
        chip.background = rect(8, if (activo) TINTA else PAPEL, if (activo) TINTA else LINEA)
        chip.setTextColor(if (activo) PAPEL else APAGADO)
    }

    private fun etiquetaCategoria(c: String, cl: String): String {
        if (cl.isNotBlank()) return cl
        return when (c) {
            "oleo" -> "Óleo"
            "acrilico" -> "Acrílico"
            "dibujo" -> "Dibujo"
            else -> c.split('-').filter { it.isNotEmpty() }.joinToString(" ") { parte ->
                parte.replaceFirstChar { ch -> ch.uppercase() }
            }
        }
    }

    private fun normalizarCategoria(texto: String): String {
        val sinAcentos = Normalizer.normalize(texto, Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "")
        return sinAcentos.lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-')
    }

    // ---------------------------------------------------------------------
    // Login
    // ---------------------------------------------------------------------
    private fun mostrarLogin(mensaje: String? = null) {
        pantallaActual = "login"
        val (scroll, col) = pantalla()
        agregarMarca(col, grande = true)

        col.addView(etiqueta("Acceso privado", ACENTO_TEXTO), lp(0, 8))
        col.addView(texto("Contenido", 35f, TINTA, outfit500, -0.02f), lp(0, 8))
        col.addView(
            texto("Edita y publica las obras del portafolio desde el teléfono.", 15f, APAGADO, dm400, 0f, 1.45f),
            lp(0, 24)
        )

        val tokenEdit = editText(
            "Pega aquí tu token de GitHub",
            "",
            InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        )
        val panelAcceso = LinearLayout(this)
        panelAcceso.orientation = LinearLayout.VERTICAL
        panelAcceso.background = rect(16, PAPEL, LINEA)
        panelAcceso.setPadding(dp(16), dp(14), dp(16), dp(14))
        agregarCampo(panelAcceso, "Token de GitHub", tokenEdit)

        col.addView(
            texto(
                "Crea un token fine-grained con acceso al repositorio $OWNER/$REPO y permiso Contents: Read and write. " +
                    "El token se guarda solo en este teléfono.\n\n" +
                    "Al guardar una obra, el cambio se publica automáticamente en la web (tarda aproximadamente 1–2 minutos).",
                13f,
                APAGADO,
                dm400,
                0f,
                1.45f
            ),
            lp(0, 12)
        )

        val linkToken = enlace("Abrir GitHub para crear el token →")
        linkToken.setOnClickListener {
            abrirUrl("https://github.com/settings/personal-access-tokens/new")
        }
        panelAcceso.addView(linkToken, lp(0, 6))

        val estado = texto(mensaje ?: "", 13f, ERROR, dm500, 0f, 1.35f)
        panelAcceso.addView(estado, lp(6, 10))

        val entrar = boton("Entrar")
        panelAcceso.addView(entrar, lp(2, 0))
        col.addView(panelAcceso, lp(2, 4))

        entrar.setOnClickListener {
            val valor = tokenEdit.text.toString().trim()
            if (valor.isEmpty()) {
                estado.setTextColor(ERROR)
                estado.text = "Escribe el token de GitHub."
                return@setOnClickListener
            }
            entrar.isEnabled = false
            estado.setTextColor(APAGADO)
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
                        estado.setTextColor(ERROR)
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

        agregarPie(col)
        setContentView(scroll)
    }

    // ---------------------------------------------------------------------
    // Lista de obras
    // ---------------------------------------------------------------------
    private fun detenerSkeleton() {
        animacionSkeleton?.cancel()
        animacionSkeleton = null
    }

    private fun mostrarSkeletonLista(col: LinearLayout, filas: Int = 4) {
        detenerSkeleton()
        val cont = LinearLayout(this)
        cont.orientation = LinearLayout.VERTICAL
        repeat(filas) {
            val card = LinearLayout(this)
            card.orientation = LinearLayout.HORIZONTAL
            card.gravity = Gravity.CENTER_VERTICAL
            card.background = rect(12, PAPEL, LINEA)
            card.setPadding(dp(10), dp(10), dp(10), dp(10))
            val thumb = View(this)
            thumb.background = rect(8, PAPEL_ALT)
            card.addView(thumb, LinearLayout.LayoutParams(dp(72), dp(72)))
            val info = LinearLayout(this)
            info.orientation = LinearLayout.VERTICAL
            info.setPadding(dp(12), 0, 0, 0)
            val b1 = View(this)
            b1.background = rect(4, PAPEL_ALT)
            info.addView(b1, LinearLayout.LayoutParams(dp(150), dp(13)))
            val b2 = View(this)
            b2.background = rect(4, PAPEL_ALT)
            info.addView(b2, LinearLayout.LayoutParams(dp(95), dp(11)).apply { topMargin = dp(9) })
            val b3 = View(this)
            b3.background = rect(4, PAPEL_ALT)
            info.addView(b3, LinearLayout.LayoutParams(dp(120), dp(10)).apply { topMargin = dp(10) })
            card.addView(info, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            cont.addView(card, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(10)
            })
        }
        col.addView(cont, lp(0, 10))
        val anim = ValueAnimator.ofFloat(0.45f, 1f)
        anim.duration = 900
        anim.repeatCount = ValueAnimator.INFINITE
        anim.repeatMode = ValueAnimator.REVERSE
        anim.addUpdateListener { cont.alpha = it.animatedValue as Float }
        anim.start()
        animacionSkeleton = anim
    }

    private fun avisoCorto(mensaje: String) {
        Toast.makeText(this, mensaje, Toast.LENGTH_SHORT).show()
    }

    private fun vibracionSuave() {
        try {
            window.decorView.performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK)
        } catch (_: Exception) { }
    }

    private fun leerCacheDatos(clave: String): String? {
        return try { prefs.getString(clave, null) } catch (_: Exception) { null }
    }

    private fun guardarCacheDatos(clave: String, valor: String) {
        try { prefs.edit().putString(clave, valor).apply() } catch (_: Exception) { }
    }

    private fun hashCorto(texto: String): String {
        return try {
            val md = java.security.MessageDigest.getInstance("SHA-256")
            md.digest(texto.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }.take(12)
        } catch (_: Exception) {
            Integer.toHexString(texto.hashCode())
        }
    }

    private fun urlImagenDiario(archivo: String): String {
        val sufijo = if (diarioVersion.isBlank()) "" else "?v=$diarioVersion"
        return "$HTML_BASE/imagenes/$archivo$sufijo"
    }

    private fun archivoCacheImagen(clave: String): File {
        val dir = File(cacheDir, "img-cache")
        if (!dir.exists()) dir.mkdirs()
        val nombre = try {
            val md = java.security.MessageDigest.getInstance("SHA-256")
            md.digest(clave.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }.take(32)
        } catch (_: Exception) {
            Integer.toHexString(clave.hashCode())
        }
        return File(dir, nombre + ".jpg")
    }

    private fun agregarAvisoOffline(col: LinearLayout) {
        if (!usandoCacheOffline) return
        val fila = LinearLayout(this)
        fila.orientation = LinearLayout.HORIZONTAL
        fila.gravity = Gravity.CENTER_VERTICAL
        fila.background = rect(10, ACENTO_SUAVE, ACENTO_BORDE)
        fila.setPadding(dp(12), dp(10), dp(12), dp(10))
        val punto = View(this)
        punto.background = rect(4, ACENTO)
        fila.addView(punto, LinearLayout.LayoutParams(dp(7), dp(7)).apply { marginEnd = dp(9) })
        fila.addView(texto("Sin conexión · mostrando los últimos datos guardados", 12f, ACENTO_TEXTO, dm500, 0f, 1.35f), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        col.addView(fila, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(10) })
    }

    private fun leerColaOffline(): JSONArray {
        return try {
            JSONArray(prefs.getString("colaOffline", "[]") ?: "[]")
        } catch (e: Exception) {
            JSONArray()
        }
    }

    private fun guardarColaOffline(cola: JSONArray) {
        prefs.edit().putString("colaOffline", cola.toString()).apply()
    }

    private fun contarColaOffline(): Int = leerColaOffline().length()

    private fun dirColaOffline(id: String): File {
        val dir = File(File(filesDir, "cola-offline"), id)
        if (!dir.exists()) dir.mkdirs()
        return dir
    }

    private fun limpiarDirCola(id: String) {
        if (id.isBlank()) return
        try { File(File(filesDir, "cola-offline"), id).deleteRecursively() } catch (_: Exception) { }
    }

    private fun copiarFotoCola(uri: Uri, id: String, indice: Int, nombre: String): String? {
        return try {
            val seguro = nombre.replace(Regex("[^A-Za-z0-9._-]"), "_").take(48).ifBlank { "foto.jpg" }
            val destino = File(dirColaOffline(id), "${indice}-$seguro")
            abrirFlujo(uri)?.use { entrada ->
                FileOutputStream(destino).use { salida -> entrada.copyTo(salida) }
            } ?: return null
            if (destino.length() <= 0L) return null
            destino.absolutePath
        } catch (e: Exception) {
            null
        }
    }

    private fun hayConexion(): Boolean {
        return try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val red = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(red) ?: return false
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        } catch (e: Exception) {
            true
        }
    }

    private fun esErrorRed(mensaje: String): Boolean {
        val m = mensaje.lowercase()
        if (m.contains("sin conexión")) return true
        if (m.contains("(-1)")) return true
        if (m.contains("unable to resolve host") || m.contains("failed to connect") || m.contains("timed out") || m.contains("timeout")) return true
        if (m.contains("connection") || m.contains("network")) return true
        if (m.contains("no se pudo contactar")) return true
        if (m.contains("no se pudo subir la foto") && (m.contains("resolve") || m.contains("connect") || m.contains("host") || m.contains("failed"))) return true
        return false
    }

    private fun encolarObraOffline(
        esNueva: Boolean,
        slug: String,
        t: String,
        te: String,
        m: String,
        c: String,
        cl: String,
        alt: String,
        fotos: List<FotoItem>,
        portada: Int,
        cambiosFotos: Boolean,
        alTerminar: (Boolean, String) -> Unit
    ) {
        executor.execute {
            val id = "obra-" + System.currentTimeMillis() + "-" + (1000..9999).random()
            try {
                val arrFotos = JSONArray()
                for (i in fotos.indices) {
                    val f = fotos[i]
                    val obj = JSONObject()
                    if (f.tipo == "existente") {
                        obj.put("tipo", "existente").put("indice", f.indice)
                    } else {
                        val uri = f.uri ?: throw IllegalStateException("Falta una de las fotos nuevas.")
                        val ruta = copiarFotoCola(uri, id, i, f.nombre) ?: throw IllegalStateException("No se pudo guardar una foto para publicar después.")
                        obj.put("tipo", "nueva").put("archivo", ruta).put("nombre", f.nombre)
                    }
                    arrFotos.put(obj)
                }
                val item = JSONObject()
                    .put("id", id)
                    .put("tipo", "obra")
                    .put("creado", System.currentTimeMillis())
                    .put("esNueva", esNueva)
                    .put("slug", slug)
                    .put("campos", JSONObject().put("t", t).put("te", te).put("m", m).put("c", c).put("cl", cl).put("alt", alt))
                    .put("fotos", arrFotos)
                    .put("portada", portada)
                    .put("cambiosFotos", cambiosFotos)
                    .put("intentos", 0)
                    .put("error", "")
                val cola = leerColaOffline()
                cola.put(item)
                guardarColaOffline(cola)
                programarJobCola()
                runOnUiThread { alTerminar(true, "") }
            } catch (e: Exception) {
                limpiarDirCola(id)
                runOnUiThread { alTerminar(false, e.message ?: "No se pudo guardar el borrador.") }
            }
        }
    }

    private fun encolarDiarioOffline(
        esNueva: Boolean,
        slug: String,
        titulo: String,
        categoria: String,
        extracto: String,
        cuerpo: JSONArray,
        fotos: List<FotoDiarioItem>,
        portada: Int,
        enInicio: Boolean,
        destacado: Boolean,
        alTerminar: (Boolean, String) -> Unit
    ) {
        executor.execute {
            val id = "diario-" + System.currentTimeMillis() + "-" + (1000..9999).random()
            try {
                val arrFotos = JSONArray()
                for (i in fotos.indices) {
                    val f = fotos[i]
                    val obj = JSONObject()
                    if (f.tipo == "existente") {
                        obj.put("tipo", "existente").put("id", f.id).put("caption", f.caption).put("captionCargado", f.captionCargado)
                    } else {
                        val uri = f.uri ?: throw IllegalStateException("Falta una de las fotos nuevas.")
                        val ruta = copiarFotoCola(uri, id, i, f.nombre) ?: throw IllegalStateException("No se pudo guardar una foto para publicar después.")
                        obj.put("tipo", "nueva").put("archivo", ruta).put("nombre", f.nombre).put("caption", f.caption)
                    }
                    arrFotos.put(obj)
                }
                val item = JSONObject()
                    .put("id", id)
                    .put("tipo", "diario")
                    .put("creado", System.currentTimeMillis())
                    .put("esNueva", esNueva)
                    .put("slug", slug)
                    .put("campos", JSONObject()
                        .put("titulo", titulo)
                        .put("categoria", categoria)
                        .put("extracto", extracto)
                        .put("cuerpo", cuerpo)
                        .put("enInicio", enInicio)
                        .put("destacado", destacado))
                    .put("fotos", arrFotos)
                    .put("portada", portada)
                    .put("intentos", 0)
                    .put("error", "")
                val cola = leerColaOffline()
                cola.put(item)
                guardarColaOffline(cola)
                programarJobCola()
                runOnUiThread { alTerminar(true, "") }
            } catch (e: Exception) {
                limpiarDirCola(id)
                runOnUiThread { alTerminar(false, e.message ?: "No se pudo guardar el borrador.") }
            }
        }
    }

    private fun publicarItemCola(item: JSONObject): Pair<Boolean, String> {
        val tipo = item.optString("tipo")
        val esNueva = item.optBoolean("esNueva")
        val slug = item.optString("slug")
        val campos = item.optJSONObject("campos") ?: JSONObject()
        val arrFotos = item.optJSONArray("fotos") ?: JSONArray()
        if (tipo == "obra") {
            val fotos = mutableListOf<FotoItem>()
            for (i in 0 until arrFotos.length()) {
                val f = arrFotos.optJSONObject(i) ?: continue
                if (f.optString("tipo") == "existente") {
                    fotos.add(FotoItem("existente", indice = f.optInt("indice")))
                } else {
                    val ruta = f.optString("archivo")
                    if (ruta.isBlank() || !File(ruta).exists()) return Pair(false, "Una foto del borrador ya no está disponible.")
                    fotos.add(FotoItem("nueva", uri = Uri.fromFile(File(ruta)), nombre = f.optString("nombre", "foto.jpg")))
                }
            }
            if (fotos.isEmpty()) return Pair(false, "El borrador no tiene fotos.")
            val res = publicarObraConFotos(
                esNueva,
                slug,
                campos.optString("t"),
                campos.optString("te"),
                campos.optString("m"),
                campos.optString("c"),
                campos.optString("cl"),
                campos.optString("alt"),
                fotos,
                item.optInt("portada"),
                item.optBoolean("cambiosFotos", true),
                null
            ) { }
            return Pair(res.first, res.second)
        } else {
            val fotos = mutableListOf<FotoDiarioItem>()
            for (i in 0 until arrFotos.length()) {
                val f = arrFotos.optJSONObject(i) ?: continue
                if (f.optString("tipo") == "existente") {
                    fotos.add(FotoDiarioItem("existente", id = f.optInt("id"), caption = f.optString("caption"), captionCargado = f.optBoolean("captionCargado")))
                } else {
                    val ruta = f.optString("archivo")
                    if (ruta.isBlank() || !File(ruta).exists()) return Pair(false, "Una foto del borrador ya no está disponible.")
                    fotos.add(FotoDiarioItem("nueva", uri = Uri.fromFile(File(ruta)), nombre = f.optString("nombre", "foto.jpg"), caption = f.optString("caption"), captionCargado = true))
                }
            }
            if (fotos.isEmpty()) return Pair(false, "El borrador no tiene fotos.")
            val cuerpo = campos.optJSONArray("cuerpo") ?: JSONArray()
            val res = publicarDiarioConFotos(
                esNueva,
                slug,
                campos.optString("titulo"),
                campos.optString("categoria"),
                campos.optString("extracto"),
                cuerpo,
                fotos,
                item.optInt("portada"),
                campos.optBoolean("enInicio"),
                campos.optBoolean("destacado"),
                null
            ) { }
            return Pair(res.first, res.second)
        }
    }

    private fun procesarColaOffline() {
        if (token.isBlank() || procesandoCola || !hayConexion()) return
        if (leerColaOffline().length() == 0) return
        procesandoCola = true
        executor.execute {
            var lock: FileLock? = null
            try {
                lock = try {
                    RandomAccessFile(File(filesDir, "cola-offline.lock"), "rw").channel.tryLock()
                } catch (e: Exception) {
                    null
                }
                if (lock == null) {
                    runOnUiThread { procesandoCola = false }
                    return@execute
                }
                var publicados = 0
                var corteRed = false
                val cola = leerColaOffline()
                val pendientes = JSONArray()
                for (i in 0 until cola.length()) {
                    val item = cola.optJSONObject(i) ?: continue
                    if (corteRed) {
                        pendientes.put(item)
                        continue
                    }
                    val id = item.optString("id")
                    val res = try { publicarItemCola(item) } catch (e: Exception) { Pair(false, e.message ?: "Error al publicar.") }
                    if (res.first) {
                        publicados++
                        limpiarDirCola(id)
                    } else {
                        item.put("intentos", item.optInt("intentos") + 1)
                        item.put("error", res.second)
                        pendientes.put(item)
                        if (esErrorRed(res.second)) corteRed = true
                    }
                }
                guardarColaOffline(pendientes)
                if (pendientes.length() == 0) cancelarJobCola()
                runOnUiThread {
                    procesandoCola = false
                    if (publicados > 0) {
                        avisoCorto(if (publicados == 1) "Borrador pendiente publicado" else "$publicados borradores publicados")
                        when (pantallaActual) {
                            "obras" -> cargarObras()
                            "diario" -> cargarDiario()
                            "cola" -> cargarColaOffline()
                        }
                    } else if (pantallaActual == "cola") {
                        cargarColaOffline()
                    }
                }
            } catch (e: Exception) {
                runOnUiThread { procesandoCola = false }
            } finally {
                try { lock?.release() } catch (_: Exception) { }
            }
        }
    }

    private fun abrirColaOffline() {
        pantallaActual = "cola"
        cargarColaOffline()
    }

    private fun cargarColaOffline() {
        pantallaActual = "cola"
        mostrarColaOffline(leerColaOffline())
    }

    private fun mostrarColaOffline(cola: JSONArray) {
        val (scroll, col) = pantalla()
        agregarMarca(col)
        agregarCabeceraSeccion(col, "Contenido", "Pendientes sin conexión", "Borradores guardados en este dispositivo. Se publican solos al volver la conexión.")
        val filaVolver = LinearLayout(this)
        filaVolver.orientation = LinearLayout.HORIZONTAL
        val irObras = enlace("← Obras")
        irObras.setOnClickListener { cargarObras() }
        val irDiario = enlace("Diario →")
        irDiario.setOnClickListener { cargarDiario() }
        filaVolver.addView(irObras)
        filaVolver.addView(irDiario)
        col.addView(filaVolver, lp(0, 2))

        val filaNotif = LinearLayout(this)
        filaNotif.orientation = LinearLayout.HORIZONTAL
        filaNotif.gravity = Gravity.CENTER_VERTICAL
        filaNotif.background = rect(10, PAPEL, LINEA)
        filaNotif.setPadding(dp(12), dp(8), dp(12), dp(8))
        val chkNotif = CheckBox(this)
        chkNotif.text = "Avisarme cuando se publiquen los borradores"
        chkNotif.setTextColor(TINTA)
        chkNotif.textSize = 12f
        chkNotif.typeface = dm400
        chkNotif.includeFontPadding = false
        chkNotif.isChecked = prefs.getBoolean("notificarCola", true)
        try { chkNotif.buttonTintList = ColorStateList.valueOf(ACENTO) } catch (_: Exception) { }
        chkNotif.setOnCheckedChangeListener { _, checked ->
            prefs.edit().putBoolean("notificarCola", checked).apply()
            if (checked) solicitarPermisoNotificaciones() else avisoCorto("Notificaciones de la cola desactivadas")
        }
        filaNotif.addView(chkNotif, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        col.addView(filaNotif, lp(0, 10))

        val buscarCola = editText("Buscar por título, categoría o error", "")
        col.addView(buscarCola, lp(0, 10))

        val filtrosCola = LinearLayout(this)
        filtrosCola.orientation = LinearLayout.HORIZONTAL
        val scrollFiltrosCola = android.widget.HorizontalScrollView(this)
        scrollFiltrosCola.isHorizontalScrollBarEnabled = false
        scrollFiltrosCola.addView(filtrosCola)
        col.addView(scrollFiltrosCola, lp(0, 8))
        var filtroCola = "todas"

        val listaCola = LinearLayout(this)
        listaCola.orientation = LinearLayout.VERTICAL
        col.addView(listaCola, lp(0, 6))
        val vacioCola = texto("No hay borradores pendientes.", 14f, APAGADO, dm400, 0f, 1.45f)
        vacioCola.background = rect(14, PAPEL_ALT, LINEA)
        vacioCola.setPadding(dp(16), dp(22), dp(16), dp(22))
        vacioCola.gravity = Gravity.CENTER
        vacioCola.visibility = View.GONE
        col.addView(vacioCola, lp(14, 4))

        lateinit var renderFiltrosCola: () -> Unit
        lateinit var renderCola: () -> Unit
        renderFiltrosCola = {
            filtrosCola.removeAllViews()
            listOf("todas" to "Todas", "obra" to "Obras", "diario" to "Diario").forEach { (valor, etiqueta) ->
                val chip = chipBoton(etiqueta, filtroCola == valor) {
                    filtroCola = valor
                    renderFiltrosCola()
                    renderCola()
                }
                filtrosCola.addView(chip, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6) })
            }
        }
        renderCola = {
            listaCola.removeAllViews()
            val formato = SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.getDefault())
            val consulta = buscarCola.text.toString().trim().lowercase()
            var visibles = 0
            for (i in 0 until cola.length()) {
                val item = cola.optJSONObject(i) ?: continue
                val id = item.optString("id")
                val tipo = item.optString("tipo")
                if (filtroCola != "todas" && tipo != filtroCola) continue
                val campos = item.optJSONObject("campos") ?: JSONObject()
                val titulo = if (tipo == "diario") campos.optString("titulo") else campos.optString("t")
                val error = item.optString("error")
                val textoBusqueda = (titulo + " " + tipo + " " + campos.optString("categoria") + " " + campos.optString("te") + " " + error).lowercase()
                if (consulta.isNotEmpty() && !textoBusqueda.contains(consulta)) continue
                visibles++
                val tarjeta = LinearLayout(this)
                tarjeta.orientation = LinearLayout.VERTICAL
                tarjeta.background = rect(12, PAPEL, LINEA)
                tarjeta.setPadding(dp(14), dp(12), dp(14), dp(12))
                tarjeta.addView(etiqueta(if (tipo == "diario") "Diario de Taller" else "Obra", ACENTO_TEXTO))
                tarjeta.addView(texto(titulo.ifBlank { "Sin título" }, 17f, TINTA, outfit500, -0.01f), lp(4, 0))
                val fecha = formato.format(java.util.Date(item.optLong("creado")))
                val categoria = if (tipo == "diario") campos.optString("categoria") else campos.optString("te")
                val meta = (if (categoria.isNotBlank()) categoria + " · " else "") + "Guardado el $fecha · intentos: " + item.optInt("intentos")
                tarjeta.addView(texto(meta, 11f, APAGADO, dm400, 0f, 1.35f), lp(5, 0))
                if (error.isNotBlank()) {
                    tarjeta.addView(texto(error, 11f, ERROR, dm400, 0f, 1.35f), lp(5, 0))
                }
                val fila = LinearLayout(this)
                fila.orientation = LinearLayout.HORIZONTAL
                fila.setPadding(0, dp(11), 0, 0)
                val publicar = boton("Publicar ahora", true, true)
                publicar.setOnClickListener {
                    if (!hayConexion()) {
                        avisoCorto("Sin conexión. Se publicará al volver la señal.")
                    } else {
                        procesarColaOffline()
                    }
                }
                val descartar = boton("Descartar", false, true)
                descartar.setTextColor(ERROR)
                descartar.background = EstadoPresionado(8, PAPEL, PAPEL_ALT, ERROR).crear()
                descartar.setOnClickListener {
                    dialogoConfirmarEliminar("Descartar borrador", "¿Descartar «${titulo.ifBlank { "este borrador" }}»? Se perderán los cambios guardados sin conexión.") {
                        executor.execute {
                            limpiarDirCola(id)
                            val actual = leerColaOffline()
                            val nueva = JSONArray()
                            for (j in 0 until actual.length()) {
                                val itObj = actual.optJSONObject(j) ?: continue
                                if (itObj.optString("id") != id) nueva.put(itObj)
                            }
                            guardarColaOffline(nueva)
                            runOnUiThread { cargarColaOffline() }
                        }
                    }
                }
                fila.addView(publicar, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(4) })
                fila.addView(descartar, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                tarjeta.addView(fila)
                listaCola.addView(tarjeta, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(10) })
            }
            if (visibles == 0) {
                vacioCola.text = if (cola.length() == 0) "No hay borradores pendientes." else "No hay borradores que coincidan con la búsqueda o filtro."
                vacioCola.visibility = View.VISIBLE
            } else {
                vacioCola.visibility = View.GONE
            }
        }
        buscarCola.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) { renderCola() }
        })
        renderFiltrosCola()
        renderCola()
        agregarPie(col)
        setContentView(scroll)
    }

    private fun abrirPapelera(volver: String) {
        volverPapelera = volver
        cargarPapelera()
    }

    private fun cargarPapelera() {
        pantallaActual = "papelera"
        val (scroll, col) = pantalla()
        agregarMarca(col)
        agregarCabeceraSeccion(col, "Contenido", "Papelera", "Cargando elementos eliminados…")
        mostrarSkeletonLista(col, 3)
        agregarPie(col)
        setContentView(scroll)
        executor.execute {
            val r = GitHubApi.request("GET", "$WORKER_URL/api/papelera", token, null)
            if (r.code != 200) {
                runOnUiThread { mostrarErrorPapelera(col, "No se pudo cargar la papelera. ${GitHubApi.mensaje(r.body)}") }
                return@execute
            }
            try {
                val j = JSONObject(r.body)
                if (!j.optBoolean("ok")) throw IllegalStateException(j.optString("error", "No se pudo cargar la papelera."))
                val items = j.optJSONArray("items") ?: JSONArray()
                runOnUiThread { mostrarPapelera(col, items) }
            } catch (e: Exception) {
                runOnUiThread { mostrarErrorPapelera(col, "No se pudo leer la papelera. ${e.message ?: ""}") }
            }
        }
    }

    private fun mostrarErrorPapelera(col: LinearLayout, mensaje: String) {
        runOnUiThread {
            detenerSkeleton()
            col.removeAllViews()
            agregarMarca(col)
            agregarTabs(col, volverPapelera)
            agregarCabeceraSeccion(col, "Contenido", "Papelera", "No se pudo cargar la papelera.")
            col.addView(texto(mensaje, 14f, TINTA_SUAVE, dm400, 0f, 1.45f), lp(4, 16))
            val reintentar = boton("Volver a intentar")
            reintentar.setOnClickListener { cargarPapelera() }
            col.addView(reintentar, lp(0, 0))
            agregarPie(col)
            if (col.parent is ScrollView) setContentView(col.parent as ScrollView)
        }
    }

    private fun fechaBonitaPapelera(iso: String): String {
        val fecha = iso.take(10)
        val p = fecha.split('-')
        return if (p.size == 3) p[2] + '/' + p[1] + '/' + p[0] else fecha.ifBlank { "—" }
    }

    private fun mostrarPapelera(col: LinearLayout, items: JSONArray) {
        detenerSkeleton()
        col.removeAllViews()
        agregarMarca(col)
        agregarCabeceraSeccion(col, "Contenido", "Papelera", "Elementos eliminados. Se conservan 30 días y puedes restaurarlos.")
        val volver = enlace("← Volver a " + if (volverPapelera == "diario") "Diario" else "Obras")
        volver.setOnClickListener {
            if (volverPapelera == "diario") cargarDiario() else cargarObras()
        }
        col.addView(volver, lp(0, 2))
        if (items.length() == 0) {
            col.addView(texto("La papelera está vacía.", 14f, APAGADO, dm400, 0f, 1.45f), lp(14, 4))
        } else {
            for (i in 0 until items.length()) {
                val item = items.optJSONObject(i) ?: continue
                val id = item.optString("id")
                val tipo = item.optString("tipo")
                val slug = item.optString("slug")
                val titulo = item.optString("titulo").ifBlank { slug }
                val tarjeta = LinearLayout(this)
                tarjeta.orientation = LinearLayout.VERTICAL
                tarjeta.background = rect(12, PAPEL, LINEA)
                tarjeta.setPadding(dp(14), dp(12), dp(14), dp(12))
                tarjeta.addView(etiqueta(if (tipo == "diario") "Diario de Taller" else "Obra", ACENTO_TEXTO))
                tarjeta.addView(texto(titulo, 17f, TINTA, outfit500, -0.01f), lp(4, 0))
                val meta = "Eliminado el " + fechaBonitaPapelera(item.optString("eliminado")) +
                    " · Disponible hasta " + fechaBonitaPapelera(item.optString("expira"))
                tarjeta.addView(texto(meta, 11f, APAGADO, dm400, 0f, 1.35f), lp(5, 0))
                val fila = LinearLayout(this)
                fila.orientation = LinearLayout.HORIZONTAL
                fila.setPadding(0, dp(11), 0, 0)
                val restaurar = boton("Restaurar", true, true)
                restaurar.setOnClickListener {
                    ejecutarConProgreso("Restaurando…", {
                        restaurarElementoPapelera(id, tipo, slug)
                    }) { ok, msg ->
                        if (ok) {
                            dialogoAviso(
                                eyebrow = "RESTAURADO",
                                titulo = if (tipo == "diario") "Entrada restaurada" else "Obra restaurada",
                                mensaje = "El elemento vuelve a estar publicado en la web.",
                                textoPrincipal = "Volver al listado",
                                alCerrar = { if (tipo == "diario") cargarDiario() else cargarObras() }
                            )
                        } else {
                            dialogoAviso(
                                eyebrow = "ERROR",
                                titulo = "No se pudo restaurar",
                                mensaje = msg.ifBlank { "Ocurrió un problema al restaurar." },
                                textoPrincipal = "Entendido"
                            )
                        }
                    }
                }
                val eliminar = boton("Eliminar", false, true)
                eliminar.setTextColor(ERROR)
                eliminar.background = EstadoPresionado(8, PAPEL, PAPEL_ALT, ERROR).crear()
                eliminar.setOnClickListener {
                    dialogoConfirmarEliminar(
                        "Eliminar definitivamente",
                        "¿Eliminar «$titulo» de la papelera? Esta acción no se puede deshacer."
                    ) {
                        ejecutarConProgreso("Eliminando…", {
                            eliminarElementoPapelera(id)
                        }) { ok, msg ->
                            if (ok) {
                                avisoCorto("Elemento eliminado definitivamente")
                                cargarPapelera()
                            } else {
                                dialogoAviso(
                                    eyebrow = "ERROR",
                                    titulo = "No se pudo eliminar",
                                    mensaje = msg.ifBlank { "Ocurrió un problema al eliminar." },
                                    textoPrincipal = "Entendido"
                                )
                            }
                        }
                    }
                }
                fila.addView(restaurar, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(4) })
                fila.addView(eliminar, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                tarjeta.addView(fila)
                col.addView(tarjeta, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(10) })
            }
        }
        agregarPie(col)
        if (col.parent is ScrollView) mostrarConBarra(col.parent as ScrollView, crearBarraInferior("papelera") { cargarPapelera() })
    }

    private fun restaurarElementoPapelera(id: String, tipo: String, slug: String): Pair<Boolean, String> {
        val r = GitHubApi.request("POST", "$WORKER_URL/api/papelera/$id/restaurar", token, JSONObject())
        if (r.code !in 200..299) return Pair(false, "No se pudo restaurar (" + r.code + "): " + GitHubApi.mensaje(r.body))
        val j = try { JSONObject(r.body) } catch (e: Exception) { return Pair(false, "Respuesta inválida del Worker.") }
        if (!j.optBoolean("ok")) return Pair(false, j.optString("error", "No se pudo restaurar."))
        val job = j.optString("jobToken")
        if (job.isBlank()) return Pair(false, "El Worker no devolvió el trabajo.")
        val espera = esperarTrabajo(job) { }
        if (!espera.first) return Pair(false, espera.second)
        if (tipo == "obra") {
            esperarDatosWeb("$HTML_BASE/obras-datos.js") { raw ->
                try {
                    val arr = parsearObras(raw)
                    var encontrada = false
                    for (i in 0 until arr.length()) {
                        if (arr.optJSONObject(i)?.optString("slug") == slug) {
                            encontrada = true
                            break
                        }
                    }
                    encontrada
                } catch (_: Exception) { false }
            }
        } else {
            esperarDatosWeb("$HTML_BASE/diario-datos.js") { raw ->
                try {
                    val d = parsearDiario(raw)
                    val arr = d.optJSONArray("posts") ?: JSONArray()
                    var encontrada = false
                    for (i in 0 until arr.length()) {
                        if (arr.optJSONObject(i)?.optString("slug") == slug) {
                            encontrada = true
                            break
                        }
                    }
                    encontrada
                } catch (_: Exception) { false }
            }
        }
        return Pair(true, "")
    }

    private fun eliminarElementoPapelera(id: String): Pair<Boolean, String> {
        val r = GitHubApi.request("DELETE", "$WORKER_URL/api/papelera/$id", token, null)
        if (r.code !in 200..299) return Pair(false, "No se pudo eliminar (" + r.code + "): " + GitHubApi.mensaje(r.body))
        return try {
            val j = JSONObject(r.body)
            if (j.optBoolean("ok")) Pair(true, "") else Pair(false, j.optString("error", "No se pudo eliminar."))
        } catch (e: Exception) {
            Pair(false, "Respuesta inválida del Worker.")
        }
    }

    private fun cargarObras() {
        pantallaActual = "obras"
        val (scroll, col) = pantalla()
        agregarMarca(col)
        agregarCabeceraSeccion(
            col,
            "Portafolio",
            "Obras",
            "Cargando las obras publicadas…"
        )

        mostrarSkeletonLista(col, 4)
        agregarPie(col)
        setContentView(scroll)

        executor.execute {
            val r = GitHubApi.request("GET", "$HTML_BASE/obras-datos.js?t=${System.currentTimeMillis()}", null, null)
            val offline = r.code != 200
            val raw = if (!offline) r.body else leerCacheDatos("cacheObras")
            if (raw == null) {
                runOnUiThread {
                    mostrarErrorEn(col, "No se pudieron cargar las obras. ${GitHubApi.mensaje(r.body)}")
                }
                return@execute
            }
            if (!offline) guardarCacheDatos("cacheObras", r.body)
            try {
                val arr = parsearObras(raw)
                obrasActuales = arr
                usandoCacheOffline = offline
                runOnUiThread {
                    if (offline) avisoCorto("Sin conexión: mostrando datos guardados")
                    mostrarLista(col, arr)
                }
            } catch (e: Exception) {
                runOnUiThread {
                    mostrarErrorEn(col, "No se pudo leer la lista de obras. ${e.message ?: ""}")
                }
            }
        }
    }

    private fun parsearObras(raw: String): JSONArray {
        val ini = raw.indexOf('[')
        val fin = raw.lastIndexOf(']')
        if (ini < 0 || fin <= ini) throw IllegalStateException("Formato de obras-datos.js no reconocido")
        return JSONArray(raw.substring(ini, fin + 1))
    }

    private fun mostrarErrorEn(col: LinearLayout, mensaje: String, tab: String = "obras") {
        runOnUiThread {
            detenerSkeleton()
            col.removeAllViews()
            agregarMarca(col)
            agregarTabs(col, tab)
            agregarCabeceraSeccion(col, if (tab == "diario") "Bitácora" else "Portafolio", "Algo falló", "No se pudo completar la acción.")
            col.addView(texto(mensaje, 14f, TINTA_SUAVE, dm400, 0f, 1.45f), lp(4, 16))
            val reintentar = boton("Volver a intentar")
            reintentar.setOnClickListener { if (tab == "diario") cargarDiario() else cargarObras() }
            col.addView(reintentar, lp(0, 0))
            agregarPie(col)
            if (col.parent is ScrollView) setContentView(col.parent as ScrollView)
        }
    }

    private fun agregarTabs(col: LinearLayout, activa: String) {
        val fila = LinearLayout(this)
        fila.orientation = LinearLayout.HORIZONTAL
        val obras = chipBoton("Obras", activa == "obras", 46, 12f) { cargarObras() }
        val diario = chipBoton("Diario de Taller", activa == "diario", 46, 12f) { cargarDiario() }
        fila.addView(obras, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(5) })
        fila.addView(diario, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(5) })
        col.addView(fila, lp(0, 14))
    }

    private fun chipBoton(label: String, activo: Boolean, alto: Int = 40, tam: Float = 11f, onClick: () -> Unit): Button {
        val b = Button(this)
        b.text = label
        b.isAllCaps = false
        b.textSize = tam
        b.typeface = dm500
        b.letterSpacing = 0.04f
        b.includeFontPadding = false
        b.stateListAnimator = null
        b.minWidth = 0
        b.minimumWidth = 0
        b.minHeight = dp(alto)
        b.minimumHeight = dp(alto)
        b.setPadding(dp(12), dp(8), dp(12), dp(8))
        estiloChip(b, activo)
        b.setOnClickListener { onClick() }
        return b
    }

    private fun miniaturaObraLista(o: JSONObject): String {
        val s = o.optJSONArray("s")
        if (s != null && s.length() > 0) {
            val p = s.optJSONArray(0)
            if (p != null && p.optString(0).isNotBlank()) return p.optString(0)
        }
        return o.optString("g")
    }

    private fun miniaturaDiarioLista(post: JSONObject): String {
        val id = post.optInt("portada")
        return "taller-" + id.toString().padStart(2, '0') + "-400.webp"
    }

    private fun mostrarLista(col: LinearLayout, arr: JSONArray) {
        detenerSkeleton()
        col.removeAllViews()
        agregarMarca(col)
        agregarCabeceraSeccion(
            col,
            "Portafolio",
            "Obras",
            "${arr.length()} obras publicadas. Toca una obra para editar su ficha."
        )
        agregarAvisoOffline(col)

        val filaBuscar = LinearLayout(this)
        filaBuscar.orientation = LinearLayout.HORIZONTAL
        filaBuscar.gravity = Gravity.CENTER_VERTICAL
        val buscar = editText("Buscar por título o técnica", "")
        filaBuscar.addView(buscar, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8) })
        val nueva = boton("Nueva obra", true, true)
        nueva.setOnClickListener { abrirEditor(JSONObject(), true) }
        filaBuscar.addView(nueva)
        col.addView(filaBuscar, lp(0, 10))
        val pendientesObra = contarColaOffline()
        if (pendientesObra > 0) col.addView(botonAccionLista("Pendientes sin conexión ($pendientesObra)") { abrirColaOffline() }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8) })

        val etiquetasCat = mutableMapOf<String, String>()
        val conteoCat = mutableMapOf<String, Int>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val c = o.optString("c")
            if (c.isNotBlank()) {
                conteoCat[c] = (conteoCat[c] ?: 0) + 1
                if (!etiquetasCat.containsKey(c)) etiquetasCat[c] = etiquetaCategoria(c, o.optString("cl"))
            }
        }
        val catsOrden = mutableListOf<String>()
        for (c in listOf("oleo", "acrilico", "dibujo")) if (conteoCat.containsKey(c)) catsOrden.add(c)
        for (c in conteoCat.keys) if (!catsOrden.contains(c)) catsOrden.add(c)
        var filtroCat = "todas"
        var listaAnimada = false

        val filtros = LinearLayout(this)
        filtros.orientation = LinearLayout.HORIZONTAL
        val scrollFiltros = android.widget.HorizontalScrollView(this)
        scrollFiltros.isHorizontalScrollBarEnabled = false
        scrollFiltros.addView(filtros)
        col.addView(scrollFiltros, lp(0, 8))
        agregarDivisor(col, 8, 0)

        val lista = LinearLayout(this)
        lista.orientation = LinearLayout.VERTICAL
        col.addView(lista, lp(0, 0))

        val vacio = texto("No hay obras que coincidan con la búsqueda o el filtro.", 14f, APAGADO, dm400, 0f, 1.45f)
        vacio.background = rect(14, PAPEL_ALT, LINEA)
        vacio.setPadding(dp(16), dp(22), dp(16), dp(22))
        vacio.gravity = Gravity.CENTER
        vacio.visibility = View.GONE
        col.addView(vacio, lp(18, 0))

        lateinit var renderFiltros: () -> Unit

        fun renderLista() {
            val filtro = buscar.text.toString().trim().lowercase()
            lista.removeAllViews()
            var visibles = 0
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val t = o.optString("t")
                val te = o.optString("te")
                if (filtroCat != "todas" && o.optString("c") != filtroCat) continue
                if (filtro.isNotEmpty() && !t.lowercase().contains(filtro) && !te.lowercase().contains(filtro)) continue
                visibles++
                val fila = LinearLayout(this)
                fila.orientation = LinearLayout.HORIZONTAL
                fila.gravity = Gravity.CENTER_VERTICAL
                fila.background = fondoFila()
                fila.setPadding(dp(4), dp(10), dp(4), dp(10))
                fila.isClickable = true
                fila.isFocusable = true

                val img = ImageView(this)
                img.layoutParams = LinearLayout.LayoutParams(dp(64), dp(64)).apply { marginEnd = dp(12) }
                img.scaleType = ImageView.ScaleType.CENTER_CROP
                img.background = rect(8, PAPEL_ALT, LINEA)
                img.clipToOutline = true
                img.contentDescription = "Obra: $t"
                fila.addView(img)
                val mini = miniaturaObraLista(o)
                if (mini.isNotBlank()) cargarMiniatura(img, "$HTML_BASE/imagenes/$mini", null)

                val textos = LinearLayout(this)
                textos.orientation = LinearLayout.VERTICAL
                textos.addView(texto(t, 18f, TINTA, outfit500, -0.01f))
                val medidas = o.optString("m")
                val sub = if (medidas.isBlank()) te else "$te · $medidas"
                textos.addView(etiqueta(sub), lp(4, 0))
                fila.addView(textos, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

                fila.addView(texto("→", 18f, ACENTO_TEXTO, dm400))

                fila.setOnClickListener { abrirEditor(JSONObject(o.toString())) }
                lista.addView(fila, lp(0, 0))
                agregarDivisor(lista, 0, 0)
            }
            vacio.visibility = if (visibles == 0) View.VISIBLE else View.GONE
            if (!listaAnimada && visibles > 0) {
                listaAnimada = true
                animarEntradaLista(lista)
            }
        }

        renderFiltros = {
            filtros.removeAllViews()
            val todas = chipBoton("Todas · ${arr.length()}", filtroCat == "todas") {
                filtroCat = "todas"
                renderFiltros()
                renderLista()
            }
            filtros.addView(todas, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6) })
            for (c in catsOrden) {
                val etiquetaCat = etiquetasCat[c] ?: etiquetaCategoria(c, "")
                val chip = chipBoton("$etiquetaCat · ${conteoCat[c] ?: 0}", filtroCat == c) {
                    filtroCat = c
                    renderFiltros()
                    renderLista()
                }
                filtros.addView(chip, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6) })
            }
        }

        buscar.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { renderLista() }
            override fun afterTextChanged(s: Editable?) {}
        })

        renderFiltros()
        renderLista()
        agregarPie(col)
        if (col.parent is ScrollView) {
            mostrarConBarra(col.parent as ScrollView, crearBarraInferior("obras") { cargarObras() })
        }
    }

    // ---------------------------------------------------------------------
    // Editor de obra
    // ---------------------------------------------------------------------
    private fun miniaturaDe(original: JSONObject, indice: Int): String {
        val vis = original.optJSONArray("v")
        if (vis != null && vis.length() > 0) {
            val vms = original.optJSONArray("vm")
            if (vms != null && indice < vms.length()) {
                val f = vms.optString(indice)
                if (f.isNotBlank()) return f
            }
        }
        val ss = original.optJSONArray("s")
        if (ss != null && ss.length() > 0) {
            val s0 = ss.optJSONArray(0)
            if (s0 != null && s0.optString(0).isNotBlank()) return s0.optString(0)
        }
        return original.optString("g")
    }

    private fun vistaDe(original: JSONObject, indice: Int): String {
        val vis = original.optJSONArray("v")
        if (vis != null && indice < vis.length()) {
            val f = vis.optString(indice)
            if (f.isNotBlank()) return f
        }
        return miniaturaDe(original, indice)
    }

    private fun mostrarVisorFotos(fotosVisor: List<VisorFoto>, indiceInicial: Int) {
        if (fotosVisor.isEmpty()) return
        var indiceActual = indiceInicial.coerceIn(0, fotosVisor.size - 1)
        var generacion = 0
        val cont = contenedorDialogo()
        cont.addView(etiqueta("FOTO", ACENTO_TEXTO))
        val tituloTv = texto("", 22f, TINTA, outfit500, -0.01f)
        cont.addView(tituloTv, lp(6, 0))
        val marco = FrameLayout(this)
        marco.background = rect(12, Color.parseColor("#0B0B0B"), LINEA)
        val visor = VisorFotoView(this)
        visor.contentDescription = "Visor de fotos"
        marco.addView(visor, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        val pb = ProgressBar(this)
        pb.isIndeterminate = true
        pb.indeterminateTintList = ColorStateList.valueOf(Color.parseColor("#9EC6EA"))
        marco.addView(pb, FrameLayout.LayoutParams(dp(34), dp(34)).apply { gravity = Gravity.CENTER })
        val errorTv = texto("No se pudo cargar la foto.", 13f, Color.parseColor("#D2D2D2"), dm400)
        errorTv.gravity = Gravity.CENTER
        errorTv.visibility = View.GONE
        marco.addView(errorTv, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { gravity = Gravity.CENTER })
        val alto = minOf(dp(400), (resources.displayMetrics.heightPixels * 0.48f).toInt())
        cont.addView(marco, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, alto).apply { topMargin = dp(12) })
        val ayuda = texto("Pellizca para ampliar · doble toque para zoom · desliza para cambiar", 11f, APAGADO, dm400, 0f, 1.35f)
        ayuda.gravity = Gravity.CENTER_HORIZONTAL
        cont.addView(ayuda, lp(8, 0))
        val anterior = botonDialogo("‹ Anterior")
        val siguiente = botonDialogo("Siguiente ›")
        val cerrar = botonDialogo("Cerrar", true)
        agregarBotonesDialogo(cont, listOf(anterior, siguiente, cerrar))
        val dlg = crearDialogoApp(cont, true)
        fun cargar(nuevo: Int) {
            if (nuevo < 0 || nuevo >= fotosVisor.size) return
            indiceActual = nuevo
            generacion++
            val gen = generacion
            val item = fotosVisor[indiceActual]
            tituloTv.text = "Foto ${indiceActual + 1} de ${fotosVisor.size}"
            anterior.isEnabled = indiceActual > 0
            anterior.alpha = if (indiceActual > 0) 1f else 0.35f
            siguiente.isEnabled = indiceActual < fotosVisor.size - 1
            siguiente.alpha = if (indiceActual < fotosVisor.size - 1) 1f else 0.35f
            pb.visibility = View.VISIBLE
            errorTv.visibility = View.GONE
            visor.setBitmap(null)
            imageExecutor.execute {
                try {
                    val opciones = BitmapFactory.Options()
                    opciones.inSampleSize = 2
                    val bmp = when {
                        item.uri != null -> abrirFlujo(item.uri)?.use { BitmapFactory.decodeStream(it, null, opciones) }
                        !item.url.isNullOrBlank() -> {
                            try {
                                URL(item.url).openStream().use { BitmapFactory.decodeStream(it, null, opciones) }
                            } catch (_: Exception) { null }
                        }
                        else -> null
                    }
                    runOnUiThread {
                        if (gen != generacion) return@runOnUiThread
                        pb.visibility = View.GONE
                        if (bmp != null) {
                            visor.setBitmap(bmp)
                        } else {
                            errorTv.visibility = View.VISIBLE
                        }
                    }
                } catch (_: Exception) {
                    runOnUiThread {
                        if (gen != generacion) return@runOnUiThread
                        pb.visibility = View.GONE
                        errorTv.visibility = View.VISIBLE
                    }
                }
            }
        }
        visor.listener = object : VisorFotoView.Listener {
            override fun onSwipeLeft() { cargar(indiceActual + 1) }
            override fun onSwipeRight() { cargar(indiceActual - 1) }
            override fun onTap() { }
        }
        anterior.setOnClickListener { cargar(indiceActual - 1) }
        siguiente.setOnClickListener { cargar(indiceActual + 1) }
        cerrar.setOnClickListener { dlg.dismiss() }
        dlg.show()
        cargar(indiceActual)
    }

    private fun abrirFlujo(uri: Uri): java.io.InputStream? {
        return try {
            if (uri.scheme == "file") {
                val ruta = uri.path ?: return null
                FileInputStream(File(ruta))
            } else {
                contentResolver.openInputStream(uri)
            }
        } catch (_: Exception) { null }
    }

    private fun cargarMiniatura(vista: ImageView, url: String?, uri: Uri?) {
        val clave = uri?.toString() ?: url
        if (!clave.isNullOrBlank()) {
            val guardada = cacheImagenes.get(clave)
            if (guardada != null) {
                vista.setImageBitmap(guardada)
                return
            }
        }
        imageExecutor.execute {
            try {
                val opciones = BitmapFactory.Options()
                opciones.inSampleSize = 4
                val bmp = when {
                    uri != null -> abrirFlujo(uri)?.use {
                        BitmapFactory.decodeStream(it, null, opciones)
                    }
                    !url.isNullOrBlank() -> {
                        val archivo = archivoCacheImagen(url)
                        var guardado = if (archivo.exists()) BitmapFactory.decodeFile(archivo.absolutePath) else null
                        if (guardado == null) {
                            opciones.inSampleSize = 4
                            guardado = try {
                                URL(url).openStream().use {
                                    BitmapFactory.decodeStream(it, null, opciones)
                                }
                            } catch (_: Exception) { null }
                            if (guardado != null) {
                                try {
                                    FileOutputStream(archivo).use { guardado.compress(Bitmap.CompressFormat.JPEG, 82, it) }
                                } catch (_: Exception) { }
                            }
                        }
                        guardado
                    }
                    else -> null
                }
                if (bmp != null) {
                    if (!clave.isNullOrBlank()) cacheImagenes.put(clave, bmp)
                    runOnUiThread { vista.setImageBitmap(bmp) }
                }
            } catch (_: Exception) {
            }
        }
    }

    private fun nombreDesdeUri(uri: Uri): String {
        try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val nombre = c.getString(0)
                    if (!nombre.isNullOrBlank()) return nombre
                }
            }
        } catch (_: Exception) {
        }
        return uri.lastPathSegment ?: "foto.jpg"
    }

    private fun elegirFotos(callback: (List<Uri>) -> Unit) {
        onFotosSeleccionadas = callback
        val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
            type = "image/*"
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            addCategory(Intent.CATEGORY_OPENABLE)
        }
        try {
            startActivityForResult(Intent.createChooser(intent, "Elegir fotos"), REQ_FOTOS)
        } catch (_: Exception) {
            onFotosSeleccionadas = null
        }
    }

    private fun abrirCamara(callback: (Uri) -> Unit) {
        try {
            val valores = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, "contenido-" + System.currentTimeMillis() + ".jpg")
                put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
            }
            val uri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, valores)
            if (uri == null) return
            onCamaraTomada = callback
            camaraUri = uri
            val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                clipData = ClipData.newUri(contentResolver, "foto", uri)
            }
            startActivityForResult(intent, REQ_CAMARA)
        } catch (_: Exception) {
            onCamaraTomada = null
            camaraUri = null
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_CAMARA) {
            val cb = onCamaraTomada
            val uri = camaraUri
            onCamaraTomada = null
            camaraUri = null
            if (resultCode == RESULT_OK && uri != null) cb?.invoke(uri)
            return
        }
        if (requestCode != REQ_FOTOS) return
        val cb = onFotosSeleccionadas
        onFotosSeleccionadas = null
        if (resultCode == RESULT_OK) {
            val uris = mutableListOf<Uri>()
            val clip = data?.clipData
            if (clip != null) {
                for (i in 0 until clip.itemCount) {
                    clip.getItemAt(i).uri?.let { uris.add(it) }
                }
            } else {
                data?.data?.let { uris.add(it) }
            }
            cb?.invoke(uris)
        }
    }

    private fun botonMini(txt: String, descripcion: String): Button {
        val b = Button(this)
        b.text = txt
        b.contentDescription = descripcion
        b.isAllCaps = false
        b.setTextColor(APAGADO)
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
        b.typeface = dm500
        b.includeFontPadding = false
        b.stateListAnimator = null
        b.minWidth = 0
        b.minimumWidth = 0
        b.minHeight = dp(40)
        b.minimumHeight = dp(40)
        b.setPadding(0, 0, 0, 0)
        b.background = EstadoPresionado(8, PAPEL, PAPEL_ALT, LINEA).crear()
        return b
    }

    private fun subirFoto(uri: Uri, nombre: String): Pair<Boolean, String> {
        return try {
            val mime = if (uri.scheme == "file") "image/jpeg" else (contentResolver.getType(uri) ?: "image/jpeg")
            val bytes = abrirFlujo(uri)?.use { it.readBytes() }
                ?: return Pair(false, "No se pudo leer la foto.")
            if (bytes.isEmpty()) return Pair(false, "La foto está vacía.")
            if (bytes.size > 25 * 1024 * 1024) return Pair(false, "La foto supera 25 MB.")

            val limite = "----Contenido" + System.currentTimeMillis()
            val nombreSeguro = nombre.replace("\"", "").replace("\n", " ").ifBlank { "foto.jpg" }
            val cabecera = "--$limite\r\nContent-Disposition: form-data; name=\"archivo\"; filename=\"$nombreSeguro\"\r\nContent-Type: $mime\r\n\r\n"
            val cierre = "\r\n--$limite--\r\n"
            val cabeceraBytes = cabecera.toByteArray(Charsets.UTF_8)
            val cierreBytes = cierre.toByteArray(Charsets.UTF_8)

            val conn = URL("$WORKER_URL/api/subir").openConnection() as HttpURLConnection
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
            conn.disconnect()
            if (code !in 200..299) return Pair(false, "No se pudo subir la foto ($code): ${GitHubApi.mensaje(body)}")
            val j = JSONObject(body)
            if (!j.optBoolean("ok")) return Pair(false, j.optString("error", "No se pudo subir la foto."))
            val key = j.optString("key")
            if (key.isBlank()) return Pair(false, "El Worker no devolvió la referencia de la foto.")
            Pair(true, key)
        } catch (e: Exception) {
            Pair(false, "No se pudo subir la foto: ${e.message ?: "error de red"}")
        }
    }

    private fun crearJob(payload: JSONObject, endpoint: String): Pair<Boolean, String> {
        val r = GitHubApi.request("POST", "$WORKER_URL/api/$endpoint", token, payload)
        if (r.code !in 200..299) return Pair(false, "No se pudo iniciar la publicación (" + r.code + "): " + GitHubApi.mensaje(r.body))
        return try {
            val j = JSONObject(r.body)
            if (!j.optBoolean("ok")) return Pair(false, j.optString("error", "No se pudo publicar."))
            val jobToken = j.optString("jobToken")
            if (jobToken.isBlank()) return Pair(false, "El Worker no devolvió el trabajo.")
            Pair(true, jobToken)
        } catch (e: Exception) {
            Pair(false, "Respuesta inválida del Worker.")
        }
    }

    private fun esperarTrabajo(jobToken: String, alEstado: (String) -> Unit): Pair<Boolean, String> {
        val inicio = System.currentTimeMillis()
        val fin = inicio + 4 * 60 * 1000
        var avisado = false
        while (System.currentTimeMillis() < fin) {
            val r = GitHubApi.request("GET", "$WORKER_URL/api/trabajo/$jobToken", null, null)
            if (r.code == 404) return Pair(true, "")
            if (r.code == 200) {
                try {
                    val j = JSONObject(r.body)
                    val m = j.optJSONObject("manifest")
                    if (m != null && m.optString("estado") == "error") {
                        return Pair(false, m.optString("error", "No se pudo publicar."))
                    }
                } catch (_: Exception) { }
            }
            if (!avisado && System.currentTimeMillis() - inicio > 12000) {
                avisado = true
                alEstado("Procesando y publicando…")
            }
            try { Thread.sleep(3000) } catch (e: InterruptedException) { break }
        }
        return Pair(false, "La publicación está tardando más de lo normal. Revisa la web o actualiza la lista.")
    }

    private fun esperarDatosWeb(url: String, condicion: (String) -> Boolean): Boolean {
        val fin = System.currentTimeMillis() + 90 * 1000
        while (System.currentTimeMillis() < fin) {
            val r = GitHubApi.request("GET", "$url?t=${System.currentTimeMillis()}", null, null)
            if (r.code == 200) {
                try { if (condicion(r.body)) return true } catch (_: Exception) { }
            }
            try { Thread.sleep(3000) } catch (e: InterruptedException) { break }
        }
        return false
    }

    private fun decodificarFoto(uri: Uri, maxLado: Int = 2048): Bitmap? {
        return try {
            val limites = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            abrirFlujo(uri)?.use { BitmapFactory.decodeStream(it, null, limites) }
            if (limites.outWidth <= 0 || limites.outHeight <= 0) return null
            var muestra = 1
            while (maxOf(limites.outWidth, limites.outHeight) / muestra > maxLado) muestra *= 2
            val opciones = BitmapFactory.Options().apply { inSampleSize = muestra }
            var bmp = abrirFlujo(uri)?.use { BitmapFactory.decodeStream(it, null, opciones) } ?: return null
            if (Build.VERSION.SDK_INT >= 24) {
                try {
                    val orientacion = abrirFlujo(uri)?.use { ExifInterface(it) }?.getAttributeInt(
                        ExifInterface.TAG_ORIENTATION,
                        ExifInterface.ORIENTATION_NORMAL
                    ) ?: ExifInterface.ORIENTATION_NORMAL
                    val m = Matrix()
                    when (orientacion) {
                        ExifInterface.ORIENTATION_ROTATE_90 -> m.postRotate(90f)
                        ExifInterface.ORIENTATION_ROTATE_180 -> m.postRotate(180f)
                        ExifInterface.ORIENTATION_ROTATE_270 -> m.postRotate(270f)
                        ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> m.postScale(-1f, 1f)
                        ExifInterface.ORIENTATION_FLIP_VERTICAL -> m.postScale(1f, -1f)
                        ExifInterface.ORIENTATION_TRANSPOSE -> {
                            m.postRotate(90f)
                            m.postScale(-1f, 1f)
                        }
                        ExifInterface.ORIENTATION_TRANSVERSE -> {
                            m.postRotate(270f)
                            m.postScale(-1f, 1f)
                        }
                    }
                    if (!m.isIdentity) {
                        bmp = Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, m, true)
                    }
                } catch (_: Exception) { }
            }
            val lado = maxOf(bmp.width, bmp.height)
            if (lado > maxLado) {
                val factor = maxLado.toFloat() / lado
                bmp = Bitmap.createScaledBitmap(
                    bmp,
                    (bmp.width * factor).toInt().coerceAtLeast(1),
                    (bmp.height * factor).toInt().coerceAtLeast(1),
                    true
                )
            }
            bmp
        } catch (_: Exception) {
            null
        }
    }

    private fun guardarBitmapCache(bmp: Bitmap): Uri? {
        return try {
            val archivo = File(cacheDir, "foto-editada-" + System.currentTimeMillis() + ".jpg")
            FileOutputStream(archivo).use { salida ->
                if (!bmp.compress(Bitmap.CompressFormat.JPEG, 92, salida)) return null
            }
            Uri.fromFile(archivo)
        } catch (_: Exception) {
            null
        }
    }

    private fun editarFoto(uri: Uri, onGuardada: (Uri) -> Unit) {
        val bitmap = decodificarFoto(uri)
        if (bitmap == null) {
            avisoCorto("No se pudo abrir la foto")
            return
        }
        val cropView = FotoCropView(this)
        cropView.setBitmap(bitmap)
        val contenedor = LinearLayout(this)
        contenedor.orientation = LinearLayout.VERTICAL
        contenedor.setPadding(0, 0, 0, 0)
        contenedor.addView(cropView, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(340)))
        contenedor.addView(
            texto("Arrastra las esquinas para recortar. Arrastra dentro del recuadro para moverlo.", 11f, APAGADO, dm400, 0f, 1.35f),
            lp(0, 8)
        )
        val fila = LinearLayout(this)
        fila.orientation = LinearLayout.HORIZONTAL
        val girarIzq = boton("⟲ Girar", false, true)
        val girarDer = boton("Girar ⟳", false, true)
        val reiniciar = boton("Reiniciar", false, true)
        girarIzq.setOnClickListener { cropView.rotar(-90) }
        girarDer.setOnClickListener { cropView.rotar(90) }
        reiniciar.setOnClickListener { cropView.reiniciarRecorte() }
        fila.addView(girarIzq, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(4) })
        fila.addView(girarDer, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(4) })
        fila.addView(reiniciar, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        contenedor.addView(fila, lp(0, 10))

        val contDialogo = contenedorDialogo()
        agregarCabeceraDialogo(contDialogo, "FOTO", "Rotar y recortar")
        contDialogo.addView(contenedor, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(12) })
        val cancelar = botonDialogo("Cancelar")
        val usar = botonDialogo("Usar foto", true)
        agregarBotonesDialogo(contDialogo, listOf(cancelar, usar))
        val dlg = crearDialogoApp(contDialogo, true)
        cancelar.setOnClickListener { dlg.dismiss() }
        usar.setOnClickListener {
            val recorte = cropView.recortar()
            if (recorte == null) {
                avisoCorto("No se pudo recortar la foto")
            } else {
                val nuevaUri = guardarBitmapCache(recorte)
                if (nuevaUri == null) {
                    avisoCorto("No se pudo guardar la foto")
                } else {
                    dlg.dismiss()
                    onGuardada(nuevaUri)
                }
            }
        }
        dlg.show()
    }

    private fun animarEntradaLista(contenedor: android.view.ViewGroup, max: Int = 10) {
        val total = minOf(contenedor.childCount, max)
        for (i in 0 until total) {
            val v = contenedor.getChildAt(i)
            v.alpha = 0f
            v.translationY = dp(10).toFloat()
            v.animate()
                .alpha(1f)
                .translationY(0f)
                .setStartDelay((i * 28).toLong())
                .setDuration(240)
                .setInterpolator(DecelerateInterpolator())
                .start()
        }
        for (i in total until contenedor.childCount) {
            contenedor.getChildAt(i).alpha = 1f
        }
    }

    private fun contenedorDialogo(): LinearLayout {
        val c = LinearLayout(this)
        c.orientation = LinearLayout.VERTICAL
        c.background = rect(18, PAPEL, LINEA)
        c.setPadding(dp(22), dp(20), dp(22), dp(18))
        return c
    }

    private fun crearDialogoApp(contenido: View, cancelable: Boolean = true): Dialog {
        val d = Dialog(this)
        d.requestWindowFeature(Window.FEATURE_NO_TITLE)
        d.setContentView(contenido)
        d.setCancelable(cancelable)
        val ancho = (resources.displayMetrics.widthPixels * 0.92f).toInt()
        d.window?.apply {
            setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
            addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
            val attrs = attributes
            attrs.dimAmount = 0.55f
            attrs.width = ancho
            attrs.height = WindowManager.LayoutParams.WRAP_CONTENT
            attributes = attrs
        }
        d.setOnShowListener {
            d.window?.setLayout(ancho, WindowManager.LayoutParams.WRAP_CONTENT)
            contenido.alpha = 0f
            contenido.scaleX = 0.96f
            contenido.scaleY = 0.96f
            contenido.animate()
                .alpha(1f)
                .scaleX(1f)
                .scaleY(1f)
                .setDuration(190)
                .setInterpolator(DecelerateInterpolator())
                .start()
        }
        return d
    }

    private fun agregarCabeceraDialogo(cont: LinearLayout, eyebrow: String, titulo: String, subtitulo: String? = null) {
        cont.addView(etiqueta(eyebrow, ACENTO_TEXTO))
        cont.addView(texto(titulo, 22f, TINTA, outfit500, -0.01f), lp(6, 0))
        if (!subtitulo.isNullOrBlank()) {
            cont.addView(texto(subtitulo, 13f, APAGADO, dm400, 0f, 1.45f), lp(7, 0))
        }
    }

    private fun botonDialogo(txt: String, primario: Boolean = false, peligro: Boolean = false): Button {
        val b = boton(txt, primario, true)
        if (peligro && !primario) {
            b.setTextColor(ERROR)
            b.background = EstadoPresionado(8, PAPEL, PAPEL_ALT, ERROR).crear()
        }
        return b
    }

    private fun agregarBotonesDialogo(cont: LinearLayout, botones: List<Button>) {
        if (botones.isEmpty()) return
        val fila = LinearLayout(this)
        fila.orientation = LinearLayout.HORIZONTAL
        fila.gravity = Gravity.CENTER_VERTICAL
        fila.setPadding(0, dp(18), 0, 0)
        botones.forEachIndexed { idx, b ->
            val p = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            if (idx > 0) p.marginStart = dp(8)
            fila.addView(b, p)
        }
        cont.addView(fila)
    }

    private fun accionMini(txt: String, color: Int): TextView {
        val t = texto(txt, 11.5f, color, dm500)
        t.setPadding(dp(9), dp(7), dp(9), dp(7))
        t.background = EstadoPresionado(8, PAPEL, PAPEL_ALT, LINEA).crear()
        t.isClickable = true
        t.isFocusable = true
        return t
    }

    private fun botonAccionLista(etiqueta: String, onClick: () -> Unit): LinearLayout {
        val b = LinearLayout(this)
        b.orientation = LinearLayout.HORIZONTAL
        b.gravity = Gravity.CENTER_VERTICAL
        b.setPadding(dp(14), dp(11), dp(14), dp(11))
        b.background = EstadoPresionado(10, PAPEL, PAPEL_ALT, LINEA).crear()
        b.isClickable = true
        b.isFocusable = true
        val marca = View(this)
        marca.setBackgroundColor(ACENTO)
        b.addView(marca, LinearLayout.LayoutParams(dp(3), dp(16)).apply { marginEnd = dp(10) })
        b.addView(texto(etiqueta, 13f, TINTA, dm500), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        b.addView(texto("→", 16f, ACENTO_TEXTO, dm400))
        b.setOnClickListener { onClick() }
        return b
    }

    private fun dialogoConfirmarEliminar(titulo: String, mensaje: String, alConfirmar: () -> Unit) {
        val cont = contenedorDialogo()
        agregarCabeceraDialogo(cont, "ELIMINAR", titulo, mensaje)
        val cancelar = botonDialogo("Cancelar")
        val eliminar = botonDialogo("Eliminar", false, true)
        agregarBotonesDialogo(cont, listOf(cancelar, eliminar))
        val dlg = crearDialogoApp(cont, true)
        cancelar.setOnClickListener { dlg.dismiss() }
        eliminar.setOnClickListener {
            dlg.dismiss()
            alConfirmar()
        }
        dlg.show()
    }

    private fun confirmarConDeshacer(titulo: String, accion: () -> Unit) {
        val handler = Handler(Looper.getMainLooper())
        var cancelado = false
        val cont = contenedorDialogo()
        agregarCabeceraDialogo(cont, "ELIMINAR", titulo, "La eliminación se publica en la web. Puedes cancelarla durante unos segundos.")
        val cuenta = texto("Se eliminará en 8 s", 13f, TINTA_SUAVE, dm500)
        cuenta.setPadding(0, dp(14), 0, 0)
        cont.addView(cuenta)
        val deshacer = botonDialogo("Deshacer", true)
        val ahora = botonDialogo("Eliminar ahora", false, true)
        agregarBotonesDialogo(cont, listOf(deshacer, ahora))
        val dlg = crearDialogoApp(cont, false)
        var restante = 8
        val tick = object : Runnable {
            override fun run() {
                if (cancelado) return
                restante--
                if (restante <= 0) {
                    cancelado = true
                    if (dlg.isShowing) dlg.dismiss()
                    accion()
                    return
                }
                cuenta.text = "Se eliminará en $restante s"
                handler.postDelayed(this, 1000)
            }
        }
        deshacer.setOnClickListener {
            cancelado = true
            handler.removeCallbacksAndMessages(null)
            dlg.dismiss()
            avisoCorto("Eliminación cancelada")
        }
        ahora.setOnClickListener {
            cancelado = true
            handler.removeCallbacksAndMessages(null)
            dlg.dismiss()
            accion()
        }
        dlg.setOnDismissListener { handler.removeCallbacksAndMessages(null) }
        dlg.show()
        handler.postDelayed(tick, 1000)
    }


    private fun actualizarDatosObra(cambio: (JSONArray) -> Boolean, verificar: (JSONArray) -> Boolean): Pair<Boolean, String> {
        var ultimoError = "No se pudo guardar."
        for (intento in 0 until 2) {
            val get = GitHubApi.request("GET", "https://api.github.com/repos/$OWNER/$REPO/contents/obras-datos.js?ref=main", token, null)
            if (get.code != 200) return Pair(false, "No se pudo leer obras-datos.js (${get.code}). ${GitHubApi.mensaje(get.body)}")
            try {
                val meta = JSONObject(get.body)
                val sha = meta.getString("sha")
                val contenido = Base64.decode(meta.getString("content"), Base64.DEFAULT).toString(Charsets.UTF_8)
                val arr = parsearObras(contenido)
                if (!cambio(arr)) return Pair(false, "No hubo cambios que guardar.")
                val nuevo = "window.OBRAS = " + arr.toString() + ";\n"
                val body = JSONObject()
                    .put("message", "App: actualizar categorías de obras")
                    .put("content", Base64.encodeToString(nuevo.toByteArray(Charsets.UTF_8), Base64.NO_WRAP))
                    .put("sha", sha)
                    .put("branch", "main")
                val put = GitHubApi.request("PUT", "https://api.github.com/repos/$OWNER/$REPO/contents/obras-datos.js", token, body)
                if (put.code in 200..299) {
                    esperarDatosWeb("$HTML_BASE/obras-datos.js") { raw ->
                        try { verificar(parsearObras(raw)) } catch (_: Exception) { false }
                    }
                    return Pair(true, "")
                }
                if (put.code == 409 || put.code == 422) {
                    ultimoError = "El archivo cambió mientras editabas. Intenta de nuevo."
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

    private fun actualizarDatosDiario(cambio: (JSONObject) -> Boolean, verificar: (JSONObject) -> Boolean): Pair<Boolean, String> {
        var ultimoError = "No se pudo guardar."
        for (intento in 0 until 2) {
            val get = GitHubApi.request("GET", "https://api.github.com/repos/$OWNER/$REPO/contents/diario-datos.js?ref=main", token, null)
            if (get.code != 200) return Pair(false, "No se pudo leer diario-datos.js (${get.code}). ${GitHubApi.mensaje(get.body)}")
            try {
                val meta = JSONObject(get.body)
                val sha = meta.getString("sha")
                val contenido = Base64.decode(meta.getString("content"), Base64.DEFAULT).toString(Charsets.UTF_8)
                val d = parsearDiario(contenido)
                if (!cambio(d)) return Pair(false, "No hubo cambios que guardar.")
                val nuevo = "window.DIARIO = " + d.toString() + ";\n"
                val body = JSONObject()
                    .put("message", "App: actualizar categorías del diario")
                    .put("content", Base64.encodeToString(nuevo.toByteArray(Charsets.UTF_8), Base64.NO_WRAP))
                    .put("sha", sha)
                    .put("branch", "main")
                val put = GitHubApi.request("PUT", "https://api.github.com/repos/$OWNER/$REPO/contents/diario-datos.js", token, body)
                if (put.code in 200..299) {
                    esperarDatosWeb("$HTML_BASE/diario-datos.js") { raw ->
                        try { verificar(parsearDiario(raw)) } catch (_: Exception) { false }
                    }
                    return Pair(true, "")
                }
                if (put.code == 409 || put.code == 422) {
                    ultimoError = "El archivo cambió mientras editabas. Intenta de nuevo."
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

    private fun ejecutarConProgreso(mensaje: String, tarea: () -> Pair<Boolean, String>, alTerminar: (Boolean, String) -> Unit) {
        val cont = contenedorDialogo()
        agregarCabeceraDialogo(cont, "CONTENIDO", "Guardando cambios", mensaje)
        val pb = ProgressBar(this)
        pb.isIndeterminate = true
        pb.indeterminateTintList = ColorStateList.valueOf(ACENTO)
        cont.addView(pb, LinearLayout.LayoutParams(dp(34), dp(34)).apply {
            gravity = Gravity.CENTER_HORIZONTAL
            topMargin = dp(18)
        })
        val dlg = crearDialogoApp(cont, false)
        dlg.show()
        executor.execute {
            val res = tarea()
            runOnUiThread {
                if (dlg.isShowing) dlg.dismiss()
                alTerminar(res.first, res.second)
            }
        }
    }

    private fun dialogoRenombrarCategoria(titulo: String, actual: String, otrosNombres: List<String>, alGuardar: (String) -> Unit) {
        val cont = contenedorDialogo()
        agregarCabeceraDialogo(cont, "CATEGORÍA", titulo)
        cont.addView(etiqueta("NUEVO NOMBRE"), lp(16, 0))
        val entrada = editText("Nombre de la categoría", actual)
        cont.addView(entrada, lp(8, 0))
        val error = texto("", 12f, ERROR, dm400, 0f, 1.35f)
        error.visibility = View.GONE
        cont.addView(error, lp(8, 0))
        val cancelar = botonDialogo("Cancelar")
        val guardar = botonDialogo("Guardar", true)
        agregarBotonesDialogo(cont, listOf(cancelar, guardar))
        val dlg = crearDialogoApp(cont, true)
        dlg.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE or WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        cancelar.setOnClickListener { dlg.dismiss() }
        guardar.setOnClickListener {
            val nuevo = entrada.text.toString().trim()
            val msg = when {
                nuevo.isEmpty() -> "Escribe un nombre para la categoría."
                nuevo.equals(actual, ignoreCase = true) -> "El nombre es el mismo que el actual."
                otrosNombres.any { it.equals(nuevo, ignoreCase = true) } -> "Ya existe una categoría con ese nombre."
                else -> null
            }
            if (msg != null) {
                error.text = msg
                error.visibility = View.VISIBLE
                return@setOnClickListener
            }
            dlg.dismiss()
            alGuardar(nuevo)
        }
        dlg.show()
        entrada.requestFocus()
        entrada.setSelection(entrada.text.length)
    }

    private fun dialogoElegirCategoria(titulo: String, descripcion: String, opciones: List<String>, alElegir: (Int) -> Unit) {
        val cont = contenedorDialogo()
        agregarCabeceraDialogo(cont, "CATEGORÍA", titulo, descripcion)
        val lista = LinearLayout(this)
        lista.orientation = LinearLayout.VERTICAL
        lateinit var dlg: Dialog
        opciones.forEachIndexed { idx, nombre ->
            val fila = LinearLayout(this)
            fila.orientation = LinearLayout.HORIZONTAL
            fila.gravity = Gravity.CENTER_VERTICAL
            fila.background = EstadoPresionado(10, PAPEL_ALT, ACENTO_SUAVE, LINEA).crear()
            fila.setPadding(dp(14), dp(12), dp(14), dp(12))
            fila.isClickable = true
            fila.isFocusable = true
            fila.addView(texto(nombre, 14f, TINTA, dm500), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            fila.addView(texto("→", 16f, ACENTO_TEXTO, dm400))
            val params = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            if (idx > 0) params.topMargin = dp(8)
            fila.setOnClickListener {
                dlg.dismiss()
                alElegir(idx)
            }
            lista.addView(fila, params)
        }
        cont.addView(lista, lp(14, 0))
        val cancelar = botonDialogo("Cancelar")
        agregarBotonesDialogo(cont, listOf(cancelar))
        dlg = crearDialogoApp(cont, true)
        cancelar.setOnClickListener { dlg.dismiss() }
        dlg.show()
    }

    private fun dialogoAviso(
        eyebrow: String,
        titulo: String,
        mensaje: String,
        textoPrincipal: String = "Aceptar",
        textoExtra: String? = null,
        alPrincipal: (() -> Unit)? = null,
        alExtra: (() -> Unit)? = null,
        alCerrar: (() -> Unit)? = null
    ) {
        val cont = contenedorDialogo()
        agregarCabeceraDialogo(cont, eyebrow, titulo, mensaje)
        val principal = botonDialogo(textoPrincipal, true)
        val botones = mutableListOf<Button>()
        var extraBtn: Button? = null
        if (!textoExtra.isNullOrBlank()) {
            val extra = botonDialogo(textoExtra)
            extraBtn = extra
            botones.add(extra)
        }
        botones.add(principal)
        agregarBotonesDialogo(cont, botones)
        val dlg = crearDialogoApp(cont, true)
        if (extraBtn != null) {
            extraBtn.setOnClickListener {
                val cb = alExtra
                dlg.dismiss()
                cb?.invoke()
            }
        }
        principal.setOnClickListener {
            val cb = alPrincipal
            dlg.dismiss()
            cb?.invoke()
        }
        dlg.setOnDismissListener { alCerrar?.invoke() }
        dlg.show()
    }

    private fun dialogoAgregarCategoria(titulo: String, hint: String, alAgregar: (String) -> Unit) {
        val cont = contenedorDialogo()
        agregarCabeceraDialogo(cont, "CATEGORÍA", titulo)
        cont.addView(etiqueta("NOMBRE"), lp(16, 0))
        val entrada = editText(hint, "")
        cont.addView(entrada, lp(8, 0))
        val error = texto("", 12f, ERROR, dm400, 0f, 1.35f)
        error.visibility = View.GONE
        cont.addView(error, lp(8, 0))
        val cancelar = botonDialogo("Cancelar")
        val agregar = botonDialogo("Agregar", true)
        agregarBotonesDialogo(cont, listOf(cancelar, agregar))
        val dlg = crearDialogoApp(cont, true)
        dlg.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE or WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        cancelar.setOnClickListener { dlg.dismiss() }
        agregar.setOnClickListener {
            val nombre = entrada.text.toString().trim()
            if (nombre.isEmpty()) {
                error.text = "Escribe un nombre para la categoría."
                error.visibility = View.VISIBLE
                return@setOnClickListener
            }
            dlg.dismiss()
            alAgregar(nombre)
        }
        dlg.show()
        entrada.requestFocus()
    }

    private fun abrirGestorCategoriasObras() {
        val arr = obrasActuales
        if (arr == null) {
            avisoCorto("La lista de obras aún no está cargada")
            return
        }
        val conteo = linkedMapOf<String, Int>()
        val etiquetas = linkedMapOf<String, String>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val c = o.optString("c")
            if (c.isBlank()) continue
            conteo[c] = (conteo[c] ?: 0) + 1
            if (!etiquetas.containsKey(c)) etiquetas[c] = etiquetaCategoria(c, o.optString("cl"))
        }
        val base = listOf("oleo", "acrilico", "dibujo")
        val claves = base.filter { conteo.containsKey(it) } + conteo.keys.filter { it !in base }
        if (claves.isEmpty()) {
            avisoCorto("No hay categorías para gestionar")
            return
        }
        val cont = contenedorDialogo()
        agregarCabeceraDialogo(cont, "CONTENIDO", "Categorías de Obras", "Renombra una categoría o elimina una eligiendo a dónde mover sus obras.")
        val lista = LinearLayout(this)
        lista.orientation = LinearLayout.VERTICAL
        lateinit var gestor: Dialog
        for (c in claves) {
            val nombre = etiquetas[c] ?: c
            val fila = LinearLayout(this)
            fila.orientation = LinearLayout.VERTICAL
            fila.background = rect(12, PAPEL_ALT, LINEA)
            fila.setPadding(dp(13), dp(11), dp(13), dp(10))
            val info = LinearLayout(this)
            info.orientation = LinearLayout.VERTICAL
            info.addView(texto(nombre, 15f, TINTA, dm500))
            info.addView(etiqueta("${conteo[c]} ${if (conteo[c] == 1) "obra" else "obras"}"), lp(3, 0))
            fila.addView(info, lp(0, 0))
            val acciones = LinearLayout(this)
            acciones.orientation = LinearLayout.HORIZONTAL
            acciones.gravity = Gravity.END
            acciones.setPadding(0, dp(9), 0, 0)
            val renombrar = accionMini("Renombrar", ACENTO_TEXTO)
            renombrar.setOnClickListener {
                gestor.dismiss()
                dialogoRenombrarCategoria(
                    "Renombrar categoría",
                    nombre,
                    etiquetas.filter { it.key != c }.map { it.value }
                ) { nuevo ->
                    ejecutarConProgreso("Actualizando categoría…", {
                        actualizarDatosObra(
                            { lista ->
                                var cambios = 0
                                for (i in 0 until lista.length()) {
                                    val o = lista.optJSONObject(i) ?: continue
                                    if (o.optString("c") == c) {
                                        o.put("cl", nuevo)
                                        cambios++
                                    }
                                }
                                cambios > 0
                            },
                            { lista ->
                                var ok = true
                                for (i in 0 until lista.length()) {
                                    val o = lista.optJSONObject(i) ?: continue
                                    if (o.optString("c") == c && o.optString("cl") != nuevo) ok = false
                                }
                                ok
                            }
                        )
                    }) { ok, msg ->
                        if (ok) {
                            avisoCorto("Categoría actualizada")
                            cargarObras()
                        } else {
                            avisoCorto(msg.ifBlank { "No se pudo actualizar la categoría" })
                        }
                    }
                }
            }
            acciones.addView(renombrar)
            val eliminar = accionMini("Eliminar", ERROR)
            eliminar.setOnClickListener {
                gestor.dismiss()
                val otras = claves.filter { it != c }
                if (otras.isEmpty()) {
                    avisoCorto("No puedes eliminar la única categoría")
                    return@setOnClickListener
                }
                val etiquetasOtras = otras.map { etiquetas[it] ?: it }
                dialogoElegirCategoria(
                    "Eliminar categoría",
                    "¿A qué categoría quieres mover las ${conteo[c]} ${if (conteo[c] == 1) "obra" else "obras"} de «$nombre»?",
                    etiquetasOtras
                ) { idx ->
                    val destino = otras[idx]
                    val destinoLabel = etiquetas[destino] ?: destino
                    ejecutarConProgreso("Moviendo obras…", {
                        actualizarDatosObra(
                            { lista ->
                                var cambios = 0
                                for (i in 0 until lista.length()) {
                                    val o = lista.optJSONObject(i) ?: continue
                                    if (o.optString("c") == c) {
                                        o.put("c", destino)
                                        o.put("cl", destinoLabel)
                                        cambios++
                                    }
                                }
                                cambios > 0
                            },
                            { lista ->
                                var quedan = false
                                for (i in 0 until lista.length()) {
                                    if (lista.optJSONObject(i)?.optString("c") == c) {
                                        quedan = true
                                        break
                                    }
                                }
                                !quedan
                            }
                        )
                    }) { ok, msg ->
                        if (ok) {
                            avisoCorto("Categoría eliminada")
                            cargarObras()
                        } else {
                            avisoCorto(msg.ifBlank { "No se pudo eliminar la categoría" })
                        }
                    }
                }
            }
            acciones.addView(eliminar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginStart = dp(6) })
            fila.addView(acciones, lp(0, 0))
            val params = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            if (lista.childCount > 0) params.topMargin = dp(8)
            lista.addView(fila, params)
        }
        val scroll = ScrollView(this)
        scroll.addView(lista)
        cont.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(14) })
        val cerrar = botonDialogo("Cerrar")
        agregarBotonesDialogo(cont, listOf(cerrar))
        gestor = crearDialogoApp(cont, true)
        cerrar.setOnClickListener { gestor.dismiss() }
        gestor.show()
    }

    private fun abrirGestorCategoriasDiario() {
        val posts = diarioPosts
        if (posts == null) {
            avisoCorto("El diario aún no está cargado")
            return
        }
        val conteo = linkedMapOf<String, Int>()
        for (i in 0 until posts.length()) {
            val c = posts.optJSONObject(i)?.optString("categoria")?.trim() ?: continue
            if (c.isNotBlank()) conteo[c] = (conteo[c] ?: 0) + 1
        }
        if (conteo.isEmpty()) {
            avisoCorto("No hay categorías para gestionar")
            return
        }
        val cont = contenedorDialogo()
        agregarCabeceraDialogo(cont, "BITÁCORA", "Categorías del Diario", "Renombra una categoría o elimina una eligiendo a dónde mover sus entradas.")
        val lista = LinearLayout(this)
        lista.orientation = LinearLayout.VERTICAL
        lateinit var gestor: Dialog
        for ((nombre, cantidad) in conteo) {
            val fila = LinearLayout(this)
            fila.orientation = LinearLayout.VERTICAL
            fila.background = rect(12, PAPEL_ALT, LINEA)
            fila.setPadding(dp(13), dp(11), dp(13), dp(10))
            val info = LinearLayout(this)
            info.orientation = LinearLayout.VERTICAL
            info.addView(texto(nombre, 15f, TINTA, dm500))
            info.addView(etiqueta("$cantidad ${if (cantidad == 1) "entrada" else "entradas"}"), lp(3, 0))
            fila.addView(info, lp(0, 0))
            val acciones = LinearLayout(this)
            acciones.orientation = LinearLayout.HORIZONTAL
            acciones.gravity = Gravity.END
            acciones.setPadding(0, dp(9), 0, 0)
            val renombrar = accionMini("Renombrar", ACENTO_TEXTO)
            renombrar.setOnClickListener {
                gestor.dismiss()
                dialogoRenombrarCategoria(
                    "Renombrar categoría",
                    nombre,
                    conteo.keys.filter { it != nombre }
                ) { nuevo ->
                    ejecutarConProgreso("Actualizando categoría…", {
                        actualizarDatosDiario(
                            { d ->
                                val listaPosts = d.optJSONArray("posts") ?: return@actualizarDatosDiario false
                                var cambios = 0
                                for (i in 0 until listaPosts.length()) {
                                    val post = listaPosts.optJSONObject(i) ?: continue
                                    if (post.optString("categoria") == nombre) {
                                        post.put("categoria", nuevo)
                                        cambios++
                                    }
                                }
                                cambios > 0
                            },
                            { d ->
                                val listaPosts = d.optJSONArray("posts") ?: JSONArray()
                                var quedan = false
                                for (i in 0 until listaPosts.length()) {
                                    if (listaPosts.optJSONObject(i)?.optString("categoria") == nombre) {
                                        quedan = true
                                        break
                                    }
                                }
                                !quedan
                            }
                        )
                    }) { ok, msg ->
                        if (ok) {
                            avisoCorto("Categoría actualizada")
                            cargarDiario()
                        } else {
                            avisoCorto(msg.ifBlank { "No se pudo actualizar la categoría" })
                        }
                    }
                }
            }
            acciones.addView(renombrar)
            val eliminar = accionMini("Eliminar", ERROR)
            eliminar.setOnClickListener {
                gestor.dismiss()
                val otras = conteo.keys.filter { it != nombre }
                if (otras.isEmpty()) {
                    avisoCorto("No puedes eliminar la única categoría")
                    return@setOnClickListener
                }
                dialogoElegirCategoria(
                    "Eliminar categoría",
                    "¿A qué categoría quieres mover las $cantidad ${if (cantidad == 1) "entrada" else "entradas"} de «$nombre»?",
                    otras
                ) { idx ->
                    val destino = otras[idx]
                    ejecutarConProgreso("Moviendo entradas…", {
                        actualizarDatosDiario(
                            { d ->
                                val listaPosts = d.optJSONArray("posts") ?: return@actualizarDatosDiario false
                                var cambios = 0
                                for (i in 0 until listaPosts.length()) {
                                    val post = listaPosts.optJSONObject(i) ?: continue
                                    if (post.optString("categoria") == nombre) {
                                        post.put("categoria", destino)
                                        cambios++
                                    }
                                }
                                cambios > 0
                            },
                            { d ->
                                val listaPosts = d.optJSONArray("posts") ?: JSONArray()
                                var quedan = false
                                for (i in 0 until listaPosts.length()) {
                                    if (listaPosts.optJSONObject(i)?.optString("categoria") == nombre) {
                                        quedan = true
                                        break
                                    }
                                }
                                !quedan
                            }
                        )
                    }) { ok, msg ->
                        if (ok) {
                            avisoCorto("Categoría eliminada")
                            cargarDiario()
                        } else {
                            avisoCorto(msg.ifBlank { "No se pudo eliminar la categoría" })
                        }
                    }
                }
            }
            acciones.addView(eliminar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginStart = dp(6) })
            fila.addView(acciones, lp(0, 0))
            val params = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            if (lista.childCount > 0) params.topMargin = dp(8)
            lista.addView(fila, params)
        }
        val scroll = ScrollView(this)
        scroll.addView(lista)
        cont.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(14) })
        val cerrar = botonDialogo("Cerrar")
        agregarBotonesDialogo(cont, listOf(cerrar))
        gestor = crearDialogoApp(cont, true)
        cerrar.setOnClickListener { gestor.dismiss() }
        gestor.show()
    }


    private fun publicarObraConFotos(
        esNueva: Boolean,
        slug: String,
        t: String,
        te: String,
        m: String,
        c: String,
        cl: String,
        alt: String,
        fotos: MutableList<FotoItem>,
        portada: Int,
        cambiosFotos: Boolean,
        snapshot: String?,
        alEstado: (String) -> Unit
    ): Triple<Boolean, String, String> {
        for (f in fotos) {
            if (f.tipo == "nueva" && f.key.isNullOrBlank()) {
                val uri = f.uri ?: return Triple(false, "Falta una de las fotos nuevas.", "")
                val subida = subirFoto(uri, f.nombre)
                if (!subida.first) return Triple(false, subida.second, "")
                f.key = subida.second
            }
        }
        val campos = JSONObject()
            .put("t", t)
            .put("te", te)
            .put("m", m)
            .put("c", c)
            .put("cl", cl)
            .put("alt", alt)
        val arr = JSONArray()
        for (f in fotos) {
            if (f.tipo == "existente") {
                arr.put(JSONObject().put("tipo", "existente").put("indice", f.indice))
            } else {
                arr.put(JSONObject().put("tipo", "nueva").put("key", f.key ?: "").put("nombre", f.nombre))
            }
        }
        val payload = JSONObject()
            .put("modo", if (esNueva) "crear" else "editar")
            .put("slug", if (esNueva) JSONObject.NULL else slug)
            .put("campos", campos)
            .put("fotos", arr)
            .put("portada", portada)
            .put("cambiosFotos", cambiosFotos)

        val inicio = crearJob(payload, "publicar-obra")
        if (!inicio.first) return Triple(false, inicio.second, "")
        alEstado("Procesando y publicando…")
        val espera = esperarTrabajo(inicio.second, alEstado)
        if (!espera.first) return Triple(false, espera.second, "")
        alEstado("Actualizando la web…")
        var slugEncontrado = slug
        val visto = esperarDatosWeb("$HTML_BASE/obras-datos.js") { raw ->
            val arr = parsearObras(raw)
            if (esNueva) {
                var encontrada = false
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    if (o.optString("t") == t) {
                        slugEncontrado = o.optString("slug")
                        encontrada = true
                        break
                    }
                }
                encontrada
            } else {
                var actual: JSONObject? = null
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    if (o.optString("slug") == slug) { actual = o; break }
                }
                actual != null && actual.toString() != (snapshot ?: "")
            }
        }
        return Triple(true, if (visto) "" else "Publicado. La web puede tardar unos segundos en reflejarse.", slugEncontrado)
    }

    private fun abrirEditor(original: JSONObject, esNueva: Boolean = false) {
        pantallaActual = "editor"
        val slug = if (esNueva) "" else original.optString("slug")
        val (scroll, col) = pantalla()
        val velo = VeloProgreso()
        agregarMarca(col)

        val filaTop = LinearLayout(this)
        filaTop.orientation = LinearLayout.HORIZONTAL
        filaTop.gravity = Gravity.CENTER_VERTICAL
        val volver = enlace("← Volver")
        volver.setOnClickListener { cargarObras() }
        filaTop.addView(volver, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        val slugTv = texto(if (esNueva) "Nueva obra" else "/obras/$slug.html", 10f, APAGADO, dm400, 0f, 1.2f)
        slugTv.setPadding(dp(10), 0, 0, 0)
        filaTop.addView(slugTv, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        col.addView(filaTop, lp(0, 8))

        agregarCabeceraSeccion(
            col,
            if (esNueva) "Nueva obra" else "Ficha de obra",
            if (esNueva) "Añadir obra" else "Editar obra",
            if (esNueva) "La obra se publica al guardar. Se necesita al menos una foto."
            else "Los cambios se publican en la web al guardar."
        )

        val tEdit = editText("Título", if (esNueva) "" else original.optString("t"))
        agregarCampo(col, "Título", tEdit)

        val teEdit = editText("Técnica", if (esNueva) "" else original.optString("te"))
        agregarCampo(col, "Técnica", teEdit)

        val mEdit = editText("Medidas, por ejemplo 60 × 80 cm", if (esNueva) "" else original.optString("m"))
        agregarCampo(col, "Medidas", mEdit)

        val cActual = if (esNueva) "oleo" else original.optString("c")
        val categorias = mutableListOf("oleo" to "Óleo", "acrilico" to "Acrílico", "dibujo" to "Dibujo")
        val listaObras = obrasActuales
        if (listaObras != null) {
            for (i in 0 until listaObras.length()) {
                val o = listaObras.optJSONObject(i) ?: continue
                val c = o.optString("c")
                if (c.isBlank() || categorias.any { it.first == c }) continue
                categorias.add(c to etiquetaCategoria(c, o.optString("cl")))
            }
        }
        if (cActual.isNotEmpty() && categorias.none { it.first == cActual }) {
            categorias.add(cActual to etiquetaCategoria(cActual, if (esNueva) "" else original.optString("cl")))
        }
        var categoriaSeleccionada = cActual.ifEmpty { "oleo" }
        var categoriaEtiqueta = categorias.firstOrNull { it.first == categoriaSeleccionada }?.second
            ?: etiquetaCategoria(categoriaSeleccionada, "")
        val chips = mutableListOf<Pair<Button, String>>()
        var botonMas: Button? = null

        col.addView(etiqueta("Categoría"), lp(4, 8))
        val filaChips = LinearLayout(this)
        filaChips.orientation = LinearLayout.HORIZONTAL
        val scrollChips = android.widget.HorizontalScrollView(this)
        scrollChips.isHorizontalScrollBarEnabled = false
        scrollChips.addView(filaChips)
        col.addView(scrollChips, lp(0, 16))

        lateinit var renderCategorias: () -> Unit
        renderCategorias = {
            filaChips.removeAllViews()
            chips.clear()
            categorias.forEach { (valor, etiquetaValor) ->
                val chip = Button(this)
                chip.text = etiquetaValor
                chip.isAllCaps = false
                chip.textSize = 11f
                chip.typeface = dm500
                chip.letterSpacing = 0.06f
                chip.includeFontPadding = false
                chip.stateListAnimator = null
                chip.minWidth = 0
                chip.minimumWidth = 0
                chip.minHeight = dp(44)
                chip.minimumHeight = dp(44)
                chip.setPadding(dp(14), dp(8), dp(14), dp(8))
                chip.setOnClickListener {
                    categoriaSeleccionada = valor
                    categoriaEtiqueta = etiquetaValor
                    chips.forEach { (otro, v) -> estiloChip(otro, v == valor) }
                }
                chips.add(chip to valor)
                estiloChip(chip, valor == categoriaSeleccionada)
                filaChips.addView(chip, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = dp(6)
                })
            }
            val mas = Button(this)
            mas.text = "+"
            mas.contentDescription = "Agregar categoría"
            mas.isAllCaps = false
            mas.textSize = 18f
            mas.typeface = dm500
            mas.includeFontPadding = false
            mas.stateListAnimator = null
            mas.minWidth = 0
            mas.minimumWidth = 0
            mas.minHeight = dp(44)
            mas.minimumHeight = dp(44)
            mas.setPadding(dp(14), dp(6), dp(14), dp(8))
            estiloChip(mas, false)
            mas.setOnClickListener {
                val entrada = editText("Nombre de la categoría", "")
                dialogoAgregarCategoria("Nueva categoría", "Nombre de la categoría") { nombre ->
                    val clave = normalizarCategoria(nombre)
                    if (clave.isEmpty()) return@dialogoAgregarCategoria
                    val existente = categorias.firstOrNull { it.first == clave }
                    if (existente != null) {
                        categoriaSeleccionada = existente.first
                        categoriaEtiqueta = existente.second
                    } else {
                        categorias.add(clave to nombre)
                        categoriaSeleccionada = clave
                        categoriaEtiqueta = nombre
                    }
                    renderCategorias()
                }
            }
            botonMas = mas
            filaChips.addView(mas, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        }
        renderCategorias()

        val altEdit = editText(
            "Texto alternativo para SEO",
            if (esNueva) "" else original.optString("alt"),
            InputType.TYPE_CLASS_TEXT,
            true
        )
        agregarCampo(col, "Texto alternativo", altEdit)

        // Fotos: existentes + nuevas, con portada, orden y eliminación
        val fotos = mutableListOf<FotoItem>()
        if (!esNueva) {
            val nVistas = original.optJSONArray("v")?.length() ?: 0
            val nFotos = if (nVistas > 0) nVistas else 1
            for (i in 0 until nFotos) fotos.add(FotoItem("existente", indice = i))
        }
        var portada = 0
        var cambiosFotos = false

        col.addView(etiqueta("Fotos"), lp(4, 8))
        col.addView(
            texto("Toca una foto para usarla como portada. Escribe su pie, usa ↑ ↓ para ordenar y ✕ para quitar.", 12f, APAGADO, dm400, 0f, 1.4f),
            lp(0, 8)
        )

        val fotosContenedor = LinearLayout(this)
        fotosContenedor.orientation = LinearLayout.VERTICAL
        col.addView(fotosContenedor, lp(0, 4))

        val filaBotonesFotos = LinearLayout(this)
        filaBotonesFotos.orientation = LinearLayout.HORIZONTAL
        val agregarFotos = boton("Añadir fotos", false, true)
        val btnCamara = boton("Tomar foto", false, true)
        filaBotonesFotos.addView(agregarFotos, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(5) })
        filaBotonesFotos.addView(btnCamara, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(5) })
        col.addView(filaBotonesFotos, lp(0, 18))

        fun renderFotos() {
            fotosContenedor.removeAllViews()
            if (fotos.isEmpty()) {
                fotosContenedor.addView(
                    texto("Aún no hay fotos. Pulsa “Añadir fotos”.", 13f, APAGADO, dm400, 0f, 1.4f),
                    lp(10, 8)
                )
                return
            }
            fotos.forEachIndexed { idx, foto ->
                val fila = LinearLayout(this)
                fila.orientation = LinearLayout.HORIZONTAL
                fila.gravity = Gravity.CENTER_VERTICAL
                fila.setPadding(dp(4), dp(8), dp(4), dp(8))

                val img = ImageView(this)
                img.layoutParams = LinearLayout.LayoutParams(dp(64), dp(64))
                img.scaleType = ImageView.ScaleType.CENTER_CROP
                img.background = rect(8, PAPEL_ALT, LINEA)
                img.clipToOutline = true
                img.contentDescription = "Foto ${idx + 1}"
                val marcarPortada = View.OnClickListener {
                    portada = idx
                    cambiosFotos = true
                    vibracionSuave()
                    renderFotos()
                }
                img.setOnClickListener(marcarPortada)
                fila.addView(img)
                if (foto.tipo == "existente") {
                    cargarMiniatura(img, "$HTML_BASE/imagenes/${miniaturaDe(original, foto.indice)}", null)
                } else {
                    cargarMiniatura(img, null, foto.uri)
                }

                val info = LinearLayout(this)
                info.orientation = LinearLayout.VERTICAL
                info.setPadding(dp(10), 0, dp(4), 0)
                info.addView(texto(if (idx == portada) "Portada" else "Foto ${idx + 1}", 14f, if (idx == portada) ACENTO_TEXTO else TINTA, dm500))
                info.addView(etiqueta(if (foto.tipo == "nueva") "Nueva" else "Actual"), lp(3, 0))
                val accionesFoto = LinearLayout(this)
                accionesFoto.orientation = LinearLayout.HORIZONTAL
                accionesFoto.setPadding(0, dp(4), 0, 0)
                val ver = texto("Ver foto", 11f, ACENTO_TEXTO, dm500)
                ver.setPadding(0, 0, dp(12), 0)
                ver.isClickable = true
                ver.isFocusable = true
                ver.setOnClickListener {
                    val itemsVisor = fotos.mapIndexed { i, f ->
                        val url = if (f.tipo == "existente") "$HTML_BASE/imagenes/${vistaDe(original, f.indice)}" else null
                        VisorFoto("Foto ${i + 1}", url, if (f.tipo == "nueva") f.uri else null)
                    }
                    mostrarVisorFotos(itemsVisor, idx)
                }
                accionesFoto.addView(ver)
                if (foto.tipo == "nueva") {
                    val editar = texto("Editar foto", 11f, ACENTO_TEXTO, dm500)
                    editar.isClickable = true
                    editar.isFocusable = true
                    editar.setOnClickListener {
                        val actual = foto.uri ?: return@setOnClickListener
                        editarFoto(actual) { nuevaUri ->
                            foto.uri = nuevaUri
                            foto.key = null
                            cambiosFotos = true
                            vibracionSuave()
                            renderFotos()
                        }
                    }
                    accionesFoto.addView(editar)
                }
                info.addView(accionesFoto)
                info.isClickable = true
                info.setOnClickListener(marcarPortada)
                fila.addView(info, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

                val subir = botonMini("↑", "Subir foto")
                subir.isEnabled = idx > 0
                subir.alpha = if (idx > 0) 1f else 0.3f
                subir.layoutParams = LinearLayout.LayoutParams(dp(36), dp(40)).apply { marginEnd = dp(3) }
                subir.setOnClickListener {
                    if (idx > 0) {
                        val tmp = fotos[idx - 1]
                        fotos[idx - 1] = fotos[idx]
                        fotos[idx] = tmp
                        if (portada == idx) portada = idx - 1 else if (portada == idx - 1) portada = idx
                        cambiosFotos = true
                        vibracionSuave()
                        renderFotos()
                    }
                }
                fila.addView(subir)

                val bajar = botonMini("↓", "Bajar foto")
                bajar.isEnabled = idx < fotos.size - 1
                bajar.alpha = if (idx < fotos.size - 1) 1f else 0.3f
                bajar.layoutParams = LinearLayout.LayoutParams(dp(36), dp(40)).apply { marginEnd = dp(3) }
                bajar.setOnClickListener {
                    if (idx < fotos.size - 1) {
                        val tmp = fotos[idx + 1]
                        fotos[idx + 1] = fotos[idx]
                        fotos[idx] = tmp
                        if (portada == idx) portada = idx + 1 else if (portada == idx + 1) portada = idx
                        cambiosFotos = true
                        vibracionSuave()
                        renderFotos()
                    }
                }
                fila.addView(bajar)

                val quitar = botonMini("✕", "Quitar foto")
                quitar.layoutParams = LinearLayout.LayoutParams(dp(36), dp(40))
                quitar.setOnClickListener {
                    fotos.removeAt(idx)
                    if (portada > idx) portada -= 1
                    if (portada >= fotos.size) portada = (fotos.size - 1).coerceAtLeast(0)
                    cambiosFotos = true
                    renderFotos()
                }
                fila.addView(quitar)

                fotosContenedor.addView(fila)
                val linea = View(this)
                linea.setBackgroundColor(LINEA)
                fotosContenedor.addView(linea, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)))
            }
        }

        agregarFotos.setOnClickListener {
            elegirFotos { uris ->
                if (uris.isNotEmpty()) {
                    uris.forEach { uri -> fotos.add(FotoItem("nueva", uri = uri, nombre = nombreDesdeUri(uri))) }
                    cambiosFotos = true
                    renderFotos()
                }
            }
        }
        btnCamara.setOnClickListener {
            abrirCamara { uri ->
                fotos.add(FotoItem("nueva", uri = uri, nombre = nombreDesdeUri(uri)))
                cambiosFotos = true
                renderFotos()
            }
        }
        renderFotos()

        agregarDivisor(col, 4, 16)

        val estado = texto("", 13f, APAGADO, dm500, 0f, 1.35f)
        col.addView(estado, lp(0, 12))

        val guardar = boton("Guardar y publicar")
        col.addView(guardar, lp(0, 0))

        guardar.setOnClickListener {
            val t = tEdit.text.toString().trim()
            val te = teEdit.text.toString().trim()
            if (t.isEmpty() || te.isEmpty()) {
                estado.setTextColor(ERROR)
                estado.text = "El título y la técnica son obligatorios."
                return@setOnClickListener
            }
            if (fotos.isEmpty()) {
                estado.setTextColor(ERROR)
                estado.text = "La obra necesita al menos una foto."
                return@setOnClickListener
            }
            val c = categoriaSeleccionada
            val cl = categoriaEtiqueta
            val m = mEdit.text.toString().trim()
            val alt = altEdit.text.toString().trim()

            fun guardarSinConexion() {
                guardar.isEnabled = false
                estado.setTextColor(APAGADO)
                estado.text = "Guardando borrador sin conexión…"
                velo.mostrar(
                    "Guardando borrador",
                    listOf("Guardando fotos", "Guardando en la cola", "Listo"),
                    "Guardando fotos…"
                )
                encolarObraOffline(esNueva, slug, t, te, m, c, cl, alt, fotos, portada, esNueva || cambiosFotos) { ok, msg ->
                    velo.ocultar()
                    if (ok) {
                        estado.setTextColor(ACENTO_TEXTO)
                        estado.text = "Guardada sin conexión."
                        guardar.text = "En cola"
                        guardar.isEnabled = true
                        solicitarPermisoNotificaciones()
                        vibracionSuave()
                        dialogoAviso(
                            eyebrow = "SIN CONEXIÓN",
                            titulo = "Obra guardada para después",
                            mensaje = "Se publicará automáticamente cuando vuelva la conexión. También puedes revisarla en Pendientes.",
                            textoPrincipal = "Volver al listado",
                            alCerrar = { cargarObras() }
                        )
                    } else {
                        estado.setTextColor(ERROR)
                        estado.text = msg
                        guardar.isEnabled = true
                        dialogoAviso(
                            eyebrow = "ERROR",
                            titulo = "No se pudo guardar el borrador",
                            mensaje = msg.ifBlank { "Ocurrió un problema al guardar las fotos." },
                            textoPrincipal = "Entendido"
                        )
                    }
                }
            }

            if (!hayConexion()) {
                guardarSinConexion()
                return@setOnClickListener
            }

            var publicarAhora: () -> Unit = {}
            publicarAhora = {
guardar.isEnabled = false
            estado.setTextColor(APAGADO)
            estado.text = if (!esNueva && !cambiosFotos) "Guardando y publicando…" else "Subiendo fotos y publicando…"
            tEdit.isEnabled = false
            teEdit.isEnabled = false
            mEdit.isEnabled = false
            altEdit.isEnabled = false
            agregarFotos.isEnabled = false
            btnCamara.isEnabled = false
            fotosContenedor.alpha = 0.55f
            chips.forEach { it.first.isEnabled = false }
            botonMas?.isEnabled = false

            val snapshotOriginal = if (esNueva) null else original.toString()
            val alEstado: (String) -> Unit = { msg -> runOnUiThread { estado.text = msg; velo.actualizar(msg) } }
            velo.mostrar(
                "Publicando obra",
                listOf("Preparando fotos y datos", "Procesando y publicando", "Actualizando la web", "Publicado"),
                "Preparando fotos y datos…"
            )
            executor.execute {
                val resultado = publicarObraConFotos(
                    esNueva, slug, t, te, m, c, cl, alt, fotos, portada,
                    esNueva || cambiosFotos, snapshotOriginal, alEstado
                )
                runOnUiThread {
                    if (resultado.first) {
                        estado.setTextColor(ACENTO_TEXTO)
                        estado.text = if (resultado.second.isBlank()) "Publicado." else resultado.second
                        guardar.text = "Publicado"
                        vibracionSuave()
                        avisoCorto(if (esNueva) "Obra publicada" else "Cambios publicados")
                        velo.completado("Publicado")
                        velo.ocultar()
                        val slugFinal = resultado.third
                        dialogoAviso(
                            eyebrow = "PUBLICADO",
                            titulo = "Publicado",
                            mensaje = if (resultado.second.isBlank()) (if (esNueva) "La obra ya está en la web." else "Los cambios ya están en la web.") else resultado.second,
                            textoPrincipal = "Volver al listado",
                            textoExtra = if (slugFinal.isNotBlank()) "Ver en la web" else null,
                            alExtra = { if (slugFinal.isNotBlank()) abrirUrl("$HTML_BASE/obras/$slugFinal.html") },
                            alCerrar = { cargarObras() }
                        )
                    } else {
                        velo.ocultar()
                        estado.setTextColor(ERROR)
                        estado.text = resultado.second
                        guardar.isEnabled = true
                        tEdit.isEnabled = true
                        teEdit.isEnabled = true
                        mEdit.isEnabled = true
                        altEdit.isEnabled = true
                        agregarFotos.isEnabled = true
                        btnCamara.isEnabled = true
                        fotosContenedor.alpha = 1f
                        chips.forEach { it.first.isEnabled = true }
                        botonMas?.isEnabled = true
                        if (esErrorRed(resultado.second)) {
                            guardarSinConexion()
                        } else {
                            dialogoAviso(
                                eyebrow = "ERROR",
                                titulo = "No se pudo publicar",
                                mensaje = resultado.second,
                                textoPrincipal = "Reintentar",
                                textoExtra = "Volver a editar",
                                alPrincipal = { publicarAhora() }
                            )
                        }
                    }
                }
            }
}
            publicarAhora()
        }
        if (!esNueva) {
            val eliminar = boton("Eliminar obra", false)
            eliminar.setTextColor(ERROR)
            eliminar.background = EstadoPresionado(8, PAPEL, PAPEL_ALT, ERROR).crear()
            col.addView(eliminar, lp(12, 0))
            fun ejecutarEliminarObra() {
                        eliminar.isEnabled = false
                        guardar.isEnabled = false
                        estado.setTextColor(APAGADO)
                        estado.text = "Eliminando y publicando…"
                        tEdit.isEnabled = false
                        teEdit.isEnabled = false
                        mEdit.isEnabled = false
                        altEdit.isEnabled = false
                        agregarFotos.isEnabled = false
                        btnCamara.isEnabled = false
                        fotosContenedor.alpha = 0.55f
                        chips.forEach { it.first.isEnabled = false }
                        botonMas?.isEnabled = false
                        val alEstado: (String) -> Unit = { msg -> runOnUiThread { estado.text = msg; velo.actualizar(msg) } }
                        velo.mostrar(
                            "Eliminando obra",
                            listOf("Eliminando obra", "Procesando", "Actualizando la web", "Listo"),
                            "Eliminando…"
                        )
                        executor.execute {
                            val res = eliminarObra(slug, alEstado)
                            runOnUiThread {
                                if (res.first) {
                                    estado.setTextColor(ACENTO_TEXTO)
                                    estado.text = "Obra eliminada."
                                    eliminar.text = "Eliminada"
                                    vibracionSuave()
                                    avisoCorto("Obra eliminada")
                                    velo.completado("Obra eliminada")
                                    velo.ocultar()
                                    dialogoAviso(
                                        eyebrow = "ELIMINADO",
                                        titulo = "Obra eliminada",
                                        mensaje = "La obra ya no aparece en la web.",
                                        textoPrincipal = "Volver al listado",
                                        alCerrar = { cargarObras() }
                                    )
                                } else {
                                    velo.ocultar()
                                    estado.setTextColor(ERROR)
                                    estado.text = res.second
                                    eliminar.isEnabled = true
                                    guardar.isEnabled = true
                                    tEdit.isEnabled = true
                                    teEdit.isEnabled = true
                                    mEdit.isEnabled = true
                                    altEdit.isEnabled = true
                                    agregarFotos.isEnabled = true
                                    btnCamara.isEnabled = true
                                    fotosContenedor.alpha = 1f
                                    chips.forEach { it.first.isEnabled = true }
                                    botonMas?.isEnabled = true
                                }
                            }
                        }
            }
            fun confirmarEliminarObra(extra: String) {
                dialogoConfirmarEliminar(
                    "Eliminar obra",
                    "¿Eliminar «" + original.optString("t") + "»? Se borrarán su ficha y sus fotos.$extra La eliminación se publica en la web."
                ) {
                    confirmarConDeshacer("Eliminar obra") { ejecutarEliminarObra() }
                }
            }
            eliminar.setOnClickListener {
                eliminar.isEnabled = false
                estado.setTextColor(APAGADO)
                estado.text = "Revisando enlaces del Diario…"
                executor.execute {
                    val refs = contarReferenciasDiario(slug)
                    runOnUiThread {
                        eliminar.isEnabled = true
                        estado.text = ""
                        val partes = mutableListOf<String>()
                        if (refs.first > 0) partes.add("${refs.first} ${if (refs.first == 1) "entrada" else "entradas"} del Diario")
                        if (refs.second > 0) partes.add("${refs.second} ${if (refs.second == 1) "foto" else "fotos"} del taller")
                        val extra = if (partes.isNotEmpty()) " Está enlazada desde ${partes.joinToString(" y ")}; al eliminarla se quitarán esos enlaces." else ""
                        confirmarEliminarObra(extra)
                    }
                }
            }
        }

        agregarPie(col)
        setContentView(velo.envolver(scroll))
    }

    private fun eliminarObra(slug: String, alEstado: (String) -> Unit): Pair<Boolean, String> {
        val payload = JSONObject().put("modo", "eliminar").put("slug", slug)
        val inicio = crearJob(payload, "publicar-obra")
        if (!inicio.first) return Pair(false, inicio.second)
        alEstado("Procesando y publicando…")
        val espera = esperarTrabajo(inicio.second, alEstado)
        if (!espera.first) return Pair(false, espera.second)
        alEstado("Actualizando la web…")
        esperarDatosWeb("$HTML_BASE/obras-datos.js") { raw ->
            val arr = parsearObras(raw)
            var existe = false
            for (i in 0 until arr.length()) if (arr.optJSONObject(i)?.optString("slug") == slug) { existe = true; break }
            !existe
        }
        return Pair(true, "")
    }

    private fun parsearDiario(raw: String): JSONObject {
        val a = raw.indexOf('{')
        val b = raw.lastIndexOf('}')
        if (a < 0 || b <= a) throw IllegalStateException("Formato de diario-datos.js no reconocido")
        return JSONObject(raw.substring(a, b + 1))
    }

    private fun contarReferenciasDiario(slug: String): Pair<Int, Int> {
        var posts = 0
        var fotos = 0
        try {
            val rd = GitHubApi.request("GET", "$HTML_BASE/diario-datos.js?t=${System.currentTimeMillis()}", null, null)
            if (rd.code == 200) {
                val d = parsearDiario(rd.body)
                val arr = d.optJSONArray("posts") ?: JSONArray()
                for (i in 0 until arr.length()) {
                    val post = arr.optJSONObject(i) ?: continue
                    if (post.optString("obra") == slug) posts++
                }
            }
        } catch (_: Exception) { }
        try {
            val rm = GitHubApi.request("GET", "$HTML_BASE/auditoria/taller-manifest.json?t=${System.currentTimeMillis()}", null, null)
            if (rm.code == 200) {
                val m = JSONObject(rm.body)
                val arr = m.optJSONArray("photos") ?: JSONArray()
                for (i in 0 until arr.length()) {
                    val photo = arr.optJSONObject(i) ?: continue
                    if (!photo.isNull("work") && photo.optString("work") == slug) fotos++
                }
            }
        } catch (_: Exception) { }
        return Pair(posts, fotos)
    }

    private fun cargarDiario() {
        pantallaActual = "diario"
        val (scroll, col) = pantalla()
        agregarMarca(col)
        agregarCabeceraSeccion(col, "Bitácora", "Diario de Taller", "Cargando las entradas…")
        mostrarSkeletonLista(col, 4)
        agregarPie(col)
        setContentView(scroll)

        executor.execute {
            val r = GitHubApi.request("GET", "$HTML_BASE/diario-datos.js?t=${System.currentTimeMillis()}", null, null)
            val offline = r.code != 200
            val raw = if (!offline) r.body else leerCacheDatos("cacheDiario")
            if (raw == null) {
                runOnUiThread {
                    mostrarErrorEn(col, "No se pudo cargar el diario. ${GitHubApi.mensaje(r.body)}", "diario")
                }
                return@execute
            }
            if (!offline) guardarCacheDatos("cacheDiario", r.body)
            try {
                val obj = parsearDiario(raw)
                val caps = mutableMapOf<Int, String>()
                var versionLocal = hashCorto(raw)
                try {
                    var manifestRaw: String? = null
                    if (offline) {
                        manifestRaw = leerCacheDatos("cacheManifest")
                    } else {
                        val mr = GitHubApi.request("GET", "$HTML_BASE/auditoria/taller-manifest.json?t=${System.currentTimeMillis()}", null, null)
                        if (mr.code == 200) {
                            manifestRaw = mr.body
                            guardarCacheDatos("cacheManifest", mr.body)
                        } else {
                            manifestRaw = leerCacheDatos("cacheManifest")
                        }
                    }
                    if (manifestRaw != null) {
                        versionLocal = hashCorto(raw + "|" + manifestRaw)
                        val m = JSONObject(manifestRaw)
                        val arr = m.optJSONArray("photos") ?: JSONArray()
                        for (i in 0 until arr.length()) {
                            val photo = arr.optJSONObject(i) ?: continue
                            val id = photo.optString("id").substringAfter("-", "").toIntOrNull() ?: continue
                            caps[id] = photo.optString("caption")
                        }
                    }
                } catch (_: Exception) { }
                usandoCacheOffline = offline
                runOnUiThread {
                    if (offline) avisoCorto("Sin conexión: mostrando datos guardados")
                    diarioCaptions = caps
                    diarioVersion = versionLocal
                    mostrarListaDiario(col, obj)
                }
            } catch (e: Exception) {
                runOnUiThread {
                    mostrarErrorEn(col, "No se pudo leer el diario. ${e.message ?: ""}", "diario")
                }
            }
        }
    }

    private fun mostrarListaDiario(col: LinearLayout, diario: JSONObject) {
        detenerSkeleton()
        col.removeAllViews()
        agregarMarca(col)

        val posts = diario.optJSONArray("posts") ?: JSONArray()
        diarioPosts = posts
        diarioHome = mutableSetOf()
        val homeArr = diario.optJSONArray("home")
        if (homeArr != null) {
            for (i in 0 until homeArr.length()) diarioHome.add(homeArr.optString(i))
        } else {
            for (i in 0 until posts.length()) diarioHome.add(posts.optJSONObject(i)?.optString("slug") ?: "")
        }
        agregarCabeceraSeccion(
            col,
            "Bitácora",
            "Diario de Taller",
            "${posts.length()} entradas publicadas. Toca una para editar su texto o sus fotos."
        )
        agregarAvisoOffline(col)

        val filaBuscar = LinearLayout(this)
        filaBuscar.orientation = LinearLayout.HORIZONTAL
        filaBuscar.gravity = Gravity.CENTER_VERTICAL
        val buscar = editText("Buscar por título, categoría o extracto", "")
        filaBuscar.addView(buscar, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8) })
        val nueva = boton("Nueva entrada", true, true)
        nueva.setOnClickListener { abrirEditorDiario(JSONObject(), true) }
        filaBuscar.addView(nueva)
        col.addView(filaBuscar, lp(0, 10))
        val pendientesDiario = contarColaOffline()
        if (pendientesDiario > 0) col.addView(botonAccionLista("Pendientes sin conexión ($pendientesDiario)") { abrirColaOffline() }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8) })

        val conteoCat = linkedMapOf<String, Int>()
        for (i in 0 until posts.length()) {
            val post = posts.optJSONObject(i) ?: continue
            val c = post.optString("categoria")
            if (c.isNotBlank()) conteoCat[c] = (conteoCat[c] ?: 0) + 1
        }
        var filtroCat = "todas"

        val filtros = LinearLayout(this)
        filtros.orientation = LinearLayout.HORIZONTAL
        val scrollFiltros = android.widget.HorizontalScrollView(this)
        scrollFiltros.isHorizontalScrollBarEnabled = false
        scrollFiltros.addView(filtros)
        col.addView(scrollFiltros, lp(0, 8))
        agregarDivisor(col, 8, 0)

        val lista = LinearLayout(this)
        lista.orientation = LinearLayout.VERTICAL
        col.addView(lista, lp(0, 0))

        val vacio = texto("No hay entradas que coincidan con la búsqueda o el filtro.", 14f, APAGADO, dm400, 0f, 1.45f)
        vacio.background = rect(14, PAPEL_ALT, LINEA)
        vacio.setPadding(dp(16), dp(22), dp(16), dp(22))
        vacio.gravity = Gravity.CENTER
        vacio.visibility = View.GONE
        col.addView(vacio, lp(18, 0))

        lateinit var renderFiltrosDiario: () -> Unit

        var listaAnimadaDiario = false
        fun renderListaDiario() {
            val filtro = buscar.text.toString().trim().lowercase()
            lista.removeAllViews()
            var visibles = 0
            for (i in 0 until posts.length()) {
                val post = posts.optJSONObject(i) ?: continue
                val categoria = post.optString("categoria")
                if (filtroCat != "todas" && categoria != filtroCat) continue
                val titulo = post.optString("titulo")
                val extracto = post.optString("extracto")
                if (filtro.isNotEmpty() &&
                    !titulo.lowercase().contains(filtro) &&
                    !categoria.lowercase().contains(filtro) &&
                    !extracto.lowercase().contains(filtro)) continue
                visibles++

                val fila = LinearLayout(this)
                fila.orientation = LinearLayout.HORIZONTAL
                fila.gravity = Gravity.CENTER_VERTICAL
                fila.background = fondoFila()
                fila.setPadding(dp(4), dp(10), dp(4), dp(10))
                fila.isClickable = true
                fila.isFocusable = true

                val img = ImageView(this)
                img.layoutParams = LinearLayout.LayoutParams(dp(64), dp(64)).apply { marginEnd = dp(12) }
                img.scaleType = ImageView.ScaleType.CENTER_CROP
                img.background = rect(8, PAPEL_ALT, LINEA)
                img.clipToOutline = true
                img.contentDescription = "Entrada: $titulo"
                fila.addView(img)
                cargarMiniatura(img, urlImagenDiario(miniaturaDiarioLista(post)), null)

                val textos = LinearLayout(this)
                textos.orientation = LinearLayout.VERTICAL
                textos.addView(texto(titulo, 18f, TINTA, outfit500, -0.01f))
                val nFotos = post.optJSONArray("fotos")?.length() ?: 0
                val sub = categoria + " · " + nFotos + if (nFotos == 1) " foto" else " fotos"
                textos.addView(etiqueta(sub), lp(4, 0))
                fila.addView(textos, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

                fila.addView(texto("→", 18f, ACENTO_TEXTO, dm400))

                fila.setOnClickListener { abrirEditorDiario(JSONObject(post.toString()), false) }
                lista.addView(fila, lp(0, 0))
                agregarDivisor(lista, 0, 0)
            }
            vacio.visibility = if (visibles == 0) View.VISIBLE else View.GONE
            if (!listaAnimadaDiario && visibles > 0) {
                listaAnimadaDiario = true
                animarEntradaLista(lista)
            }
        }

        renderFiltrosDiario = {
            filtros.removeAllViews()
            val todas = chipBoton("Todas · ${posts.length()}", filtroCat == "todas") {
                filtroCat = "todas"
                renderFiltrosDiario()
                renderListaDiario()
            }
            filtros.addView(todas, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6) })
            for ((c, n) in conteoCat) {
                val chip = chipBoton("$c · $n", filtroCat == c) {
                    filtroCat = c
                    renderFiltrosDiario()
                    renderListaDiario()
                }
                filtros.addView(chip, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6) })
            }
        }

        buscar.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { renderListaDiario() }
            override fun afterTextChanged(s: Editable?) {}
        })

        renderFiltrosDiario()
        renderListaDiario()
        agregarPie(col)
        if (col.parent is ScrollView) {
            mostrarConBarra(col.parent as ScrollView, crearBarraInferior("diario") { cargarDiario() })
        }
    }

    private fun publicarDiarioConFotos(
        esNueva: Boolean,
        slug: String,
        titulo: String,
        categoria: String,
        extracto: String,
        cuerpo: JSONArray,
        fotos: MutableList<FotoDiarioItem>,
        portada: Int,
        enInicio: Boolean,
        destacado: Boolean,
        snapshot: String?,
        alEstado: (String) -> Unit
    ): Triple<Boolean, String, String> {
        for (f in fotos) {
            if (f.tipo == "nueva" && f.key.isNullOrBlank()) {
                val uri = f.uri ?: return Triple(false, "Falta una de las fotos nuevas.", "")
                val subida = subirFoto(uri, f.nombre)
                if (!subida.first) return Triple(false, subida.second, "")
                f.key = subida.second
            }
        }
        val campos = JSONObject()
            .put("titulo", titulo)
            .put("categoria", categoria)
            .put("extracto", extracto)
            .put("cuerpo", cuerpo)
            .put("enInicio", enInicio)
            .put("destacado", destacado)
        val arr = JSONArray()
        for (f in fotos) {
            if (f.tipo == "existente") {
                val obj = JSONObject().put("tipo", "existente").put("id", f.id)
                if (f.captionCargado) obj.put("caption", f.caption.trim())
                arr.put(obj)
            } else {
                arr.put(JSONObject().put("tipo", "nueva").put("key", f.key ?: "").put("nombre", f.nombre).put("caption", f.caption.trim()))
            }
        }
        val payload = JSONObject()
            .put("modo", if (esNueva) "crear" else "editar")
            .put("slug", if (esNueva) JSONObject.NULL else slug)
            .put("campos", campos)
            .put("fotos", arr)
            .put("portada", portada)

        val inicio = crearJob(payload, "publicar-diario")
        if (!inicio.first) return Triple(false, inicio.second, "")
        alEstado("Procesando y publicando…")
        val espera = esperarTrabajo(inicio.second, alEstado)
        if (!espera.first) return Triple(false, espera.second, "")
        alEstado("Actualizando la web…")
        var slugEncontrado = slug
        val visto = esperarDatosWeb("$HTML_BASE/diario-datos.js") { raw ->
            val d = parsearDiario(raw)
            val posts = d.optJSONArray("posts") ?: JSONArray()
            if (esNueva) {
                var encontrada = false
                for (i in 0 until posts.length()) {
                    val post = posts.optJSONObject(i) ?: continue
                    if (post.optString("titulo") == titulo) {
                        slugEncontrado = post.optString("slug")
                        encontrada = true
                        break
                    }
                }
                encontrada
            } else {
                var actual: JSONObject? = null
                for (i in 0 until posts.length()) {
                    val post = posts.optJSONObject(i) ?: continue
                    if (post.optString("slug") == slug) { actual = post; break }
                }
                actual != null && actual.toString() != (snapshot ?: "")
            }
        }
        return Triple(true, if (visto) "" else "Publicado. La web puede tardar unos segundos en reflejarse.", slugEncontrado)
    }

    private fun abrirEditorDiario(original: JSONObject, esNueva: Boolean = false) {
        pantallaActual = "editor"
        val slug = if (esNueva) "" else original.optString("slug")
        val (scroll, col) = pantalla()
        val velo = VeloProgreso()
        agregarMarca(col)

        val filaTop = LinearLayout(this)
        filaTop.orientation = LinearLayout.HORIZONTAL
        filaTop.gravity = Gravity.CENTER_VERTICAL
        val volver = enlace("← Volver")
        volver.setOnClickListener { cargarDiario() }
        filaTop.addView(volver, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        val slugTv = texto(if (esNueva) "Nueva entrada" else "/diario/$slug.html", 10f, APAGADO, dm400, 0f, 1.2f)
        slugTv.setPadding(dp(10), 0, 0, 0)
        filaTop.addView(slugTv, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        col.addView(filaTop, lp(0, 8))

        agregarCabeceraSeccion(
            col,
            "Diario de Taller",
            if (esNueva) "Nueva entrada" else "Editar entrada",
            "La entrada se publica en la web al guardar."
        )

        val tEdit = editText("Título", if (esNueva) "" else original.optString("titulo"))
        agregarCampo(col, "Título", tEdit)

        val categoriaActual = if (esNueva) "" else original.optString("categoria")
        val categoriasDiario = mutableListOf<String>()
        val postsParaCats = diarioPosts
        if (postsParaCats != null) {
            for (i in 0 until postsParaCats.length()) {
                val c = postsParaCats.optJSONObject(i)?.optString("categoria")?.trim() ?: continue
                if (c.isNotEmpty() && categoriasDiario.none { it.equals(c, ignoreCase = true) }) categoriasDiario.add(c)
            }
        }
        if (categoriaActual.isNotBlank() && categoriasDiario.none { it.equals(categoriaActual, ignoreCase = true) }) categoriasDiario.add(categoriaActual)
        if (categoriasDiario.isEmpty()) {
            categoriasDiario.add("Pintar")
            categoriasDiario.add("El estudio")
        }
        var categoriaSeleccionada = categoriaActual.ifBlank { categoriasDiario.first() }
        val chipsCategoriaDiario = mutableListOf<Pair<Button, String>>()
        var botonMasCategoriaDiario: Button? = null

        col.addView(etiqueta("Categoría"), lp(4, 8))
        val filaCatsDiario = LinearLayout(this)
        filaCatsDiario.orientation = LinearLayout.HORIZONTAL
        val scrollCatsDiario = android.widget.HorizontalScrollView(this)
        scrollCatsDiario.isHorizontalScrollBarEnabled = false
        scrollCatsDiario.addView(filaCatsDiario)
        col.addView(scrollCatsDiario, lp(0, 10))

        lateinit var renderCategoriasDiario: () -> Unit
        renderCategoriasDiario = {
            filaCatsDiario.removeAllViews()
            chipsCategoriaDiario.clear()
            categoriasDiario.forEach { valor ->
                val chip = Button(this)
                chip.text = valor
                chip.isAllCaps = false
                chip.textSize = 11f
                chip.typeface = dm500
                chip.letterSpacing = 0.06f
                chip.includeFontPadding = false
                chip.stateListAnimator = null
                chip.minWidth = 0
                chip.minimumWidth = 0
                chip.minHeight = dp(44)
                chip.minimumHeight = dp(44)
                chip.setPadding(dp(14), dp(8), dp(14), dp(8))
                chip.setOnClickListener {
                    categoriaSeleccionada = valor
                    chipsCategoriaDiario.forEach { (otro, v) -> estiloChip(otro, v == valor) }
                }
                chipsCategoriaDiario.add(chip to valor)
                estiloChip(chip, valor == categoriaSeleccionada)
                filaCatsDiario.addView(chip, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = dp(6)
                })
            }
            val mas = Button(this)
            mas.text = "+"
            mas.contentDescription = "Agregar categoría"
            mas.isAllCaps = false
            mas.textSize = 18f
            mas.typeface = dm500
            mas.includeFontPadding = false
            mas.stateListAnimator = null
            mas.minWidth = 0
            mas.minimumWidth = 0
            mas.minHeight = dp(44)
            mas.minimumHeight = dp(44)
            mas.setPadding(dp(14), dp(6), dp(14), dp(8))
            estiloChip(mas, false)
            mas.setOnClickListener {
                val entrada = editText("Nombre de la categoría", "")
                dialogoAgregarCategoria("Nueva categoría", "Nombre de la categoría") { nombre ->
                    val existente = categoriasDiario.firstOrNull { it.equals(nombre, ignoreCase = true) }
                    if (existente != null) {
                        categoriaSeleccionada = existente
                    } else {
                        categoriasDiario.add(nombre)
                        categoriaSeleccionada = nombre
                    }
                    renderCategoriasDiario()
                }
            }
            botonMasCategoriaDiario = mas
            filaCatsDiario.addView(mas, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        }
        renderCategoriasDiario()

        var enInicio = if (esNueva) true else diarioHome.contains(slug)
        var destacado = if (esNueva) false else original.optBoolean("destacado")
        col.addView(etiqueta("Opciones"), lp(4, 16))
        val filaOpcionesDiario = LinearLayout(this)
        filaOpcionesDiario.orientation = LinearLayout.HORIZONTAL
        fun crearChipOpcionDiario(): Button {
            val b = Button(this)
            b.isAllCaps = false
            b.textSize = 11f
            b.typeface = dm500
            b.letterSpacing = 0.04f
            b.includeFontPadding = false
            b.stateListAnimator = null
            b.minWidth = 0
            b.minimumWidth = 0
            b.minHeight = dp(44)
            b.minimumHeight = dp(44)
            b.setPadding(dp(14), dp(8), dp(14), dp(8))
            return b
        }
        val btnInicio = crearChipOpcionDiario()
        val btnDestacado = crearChipOpcionDiario()
        fun pintarOpcionesDiario() {
            btnInicio.text = if (enInicio) "✓ En Inicio" else "En Inicio"
            btnInicio.contentDescription = if (enInicio) "Quitar del carrusel de Inicio" else "Mostrar en el carrusel de Inicio"
            estiloChip(btnInicio, enInicio)
            btnDestacado.text = if (destacado) "✓ Destacado" else "Destacar"
            btnDestacado.contentDescription = if (destacado) "Quitar destacado del Diario" else "Destacar en el Diario"
            estiloChip(btnDestacado, destacado)
        }
        btnInicio.setOnClickListener {
            enInicio = !enInicio
            pintarOpcionesDiario()
        }
        btnDestacado.setOnClickListener {
            destacado = !destacado
            pintarOpcionesDiario()
        }
        pintarOpcionesDiario()
        filaOpcionesDiario.addView(btnInicio, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6) })
        filaOpcionesDiario.addView(btnDestacado, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        col.addView(filaOpcionesDiario, lp(0, 8))
        col.addView(
            texto("“En Inicio” la muestra en el carrusel de la portada. “Destacar” la pone como entrada principal del Diario.", 11f, APAGADO, dm400, 0f, 1.35f),
            lp(0, 8)
        )

        val eEdit = editText("Extracto corto para la tarjeta", if (esNueva) "" else original.optString("extracto"))
        agregarCampo(col, "Extracto", eEdit)

        val cuerpoOriginal = if (esNueva) "" else {
            val arr = original.optJSONArray("cuerpo")
            if (arr != null) {
                val partes = mutableListOf<String>()
                for (i in 0 until arr.length()) partes.add(arr.optString(i))
                partes.joinToString("\n\n")
            } else ""
        }
        val bEdit = editText("Texto de la entrada. Separa párrafos con una línea en blanco.", cuerpoOriginal, InputType.TYPE_CLASS_TEXT, true)
        bEdit.minLines = 5
        agregarCampo(col, "Texto", bEdit)

        val fotos = mutableListOf<FotoDiarioItem>()
        if (!esNueva) {
            val arr = original.optJSONArray("fotos")
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val idFoto = arr.optInt(i)
                    val cap = diarioCaptions[idFoto]
                    fotos.add(FotoDiarioItem("existente", id = idFoto, caption = cap ?: "", captionCargado = cap != null))
                }
            }
        }
        val portadaOrig = if (esNueva) 0 else original.optInt("portada")
        var portada = fotos.indexOfFirst { it.tipo == "existente" && it.id == portadaOrig }.coerceAtLeast(0)

        col.addView(etiqueta("Fotos"), lp(4, 8))
        col.addView(
            texto("Toca una foto para usarla como portada. Usa ↑ ↓ para ordenar y ✕ para quitar.", 12f, APAGADO, dm400, 0f, 1.4f),
            lp(0, 8)
        )

        val fotosContenedor = LinearLayout(this)
        fotosContenedor.orientation = LinearLayout.VERTICAL
        col.addView(fotosContenedor, lp(0, 4))

        val filaBotonesFotos = LinearLayout(this)
        filaBotonesFotos.orientation = LinearLayout.HORIZONTAL
        val agregarFotos = boton("Añadir fotos", false, true)
        val btnCamara = boton("Tomar foto", false, true)
        filaBotonesFotos.addView(agregarFotos, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(5) })
        filaBotonesFotos.addView(btnCamara, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(5) })
        col.addView(filaBotonesFotos, lp(0, 18))

        fun renderFotos() {
            fotosContenedor.removeAllViews()
            if (fotos.isEmpty()) {
                fotosContenedor.addView(
                    texto("Aún no hay fotos. Pulsa “Añadir fotos” o “Tomar foto”.", 13f, APAGADO, dm400, 0f, 1.4f),
                    lp(10, 8)
                )
                return
            }
            fotos.forEachIndexed { idx, foto ->
                val fila = LinearLayout(this)
                fila.orientation = LinearLayout.HORIZONTAL
                fila.gravity = Gravity.CENTER_VERTICAL
                fila.setPadding(dp(4), dp(8), dp(4), dp(8))

                val img = ImageView(this)
                img.layoutParams = LinearLayout.LayoutParams(dp(64), dp(64))
                img.scaleType = ImageView.ScaleType.CENTER_CROP
                img.background = rect(8, PAPEL_ALT, LINEA)
                img.clipToOutline = true
                img.contentDescription = "Foto ${idx + 1}"
                val marcarPortada = View.OnClickListener {
                    portada = idx
                    vibracionSuave()
                    renderFotos()
                }
                img.setOnClickListener(marcarPortada)
                fila.addView(img)
                if (foto.tipo == "existente") {
                    val num = foto.id.toString().padStart(2, '0')
                    cargarMiniatura(img, urlImagenDiario("taller-$num-400.webp"), null)
                } else {
                    cargarMiniatura(img, null, foto.uri)
                }

                val info = LinearLayout(this)
                info.orientation = LinearLayout.VERTICAL
                info.setPadding(dp(10), 0, dp(4), 0)
                info.addView(texto(if (idx == portada) "Portada" else "Foto ${idx + 1}", 14f, if (idx == portada) ACENTO_TEXTO else TINTA, dm500))
                info.addView(etiqueta(if (foto.tipo == "nueva") "Nueva" else "Actual"), lp(3, 0))
                val accionesFoto = LinearLayout(this)
                accionesFoto.orientation = LinearLayout.HORIZONTAL
                accionesFoto.setPadding(0, dp(4), 0, 0)
                val ver = texto("Ver foto", 11f, ACENTO_TEXTO, dm500)
                ver.setPadding(0, 0, dp(12), 0)
                ver.isClickable = true
                ver.isFocusable = true
                ver.setOnClickListener {
                    val itemsVisor = fotos.mapIndexed { i, f ->
                        val url = if (f.tipo == "existente") urlImagenDiario("taller-" + f.id.toString().padStart(2, '0') + "-800.webp") else null
                        VisorFoto("Foto ${i + 1}", url, if (f.tipo == "nueva") f.uri else null)
                    }
                    mostrarVisorFotos(itemsVisor, idx)
                }
                accionesFoto.addView(ver)
                if (foto.tipo == "nueva") {
                    val editar = texto("Editar foto", 11f, ACENTO_TEXTO, dm500)
                    editar.isClickable = true
                    editar.isFocusable = true
                    editar.setOnClickListener {
                        val actual = foto.uri ?: return@setOnClickListener
                        editarFoto(actual) { nuevaUri ->
                            foto.uri = nuevaUri
                            foto.key = null
                            vibracionSuave()
                            renderFotos()
                        }
                    }
                    accionesFoto.addView(editar)
                }
                info.addView(accionesFoto)
                info.isClickable = true
                info.setOnClickListener(marcarPortada)
                fila.addView(info, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

                val subir = botonMini("↑", "Subir foto")
                subir.isEnabled = idx > 0
                subir.alpha = if (idx > 0) 1f else 0.3f
                subir.layoutParams = LinearLayout.LayoutParams(dp(36), dp(40)).apply { marginEnd = dp(3) }
                subir.setOnClickListener {
                    if (idx > 0) {
                        val tmp = fotos[idx - 1]
                        fotos[idx - 1] = fotos[idx]
                        fotos[idx] = tmp
                        if (portada == idx) portada = idx - 1 else if (portada == idx - 1) portada = idx
                        vibracionSuave()
                        renderFotos()
                    }
                }
                fila.addView(subir)

                val bajar = botonMini("↓", "Bajar foto")
                bajar.isEnabled = idx < fotos.size - 1
                bajar.alpha = if (idx < fotos.size - 1) 1f else 0.3f
                bajar.layoutParams = LinearLayout.LayoutParams(dp(36), dp(40)).apply { marginEnd = dp(3) }
                bajar.setOnClickListener {
                    if (idx < fotos.size - 1) {
                        val tmp = fotos[idx + 1]
                        fotos[idx + 1] = fotos[idx]
                        fotos[idx] = tmp
                        if (portada == idx) portada = idx + 1 else if (portada == idx + 1) portada = idx
                        vibracionSuave()
                        renderFotos()
                    }
                }
                fila.addView(bajar)

                val quitar = botonMini("✕", "Quitar foto")
                quitar.layoutParams = LinearLayout.LayoutParams(dp(36), dp(40))
                quitar.setOnClickListener {
                    fotos.removeAt(idx)
                    if (portada > idx) portada -= 1
                    if (portada >= fotos.size) portada = (fotos.size - 1).coerceAtLeast(0)
                    renderFotos()
                }
                fila.addView(quitar)

                val bloque = LinearLayout(this)
                bloque.orientation = LinearLayout.VERTICAL
                bloque.addView(fila)
                val pieEdit = editText("Pie de foto (si lo dejas vacío se usa el título)", foto.caption)
                pieEdit.addTextChangedListener(object : TextWatcher {
                    override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                    override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
                    override fun afterTextChanged(s: Editable?) {
                        foto.caption = s?.toString()?.trim() ?: ""
                        if (foto.tipo == "nueva" || foto.caption.isNotEmpty()) foto.captionCargado = true
                    }
                })
                bloque.addView(pieEdit, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginStart = dp(74)
                    topMargin = dp(2)
                    bottomMargin = dp(6)
                })
                fotosContenedor.addView(bloque)
                val linea = View(this)
                linea.setBackgroundColor(LINEA)
                fotosContenedor.addView(linea, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)))
            }
        }

        agregarFotos.setOnClickListener {
            elegirFotos { uris ->
                if (uris.isNotEmpty()) {
                    uris.forEach { uri -> fotos.add(FotoDiarioItem("nueva", uri = uri, nombre = nombreDesdeUri(uri), caption = "", captionCargado = true)) }
                    renderFotos()
                }
            }
        }
        btnCamara.setOnClickListener {
            abrirCamara { uri ->
                fotos.add(FotoDiarioItem("nueva", uri = uri, nombre = nombreDesdeUri(uri), caption = "", captionCargado = true))
                renderFotos()
            }
        }
        renderFotos()

        agregarDivisor(col, 4, 16)

        val estado = texto("", 13f, APAGADO, dm500, 0f, 1.35f)
        col.addView(estado, lp(0, 12))

        val guardar = boton("Guardar y publicar")
        col.addView(guardar, lp(0, 0))

        guardar.setOnClickListener {
            val titulo = tEdit.text.toString().trim()
            val categoria = categoriaSeleccionada
            val extracto = eEdit.text.toString().trim()
            if (titulo.isEmpty() || categoria.isEmpty() || extracto.isEmpty()) {
                estado.setTextColor(ERROR)
                estado.text = "El título, la categoría y el extracto son obligatorios."
                return@setOnClickListener
            }
            if (fotos.isEmpty()) {
                estado.setTextColor(ERROR)
                estado.text = "La entrada necesita al menos una foto."
                return@setOnClickListener
            }
            val cuerpo = JSONArray()
            bEdit.text.toString().split(Regex("\\n\\s*\\n")).map { it.trim() }.filter { it.isNotEmpty() }.forEach { cuerpo.put(it) }

            fun guardarSinConexionDiario() {
                guardar.isEnabled = false
                estado.setTextColor(APAGADO)
                estado.text = "Guardando borrador sin conexión…"
                velo.mostrar(
                    "Guardando borrador",
                    listOf("Guardando fotos", "Guardando en la cola", "Listo"),
                    "Guardando fotos…"
                )
                encolarDiarioOffline(esNueva, slug, titulo, categoria, extracto, cuerpo, fotos, portada, enInicio, destacado) { ok, msg ->
                    velo.ocultar()
                    if (ok) {
                        estado.setTextColor(ACENTO_TEXTO)
                        estado.text = "Guardada sin conexión."
                        guardar.text = "En cola"
                        guardar.isEnabled = true
                        solicitarPermisoNotificaciones()
                        vibracionSuave()
                        dialogoAviso(
                            eyebrow = "SIN CONEXIÓN",
                            titulo = "Entrada guardada para después",
                            mensaje = "Se publicará automáticamente cuando vuelva la conexión. También puedes revisarla en Pendientes.",
                            textoPrincipal = "Volver al listado",
                            alCerrar = { cargarDiario() }
                        )
                    } else {
                        estado.setTextColor(ERROR)
                        estado.text = msg
                        guardar.isEnabled = true
                        dialogoAviso(
                            eyebrow = "ERROR",
                            titulo = "No se pudo guardar el borrador",
                            mensaje = msg.ifBlank { "Ocurrió un problema al guardar las fotos." },
                            textoPrincipal = "Entendido"
                        )
                    }
                }
            }

            if (!hayConexion()) {
                guardarSinConexionDiario()
                return@setOnClickListener
            }

            var publicarAhora: () -> Unit = {}
            publicarAhora = {
guardar.isEnabled = false
            estado.setTextColor(APAGADO)
            estado.text = "Subiendo fotos y publicando…"
            tEdit.isEnabled = false
            chipsCategoriaDiario.forEach { it.first.isEnabled = false }
            botonMasCategoriaDiario?.isEnabled = false
            btnInicio.isEnabled = false
            btnDestacado.isEnabled = false
            eEdit.isEnabled = false
            bEdit.isEnabled = false
            agregarFotos.isEnabled = false
            btnCamara.isEnabled = false
            fotosContenedor.alpha = 0.55f

            val snapshotOriginal = if (esNueva) null else original.toString()
            val alEstado: (String) -> Unit = { msg -> runOnUiThread { estado.text = msg; velo.actualizar(msg) } }
            velo.mostrar(
                "Publicando entrada",
                listOf("Preparando fotos y datos", "Procesando y publicando", "Actualizando la web", "Publicado"),
                "Preparando fotos y datos…"
            )
            executor.execute {
                val res = publicarDiarioConFotos(
                    esNueva, slug, titulo, categoria, extracto, cuerpo, fotos, portada,
                    enInicio, destacado, snapshotOriginal, alEstado
                )
                runOnUiThread {
                    if (res.first) {
                        estado.setTextColor(ACENTO_TEXTO)
                        estado.text = if (res.second.isBlank()) "Publicado." else res.second
                        guardar.text = "Publicado"
                        vibracionSuave()
                        avisoCorto(if (esNueva) "Entrada publicada" else "Cambios publicados")
                        velo.completado("Publicado")
                        velo.ocultar()
                        val slugFinal = res.third
                        dialogoAviso(
                            eyebrow = "PUBLICADO",
                            titulo = "Publicado",
                            mensaje = if (res.second.isBlank()) (if (esNueva) "La entrada ya está en la web." else "Los cambios ya están en la web.") else res.second,
                            textoPrincipal = "Volver al listado",
                            textoExtra = if (slugFinal.isNotBlank()) "Ver en la web" else null,
                            alExtra = { if (slugFinal.isNotBlank()) abrirUrl("$HTML_BASE/diario/$slugFinal.html") },
                            alCerrar = { cargarDiario() }
                        )
                    } else {
                        velo.ocultar()
                        estado.setTextColor(ERROR)
                        estado.text = res.second
                        guardar.isEnabled = true
                        tEdit.isEnabled = true
                        chipsCategoriaDiario.forEach { it.first.isEnabled = true }
                        botonMasCategoriaDiario?.isEnabled = true
                        btnInicio.isEnabled = true
                        btnDestacado.isEnabled = true
                        eEdit.isEnabled = true
                        bEdit.isEnabled = true
                        agregarFotos.isEnabled = true
                        btnCamara.isEnabled = true
                        fotosContenedor.alpha = 1f
                        if (esErrorRed(res.second)) {
                            guardarSinConexionDiario()
                        } else {
                            dialogoAviso(
                                eyebrow = "ERROR",
                                titulo = "No se pudo publicar",
                                mensaje = res.second,
                                textoPrincipal = "Reintentar",
                                textoExtra = "Volver a editar",
                                alPrincipal = { publicarAhora() }
                            )
                        }
                    }
                }
            }
}
            publicarAhora()
        }
        if (!esNueva) {
            val eliminar = boton("Eliminar entrada", false)
            eliminar.setTextColor(ERROR)
            eliminar.background = EstadoPresionado(8, PAPEL, PAPEL_ALT, ERROR).crear()
            col.addView(eliminar, lp(12, 0))
            eliminar.setOnClickListener {
                fun ejecutarEliminarEntrada() {
                        eliminar.isEnabled = false
                        guardar.isEnabled = false
                        estado.setTextColor(APAGADO)
                        estado.text = "Eliminando y publicando…"
                        tEdit.isEnabled = false
                        chipsCategoriaDiario.forEach { it.first.isEnabled = false }
            botonMasCategoriaDiario?.isEnabled = false
            btnInicio.isEnabled = false
            btnDestacado.isEnabled = false
                        eEdit.isEnabled = false
                        bEdit.isEnabled = false
                        agregarFotos.isEnabled = false
                        btnCamara.isEnabled = false
                        fotosContenedor.alpha = 0.55f
                        val alEstado: (String) -> Unit = { msg -> runOnUiThread { estado.text = msg; velo.actualizar(msg) } }
                        velo.mostrar(
                            "Eliminando entrada",
                            listOf("Eliminando entrada", "Procesando", "Actualizando la web", "Listo"),
                            "Eliminando…"
                        )
                        executor.execute {
                            val res = eliminarEntradaDiario(slug, alEstado)
                            runOnUiThread {
                                if (res.first) {
                                    estado.setTextColor(ACENTO_TEXTO)
                                    estado.text = "Entrada eliminada."
                                    eliminar.text = "Eliminada"
                                    vibracionSuave()
                                    avisoCorto("Entrada eliminada")
                                    velo.completado("Entrada eliminada")
                                    velo.ocultar()
                                    dialogoAviso(
                                        eyebrow = "ELIMINADO",
                                        titulo = "Entrada eliminada",
                                        mensaje = "La entrada ya no aparece en la web.",
                                        textoPrincipal = "Volver al listado",
                                        alCerrar = { cargarDiario() }
                                    )
                                } else {
                                    velo.ocultar()
                                    estado.setTextColor(ERROR)
                                    estado.text = res.second
                                    eliminar.isEnabled = true
                                    guardar.isEnabled = true
                                    tEdit.isEnabled = true
                                    chipsCategoriaDiario.forEach { it.first.isEnabled = true }
                        botonMasCategoriaDiario?.isEnabled = true
                        btnInicio.isEnabled = true
                        btnDestacado.isEnabled = true
                                    eEdit.isEnabled = true
                                    bEdit.isEnabled = true
                                    agregarFotos.isEnabled = true
                                    btnCamara.isEnabled = true
                                    fotosContenedor.alpha = 1f
                                }
                            }
                        }
                }
                dialogoConfirmarEliminar(
                    "Eliminar entrada",
                    "¿Eliminar «" + original.optString("titulo") + "»? Se borrarán su página y sus fotos. La eliminación se publica en la web."
                ) {
                    confirmarConDeshacer("Eliminar entrada") { ejecutarEliminarEntrada() }
                }
            }
        }

        agregarPie(col)
        setContentView(velo.envolver(scroll))
    }

    private fun eliminarEntradaDiario(slug: String, alEstado: (String) -> Unit): Pair<Boolean, String> {
        val payload = JSONObject().put("modo", "eliminar").put("slug", slug)
        val inicio = crearJob(payload, "publicar-diario")
        if (!inicio.first) return Pair(false, inicio.second)
        alEstado("Procesando y publicando…")
        val espera = esperarTrabajo(inicio.second, alEstado)
        if (!espera.first) return Pair(false, espera.second)
        alEstado("Actualizando la web…")
        esperarDatosWeb("$HTML_BASE/diario-datos.js") { raw ->
            val d = parsearDiario(raw)
            val posts = d.optJSONArray("posts") ?: JSONArray()
            var existe = false
            for (i in 0 until posts.length()) if (posts.optJSONObject(i)?.optString("slug") == slug) { existe = true; break }
            !existe
        }
        return Pair(true, "")
    }

    private inner class VeloProgreso {
        private val raiz = FrameLayout(this@MainActivity)
        private val tarjeta = LinearLayout(this@MainActivity)
        private val tituloTv = TextView(this@MainActivity)
        private val estadoTv = TextView(this@MainActivity)
        private val spinner = ProgressBar(this@MainActivity, null, android.R.attr.progressBarStyle)
        private val barra = ProgressBar(this@MainActivity, null, android.R.attr.progressBarStyleHorizontal)
        private val filaPasos = LinearLayout(this@MainActivity)
        private val pasosVista = mutableListOf<Pair<TextView, TextView>>()
        private val acentoClaro = Color.parseColor("#7FB2FF")
        private val blanco = Color.parseColor("#FFFFFF")
        private val grisClaro = Color.parseColor("#D7DADF")
        private val grisMedio = Color.parseColor("#A7ABB4")
        private val grisOscuro = Color.parseColor("#6B6E76")

        init {
            raiz.visibility = View.GONE
            raiz.setBackgroundColor(Color.argb(238, 0, 0, 0))
            raiz.isClickable = true
            raiz.isFocusable = true
            raiz.isFocusableInTouchMode = true
            raiz.setOnTouchListener { _, _ -> true }

            tarjeta.orientation = LinearLayout.VERTICAL
            tarjeta.background = rect(20, Color.parseColor("#151515"), Color.parseColor("#3AFFFFFF"))
            tarjeta.setPadding(dp(22), dp(22), dp(22), dp(20))
            tarjeta.elevation = dp(12).toFloat()
            val ancho = minOf(dp(410), resources.displayMetrics.widthPixels - dp(48))
            raiz.addView(tarjeta, FrameLayout.LayoutParams(ancho, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER))

            val filaTitulo = LinearLayout(this@MainActivity)
            filaTitulo.orientation = LinearLayout.HORIZONTAL
            filaTitulo.gravity = Gravity.CENTER_VERTICAL

            spinner.layoutParams = LinearLayout.LayoutParams(dp(26), dp(26))
            spinner.indeterminateTintList = ColorStateList.valueOf(acentoClaro)
            filaTitulo.addView(spinner)

            tituloTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 21f)
            tituloTv.typeface = outfit600
            tituloTv.setTextColor(blanco)
            tituloTv.letterSpacing = 0.01f
            tituloTv.includeFontPadding = false
            filaTitulo.addView(tituloTv, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginStart = dp(12)
            })
            tarjeta.addView(filaTitulo, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

            estadoTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            estadoTv.typeface = dm400
            estadoTv.setTextColor(grisMedio)
            estadoTv.includeFontPadding = false
            tarjeta.addView(estadoTv, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(9)
            })

            barra.isIndeterminate = false
            barra.max = 100
            barra.progress = 12
            barra.progressTintList = ColorStateList.valueOf(acentoClaro)
            barra.progressBackgroundTintList = ColorStateList.valueOf(Color.parseColor("#2EFFFFFF"))
            barra.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(5)).apply {
                topMargin = dp(16)
            }
            tarjeta.addView(barra)

            filaPasos.orientation = LinearLayout.VERTICAL
            tarjeta.addView(filaPasos, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(18)
            })

            val nota = TextView(this@MainActivity)
            nota.text = "No cierres la app mientras se publica."
            nota.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            nota.typeface = dm400
            nota.setTextColor(grisOscuro)
            nota.includeFontPadding = false
            tarjeta.addView(nota, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(12)
            })
        }

        fun envolver(contenido: View): View {
            val root = FrameLayout(this@MainActivity)
            root.addView(contenido, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            root.addView(raiz, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            return root
        }

        fun mostrar(titulo: String, pasos: List<String>, estadoInicial: String) {
            tituloTv.text = titulo
            estadoTv.text = estadoInicial
            filaPasos.removeAllViews()
            pasosVista.clear()
            pasos.forEachIndexed { index, etiqueta ->
                val fila = LinearLayout(this@MainActivity)
                fila.orientation = LinearLayout.HORIZONTAL
                fila.gravity = Gravity.CENTER_VERTICAL

                val icono = TextView(this@MainActivity)
                icono.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                icono.typeface = dm700
                icono.includeFontPadding = false
                fila.addView(icono, LinearLayout.LayoutParams(dp(24), ViewGroup.LayoutParams.WRAP_CONTENT))

                val tv = TextView(this@MainActivity)
                tv.text = etiqueta
                tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                tv.typeface = dm500
                tv.includeFontPadding = false
                fila.addView(tv, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

                filaPasos.addView(fila, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    bottomMargin = if (index == pasos.lastIndex) 0 else dp(11)
                })
                pasosVista.add(icono to tv)
            }
            aplicarEstado(0)
            raiz.bringToFront()
            raiz.visibility = View.VISIBLE
            raiz.alpha = 0f
            raiz.animate().alpha(1f).setDuration(180).start()
            raiz.announceForAccessibility(titulo)
        }

        fun actualizar(mensaje: String) {
            estadoTv.text = mensaje
            val indice = when {
                mensaje.contains("Actualizando", ignoreCase = true) -> 2
                mensaje.contains("Procesando", ignoreCase = true) -> 1
                mensaje.contains("Publicado", ignoreCase = true) || mensaje.contains("Listo", ignoreCase = true) -> pasosVista.size
                else -> 0
            }
            aplicarEstado(indice)
        }

        fun completado(mensaje: String) {
            estadoTv.text = mensaje
            aplicarEstado(pasosVista.size)
        }

        fun ocultar() {
            raiz.animate().cancel()
            raiz.visibility = View.GONE
        }

        private fun aplicarEstado(indice: Int) {
            pasosVista.forEachIndexed { i, (icono, etiqueta) ->
                when {
                    i < indice -> {
                        icono.text = "✓"
                        icono.setTextColor(Color.parseColor("#7DD3A8"))
                        etiqueta.setTextColor(grisClaro)
                    }
                    i == indice -> {
                        icono.text = "●"
                        icono.setTextColor(acentoClaro)
                        etiqueta.setTextColor(blanco)
                    }
                    else -> {
                        icono.text = "○"
                        icono.setTextColor(grisOscuro)
                        etiqueta.setTextColor(grisOscuro)
                    }
                }
            }
            barra.progress = when {
                indice <= 0 -> 12
                indice == 1 -> 45
                indice == 2 -> 75
                else -> 100
            }
        }
    }
}

class FotoCropView(context: Context) : View(context) {
    private var bitmap: Bitmap? = null
    private val imgRect = RectF()
    private val cropRect = RectF()
    private val inicioCrop = RectF()
    private var modo = 0
    private var downX = 0f
    private var downY = 0f
    private var listo = false
    private val densidad = resources.displayMetrics.density
    private fun d(v: Int): Float = v * densidad

    private val pinturaFondo = Paint().apply { color = Color.BLACK }
    private val pinturaBitmap = Paint(Paint.FILTER_BITMAP_FLAG)
    private val pinturaMascara = Paint().apply { color = Color.argb(150, 0, 0, 0) }
    private val pinturaBorde = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        style = Paint.Style.STROKE
        strokeWidth = d(2)
    }
    private val pinturaCuadricula = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.argb(90, 255, 255, 255)
        style = Paint.Style.STROKE
        strokeWidth = d(1)
    }
    private val pinturaHandle = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        style = Paint.Style.FILL
    }

    init {
        setBackgroundColor(Color.BLACK)
        contentDescription = "Editor de recorte de foto"
        isClickable = true
    }

    fun setBitmap(bmp: Bitmap) {
        bitmap = bmp
        listo = false
        invalidate()
    }

    fun rotar(grados: Int) {
        val actual = bitmap ?: return
        bitmap = Bitmap.createBitmap(
            actual, 0, 0, actual.width, actual.height,
            Matrix().apply { postRotate(grados.toFloat()) }, true
        )
        listo = false
        invalidate()
    }

    fun reiniciarRecorte() {
        if (listo) {
            cropRect.set(imgRect)
            invalidate()
        }
    }

    fun recortar(): Bitmap? {
        val bmp = bitmap ?: return null
        if (!listo || imgRect.width() <= 0f || cropRect.width() <= 0f) return bmp
        val escalaX = bmp.width / imgRect.width()
        val escalaY = bmp.height / imgRect.height()
        val left = ((cropRect.left - imgRect.left) * escalaX).toInt().coerceIn(0, bmp.width - 1)
        val top = ((cropRect.top - imgRect.top) * escalaY).toInt().coerceIn(0, bmp.height - 1)
        val right = ((cropRect.right - imgRect.left) * escalaX).toInt().coerceIn(left + 1, bmp.width)
        val bottom = ((cropRect.bottom - imgRect.top) * escalaY).toInt().coerceIn(top + 1, bmp.height)
        return try {
            Bitmap.createBitmap(bmp, left, top, right - left, bottom - top)
        } catch (_: Exception) {
            bmp
        }
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        listo = false
    }

    override fun onDraw(canvas: Canvas) {
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), pinturaFondo)
        val bmp = bitmap ?: return
        if (!listo || imgRect.width() <= 0f) {
            val margen = d(16)
            val anchoDisponible = width - margen * 2
            val altoDisponible = height - margen * 2
            if (anchoDisponible <= 0f || altoDisponible <= 0f) return
            val escala = minOf(anchoDisponible / bmp.width, altoDisponible / bmp.height)
            val w = bmp.width * escala
            val h = bmp.height * escala
            val left = (width - w) / 2f
            val top = (height - h) / 2f
            imgRect.set(left, top, left + w, top + h)
            cropRect.set(imgRect)
            listo = true
        }

        canvas.drawBitmap(bmp, null, imgRect, pinturaBitmap)

        canvas.drawRect(imgRect.left, imgRect.top, imgRect.right, cropRect.top, pinturaMascara)
        canvas.drawRect(imgRect.left, cropRect.bottom, imgRect.right, imgRect.bottom, pinturaMascara)
        canvas.drawRect(imgRect.left, cropRect.top, cropRect.left, cropRect.bottom, pinturaMascara)
        canvas.drawRect(cropRect.right, cropRect.top, imgRect.right, cropRect.bottom, pinturaMascara)

        val w3 = cropRect.width() / 3f
        val h3 = cropRect.height() / 3f
        for (i in 1..2) {
            canvas.drawLine(cropRect.left + w3 * i, cropRect.top, cropRect.left + w3 * i, cropRect.bottom, pinturaCuadricula)
            canvas.drawLine(cropRect.left, cropRect.top + h3 * i, cropRect.right, cropRect.top + h3 * i, pinturaCuadricula)
        }

        canvas.drawRect(cropRect, pinturaBorde)
        val radio = d(7)
        canvas.drawCircle(cropRect.left, cropRect.top, radio, pinturaHandle)
        canvas.drawCircle(cropRect.right, cropRect.top, radio, pinturaHandle)
        canvas.drawCircle(cropRect.left, cropRect.bottom, radio, pinturaHandle)
        canvas.drawCircle(cropRect.right, cropRect.bottom, radio, pinturaHandle)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (!listo) return false
        val x = event.x
        val y = event.y
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                downX = x
                downY = y
                inicioCrop.set(cropRect)
                val tol = d(34)
                modo = when {
                    Math.hypot((x - cropRect.left).toDouble(), (y - cropRect.top).toDouble()) <= tol -> 1
                    Math.hypot((x - cropRect.right).toDouble(), (y - cropRect.top).toDouble()) <= tol -> 2
                    Math.hypot((x - cropRect.left).toDouble(), (y - cropRect.bottom).toDouble()) <= tol -> 3
                    Math.hypot((x - cropRect.right).toDouble(), (y - cropRect.bottom).toDouble()) <= tol -> 4
                    cropRect.contains(x, y) -> 5
                    else -> 0
                }
            }
            MotionEvent.ACTION_MOVE -> {
                if (modo == 0) return false
                val dx = x - downX
                val dy = y - downY
                val minimo = d(48).coerceAtMost(minOf(imgRect.width(), imgRect.height()))
                when (modo) {
                    1 -> {
                        cropRect.left = (inicioCrop.left + dx).coerceIn(imgRect.left, inicioCrop.right - minimo)
                        cropRect.top = (inicioCrop.top + dy).coerceIn(imgRect.top, inicioCrop.bottom - minimo)
                    }
                    2 -> {
                        cropRect.right = (inicioCrop.right + dx).coerceIn(inicioCrop.left + minimo, imgRect.right)
                        cropRect.top = (inicioCrop.top + dy).coerceIn(imgRect.top, inicioCrop.bottom - minimo)
                    }
                    3 -> {
                        cropRect.left = (inicioCrop.left + dx).coerceIn(imgRect.left, inicioCrop.right - minimo)
                        cropRect.bottom = (inicioCrop.bottom + dy).coerceIn(inicioCrop.top + minimo, imgRect.bottom)
                    }
                    4 -> {
                        cropRect.right = (inicioCrop.right + dx).coerceIn(inicioCrop.left + minimo, imgRect.right)
                        cropRect.bottom = (inicioCrop.bottom + dy).coerceIn(inicioCrop.top + minimo, imgRect.bottom)
                    }
                    5 -> {
                        val ancho = inicioCrop.width()
                        val alto = inicioCrop.height()
                        val left = (inicioCrop.left + dx).coerceIn(imgRect.left, imgRect.right - ancho)
                        val top = (inicioCrop.top + dy).coerceIn(imgRect.top, imgRect.bottom - alto)
                        cropRect.set(left, top, left + ancho, top + alto)
                    }
                }
                invalidate()
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> modo = 0
            else -> return super.onTouchEvent(event)
        }
        return true
    }
}

// ---------------------------------------------------------------------
// Cliente GitHub
// ---------------------------------------------------------------------
data class Respuesta(val code: Int, val body: String, val error: String? = null)

data class VisorFoto(
    val titulo: String,
    val url: String?,
    val uri: Uri?
)

data class FotoItem(
    val tipo: String,
    val indice: Int = 0,
    var key: String? = null,
    var uri: Uri? = null,
    val nombre: String = ""
)

data class FotoDiarioItem(
    val tipo: String,
    val id: Int = 0,
    var key: String? = null,
    var uri: Uri? = null,
    val nombre: String = "",
    var caption: String = "",
    var captionCargado: Boolean = false
)

object GitHubApi {
    fun mensaje(body: String): String {
        if (body.isBlank()) return ""
        return try {
            val j = JSONObject(body)
            val error = j.optString("error")
            if (error.isNotBlank()) error else j.optString("message")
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
