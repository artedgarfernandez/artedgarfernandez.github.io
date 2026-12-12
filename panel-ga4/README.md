# Panel de tráfico GA4 · Edgar Fernández

Panel privado y personalizado para ver el tráfico del portafolio. Los datos
salen de **Google Analytics 4** (propiedad **531795568**) a través de la API de
datos, y se muestran en un panel con la tipografía y los colores del sitio.

El panel **no vive en GitHub Pages** (sería público). Vive en un **Cloudflare
Worker** protegido con usuario y contraseña.

---

## Qué verás

- Usuarios, sesiones, páginas vistas, duración media e interacción.
- Gráfico de evolución por días.
- Páginas más vistas, fuentes de tráfico, países, dispositivos y eventos.
- Selector de 7 / 28 / 90 días y modo claro/oscuro según el sistema.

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

Guarda y vuelve a **Deploy**.

## Paso 5 · Abrir el panel

La URL será algo como:

```
https://panel-trafico.TU-SUBDOMINIO.workers.dev
```

El navegador pedirá usuario y contraseña (`DASH_USER` / `DASH_PASS`).
Listo: ahí tienes tu panel.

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

## Próximo paso opcional

Para ver **obras más abiertas** y **clics de WhatsApp** en el panel, hay que
enviar eventos personalizados desde el sitio (`obra_abierta`, `whatsapp_click`).
Se pueden añadir al `script.js` y aparecerán en la tarjeta de Eventos.
