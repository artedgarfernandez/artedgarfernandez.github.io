# Panel de tráfico GA4 · Edgar Fernández

Panel privado y personalizado para ver el tráfico del portafolio. Los datos
salen de **Google Analytics 4** (propiedad **531795568**) a través de la API de
datos, y se muestran en un panel con la tipografía y los colores del sitio.

El panel **no vive en GitHub Pages** (sería público). Vive en un **Cloudflare
Worker** con una pantalla de acceso propia (cookie de sesión) y se puede
**instalar como app (PWA)** en el teléfono.

---

## Qué verás

- Resumen con 10 métricas y comparación con el periodo anterior.
- Tiempo real, gráfico de evolución, horas y días de la semana.
- Audiencia: países, ciudades, regiones, idiomas, edad/género.
- Tecnología: dispositivos, modelos, sistemas, navegadores, resolución.
- Adquisición: canales, fuentes, campañas.
- Contenido: páginas, páginas de entrada, obras más abiertas.
- Actividad: eventos, enlaces salientes, descargas y búsquedas.
- Rangos: Hoy, Ayer, 3, 7, 28, 90 días y Todo.

---

## Paso 1 · Cuenta de servicio de Google

Esto es la credencial con la que el Worker consulta GA4.

1. Entra en <https://console.cloud.google.com/> y crea un proyecto
   (por ejemplo `panel-ga4-edgar`).
2. **APIs y servicios → Biblioteca** → busca **Google Analytics Data API** →
   **Habilitar**.
3. **IAM y administración → Cuentas de servicio → Crear cuenta de servicio**.
   - Nombre: `panel-ga4`
   - No hace falta darle roles.
4. Abre la cuenta de servicio → **Claves → Agregar clave → Crear clave nueva →
   JSON**. Descarga el archivo.
5. Del JSON apunta dos datos:
   - `client_email` (algo como `panel-ga4@...iam.gserviceaccount.com`)
   - `private_key` (empieza por `-----BEGIN PRIVATE KEY-----`)

## Paso 2 · Dar acceso en GA4

1. En GA4: **Administrar → Acceso a la propiedad**.
2. **Añadir usuarios** → pega el `client_email` de la cuenta de servicio.
3. Rol: **Lector**. Guarda.

> Sin este paso la API responderá con error de permisos.

## Paso 3 · Crear el Worker en Cloudflare

1. Entra en <https://dash.cloudflare.com/> (cuenta gratuita, sin tarjeta).
2. **Workers & Pages → Create → Worker**.
3. Ponle nombre, por ejemplo `panel-trafico`, y crea.
4. **Edit code** → borra todo y pega el contenido de `worker.js`.
5. **Deploy**.

## Paso 4 · Variables y secretos

En el Worker: **Settings → Variables and Secrets**. Crea estas entradas:

| Nombre | Tipo | Valor |
|---|---|---|
| `GA4_PROPERTY_ID` | Texto | `531795568` |
| `GA4_CLIENT_EMAIL` | Secreto | el `client_email` del JSON |
| `GA4_PRIVATE_KEY` | Secreto | el `private_key` completo, con BEGIN/END |
| `DASH_USER` | Secreto | el usuario que tú elijas |
| `DASH_PASS` | Secreto | la contraseña que tú elijas |
| `SESSION_SECRET` | Secreto (opcional) | cadena aleatoria para firmar la cookie; si no, se usa `DASH_PASS` |
| `NTFY_TOPIC` | Secreto | tema privado de ntfy para los avisos |
| `APP_TOKEN` | Secreto | token que usa la APK para consultar `/api/watch` |

Guarda y vuelve a **Deploy**.

## Paso 5 · Abrir el panel

La URL será algo como:

```
https://panel-trafico.TU-SUBDOMINIO.workers.dev
```

Verás la pantalla de acceso: entra con `DASH_USER` / `DASH_PASS`.
La sesión dura 30 días y abajo tienes «Cerrar sesión».

---

## Instalar como app (PWA)

1. Abre la URL del Worker en **Chrome (Android)**.
2. Menú **⋮ → Instalar aplicación** (o pulsa el botón **«Instalar»** que aparece en el panel).
3. Tendrás un icono en la pantalla de inicio; se abre a pantalla completa como una app.

> El login también funciona dentro de la PWA; la sesión dura 30 días.

---

## APK de Android (avisos dentro de la app)

La APK `panel-trafico.apk` abre el panel y cada ~15 min consulta `/api/watch` para avisar de eventos nuevos. Usa **JobScheduler** (sin servicio permanente).

1. Añade en Cloudflare el secreto **`APP_TOKEN`** con el token que está embebido en la APK.
2. Instala la APK en el teléfono (permite «instalar apps desconocidas»).
3. Abre la app, inicia sesión y acepta las notificaciones.
4. Para que Android no retrase los avisos: **Ajustes → Apps → Panel de tráfico → Batería → Sin restricciones**.

> El primer chequeo puede avisar del estado actual; después solo avisa cuando aumentan los eventos. El sistema puede retrasar el job en modo Doze; la app no mantiene un servicio permanente.

---

## Avisos de eventos nuevos con ntfy

1. Instala la app **ntfy** (Play Store o F-Droid).
2. Elige un tema privado y difícil de adivinar, por ejemplo `edgar-panel-7f3k9x`.
3. En ntfy, **Add subscription** → escribe ese tema → suscribirte.
4. En Cloudflare, añade el secreto `NTFY_TOPIC` con ese tema.
5. Crea un **KV namespace**: Workers & Pages → **KV** → **Create namespace** (ej. `panel-ga4`).
6. En el Worker: **Settings → Bindings → Add → KV namespace** → variable `PANEL_KV` → el namespace.
7. En el Worker: **Settings → Triggers → Cron** → añade `*/5 * * * *`.
8. **Deploy**.

Cada 5 minutos el Worker mira los eventos `obra_abierta`, `whatsapp_click`, `email_click` y `telefono_click`; si aumentan, manda un aviso a ntfy. Sin el KV no recuerda el estado anterior y podría repetir avisos.

---

## Si algo falla

- **Error de permisos (403)**: revisa el Paso 2 (la cuenta de servicio debe ser
  Lector en la propiedad).
- **Error de credenciales**: revisa que `GA4_CLIENT_EMAIL` y `GA4_PRIVATE_KEY`
  sean exactamente los del JSON (la clave incluye las líneas BEGIN/END).
- **Sin datos**: GA4 puede tardar unas horas en procesar; prueba con 28 días.
- **No carga el panel**: asegúrate de que el Worker está desplegado y que la URL
  es la del Worker (no la de GitHub Pages).

---

## Eventos personalizados

El sitio ya envía `obra_abierta`, `whatsapp_click`, `email_click` y
`telefono_click`. Para que «Obras más abiertas» se agrupe por título, crea en
GA4 la dimensión personalizada **Obra** (ámbito evento, parámetro `obra`).
