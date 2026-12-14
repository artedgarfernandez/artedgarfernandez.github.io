# Informe — Fase 3 (Worker v64)

Fecha: 2026-12-13 · Worker `v64` · Panel `v63` · App `5.6` (sin cambios)

## Objetivo

Unificar la lógica duplicada del Worker: eventos, resumen, datos, JWT y push; retirar endpoints y código muerto.

## Cambios

### Eventos
- Eliminados `checkEvents` (ntfy), `NTFY_TOPIC` y `PANEL_KV`.
- Nuevo `realtimeEventos(env)`: una sola lectura de GA4 realtime por evento.
- `checkEventsFcm` ahora usa ese helper y `tokensActivos`.
- Cron queda con una sola comprobación de eventos (FCM).

### Endpoints muertos
- Eliminados `/api/watch` y `handleWatch` (los usaba el polling viejo de la app, ya borrado).
- Eliminados `/api/summary` y `handleSummary` (el resumen real es `enviarResumenFcm`).
- Las peticiones sin sesión a esas rutas siguen devolviendo 401 por la puerta de autenticación global; con sesión ya no existen.

### Resumen
- `enviarResumenFcm` es la única ruta de resumen diario.
- Usa `tokensActivos` en lugar de repetir la consulta a `devices`.

### JWT
- Nuevo `firmarJwt(privKey, email, scope, aud, kid)`.
- Nuevo `pedirToken(url, assertion, silencioso)`.
- `accessToken` (GA4) y `getFcmAccess` (FCM) comparten ambos helpers.
- Se conservan el caché de FCM y el comportamiento de error de GA4.

### Push
- `tokensActivos(env)` centraliza la consulta de dispositivos.
- `handleTestPush`, `checkEventsFcm`, `enviarResumenFcm` y `alertar` lo usan.

### Datos
- Nuevo `gaContext(env)` para token + property.
- `handleWidget` lo usa; se mantiene la diferencia entre `/api/widget` (ligero) y `/api/data` (completo).

## Verificación

- `node --check worker.js` → OK.
- `node tests/check-panel.mjs` → Todo OK.
- `/health` → `{"ok":true,"version":"v64","db":true,"fcm":true}`.
- `/api/widget`, `/api/data` sin sesión → 401 (auth intacta).
- Sin referencias a `handleWatch`, `handleSummary`, `checkEvents`, `NTFY_TOPIC` ni `PANEL_KV`.

## Pendiente

- **Fase 4**: limpiar CSS/navegación muerta del panel (acordeón, section-nav, flotantes ocultos).
- **Fase 5**: QA en dispositivo (Hoy con sesión, FCM, widget, tema, Ajustes).
- Prueba recomendada: enviar notificación de prueba desde Ajustes y confirmar que llega; el camino usa `enviarFcm` con el JWT unificado.
