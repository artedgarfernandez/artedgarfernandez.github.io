# Auditoría técnica — Tráfico web

App Android + Worker/panel. Objetivo: eliminar lógica e interfaces duplicadas y dejar una sola fuente de verdad.

---

## 1. Resumen ejecutivo

La app funciona, pero arrastra tres capas:

1. **Capa vieja de polling** (servicio en segundo plano, JobScheduler, notificaciones locales, ajustes de intervalo). Ya no se usa: FCM la reemplazó.
2. **Capa de red duplicada**: tres clientes HTTP distintos, tres constantes `BASE`, cuatro lecturas de cookie.
3. **Capa de UI duplicada**: `Settings` con cabecera propia y sin barra inferior; `Historial` y `Hoy`/`Main` con otra; panel con restos de navegación/CSS vieja.

El resultado: el bug de Hoy, ajustes que no hacen nada, y código que se ejecuta o se declara sin uso.

---

## 2. Inventario

### App (20 clases, ~3.353 líneas)
- `MainActivity` (385) — WebView + toolbar + nav + tema.
- `HoyActivity` (376) — KPIs + “Ahora” + acciones + nav.
- `SettingsActivity` (688) — la pantalla más grande y la más mezclada.
- `HistorialActivity` (194) — lista de avisos.
- `WelcomeActivity` (148), `SplashActivity` (78), `LockActivity` (207).
- `PanelWatch` (366) — red, notificaciones, FCM token, polling viejo.
- `WidgetUpdater` (144) + `PanelWidget` (29).
- `Ajustes` (219) — preferencias, incluidas muchas muertas.
- `Historial` (46) — almacenamiento local.
- `Ui` (104) — tokens/tema.
- `Navegacion` (67) — barra inferior custom.
- `PanelMessagingService` (44).
- Muertas: `WatchService` (131), `CheckJobService` (24), `BootReceiver` (12).
- Auxiliares: `BiometricHelper`, `ObrasMap`.

### Worker
- Auth/login/logout, manifest, iconos, service worker.
- Datos: `handleData`, `buildReport`, `buildRealtime`, `handleWidget`, `handleSummary`, `handleWatch`, `handleUltimaObra`, `handleObras`, `handleRtDiag`, `buildDiag`.
- FCM: `checkEventsFcm`, `enviarResumenFcm`, `enviarFcm`, `alertar`, `handleTestPush`, `handleRegisterDevice`, `getFcmAccess`.
- Histórico: `snapshotDia`, `handleHistory`, `handleCompare`, `handleBackfill`.
- Metas: `handleGoal`.
- Cache: `ensureCacheSchema`, `leerCache`, `guardarCache`, `warmReports`.
- Panel: `PANEL_HTML`, CSS/JS, tabs, ranges, tema, modo app.

---

## 3. Flujos reales

- **Arranque**: Splash (600 ms) → Welcome (si no visto) → Lock (si PIN) → Hoy.
- **Hoy**: `/api/data?days=1`; si falla, `/api/widget`; luego `/api/goal` y `/api/realtime`; cookie del `CookieManager`.
- **Panel**: `MainActivity` WebView → `?app=1` → login/sesión → tabs → tema aplicado por JS.
- **FCM**: push → `PanelMessagingService` → `PanelWatch.notificar` → `Historial.agregar`.
- **Ajustes**: preferencias locales + tema + prueba de notificación + logout.
- **Widget**: `/api/widget` con cookie → `RemoteViews`.

---

## 4. Duplicados (lo que hay que unificar)

| Concepto | Dónde está repetido | Solución |
|---|---|---|
| URL base | `MainActivity.PANEL_URL`, `PanelWatch.BASE`, `WidgetUpdater.BASE` | Una sola `Api.BASE` |
| Cookie/sesión | `PanelWatch.ponerCookie`, `WidgetUpdater` inline, `HoyActivity.api` inline, `Settings` logout | Una `Sesion`/`Api` |
| HTTP/JSON/timeouts | `PanelWatch`, `WidgetUpdater`, `HoyActivity` | Un `Api.getJson()` |
| Tema | `Ui` (paleta), `Theme.Panel`/`Light`, CSS del panel, `Ajustes.tema`, `MainActivity.aplicarTemaPanel` | Una `Tema` que exponga modo y tokens |
| Barra superior | `Main`/`Hoy`/`Historial` con `MaterialToolbar`; `Settings` con cabecera `‹` | Un `Shell`/toolbar para todas |
| Barra inferior | `Main`/`Hoy`/`Historial` con `Navegacion`; `Settings`, `Welcome`, `Splash`, `Lock` sin ella | Decidir: nav en todas las pantallas principales |
| Ajustes | `SettingsActivity` + `Ajustes` + panel “Apariencia” | Una pantalla, una preferencia |
| Historial/notificaciones | `Historial` + `HistorialActivity` + `PanelWatch.notificar` | Un repositorio y un consumidor |
| Eventos | Worker `checkEvents`, `checkEventsFcm`, `handleWatch` | Una función de eventos |
| Resumen | Worker `handleSummary`, `enviarResumenFcm`, `buildReport` | Un `resumen(env)` |
| Datos | `handleData`, `handleWidget`, `handleSummary`, `buildReport` | Una capa de datos |
| JWT | `accessToken` y `getFcmAccess` (misma lógica) | Un `jwt(serviceAccount, scope)` |
| FCM | `enviarFcm`, `alertar`, `handleTestPush` | Un `push(env, tokens, data)` |
| Navegación del panel | `section-nav` (CSS huérfano), `acordeon` (huérfano), `tabs`, `ranges` | Un solo sistema de tabs/rango |

---

## 5. Código muerto

### App
- `WatchService`, `CheckJobService`, `BootReceiver` (declarados en manifest, sin arranque real).
- `MainActivity.programarComprobacion` (nadie lo llama).
- `PanelWatch.comprobar`, `PanelWatch.resumenDiario`, `PanelWatch.probar`.
- `Ajustes.servicio`, `intervalo`, `ultimoChequeo` (solo los usaba el polling).
- `Ajustes.resumenHora`, `alertaActiva`, `alertaUmbral` (el Worker manda el resumen a las 08:00; la alerta de umbral no está implementada en FCM).
- Tarjetas de Ajustes “Resumen diario” y “Alerta de tráfico”: no tienen efecto real.
- `spIntervalo`/`primeraIntervalo` en `SettingsActivity`.
- Restos de estilos viejos en `Splash`/`Lock`.

### Worker
- `checkEvents` (ntfy) compite con `checkEventsFcm`.
- `handleWatch` y `/api/watch`: endpoint de la app vieja; el panel usa `/api/realtime`.
- `handleSummary` y `/api/summary`: la app vieja; el resumen real es FCM.
- `handleWidget` se usa (widget), pero comparte lógica con `handleData`/`handleSummary`.
- `NTFY_TOPIC`/`PANEL_KV`: si no se usan, sobran.

### Panel
- CSS de `.acordeon-seccion` y `.section-nav` sin markup.
- Flotantes `.tema`, `.cerrar`, `.refresh`, `.ga-link` ocultos en modo app, pero siguen definidos para el navegador.
- `details` internos (`masMetricas`, datos) conviven con las tabs.

---

## 6. Interfaces inconsistentes

- **Ajustes** no tiene barra inferior; Historial sí.
- **Ajustes** usa cabecera propia `‹`; Main/Hoy/Historial usan `MaterialToolbar`.
- **Hoy** muestra datos con una lógica distinta al panel y al widget.
- **Panel**: tabs + ranges + header; el modo app oculta partes, pero quedan restos.
- **Tema**: el panel tiene `data-theme`; la app tiene `Ui` + `Theme.Panel`; el ajuste es compartido pero no siempre se aplica igual.
- **Ajustes**: la tarjeta “Sistema” mezcla notificaciones, historial, batería y prueba; el “Resumen”/“Alerta” no funcionan.

---

## 7. El bug de Hoy

`HoyActivity` hace:
1. `/api/data?days=1` (pesado; requiere sesión).
2. `/api/widget` (ligero; también requiere sesión).
3. `/api/goal` y `/api/realtime`.

Si el primero falla y el segundo también, muestra el error genérico. Causas posibles:
- La cookie no está disponible en el hilo de fondo o el `CookieManager` aún no tiene la sesión.
- El `BASE` de Hoy (`PanelWatch.BASE`) no coincide con el dominio exacto de la cookie.
- El endpoint `/api/data` devuelve 401 y el fallback `/api/widget` también.

Solución de fondo: una `Api` única que lea la cookie en el hilo correcto, con un `Sesion.estaLogueado()` y un `ultimoError` visible; Hoy debe usar la misma sesión que el WebView.

---

## 8. El Worker

- `checkEvents` y `checkEventsFcm` repiten: realtime, `importantes`, comparación con `event_state`.
- `handleData`, `handleWidget`, `handleSummary` repiten: token GA4, property, report/realtime, resumen.
- `accessToken` y `getFcmAccess` repiten JWT/RS256; `importKey` ya está compartido.
- `enviarFcm` y `alertar` repiten la lectura de dispositivos.
- El panel tiene CSS muerto y dos sistemas de navegación (tabs y ranges).

---

## 9. Plan de refactor

### Fase 0 — Hoy y sesión (urgente)
- Crear `Api` (BASE, cookie, GET/POST JSON, timeout).
- `Hoy` usa `Api` y `/api/widget` como fuente principal; `/api/data` solo para la meta.
- Un solo error claro: “Sesión no disponible” vs “Sin conexión”.

### Fase 1 — Quitar código muerto
- Eliminar `WatchService`, `CheckJobService`, `BootReceiver`, `programarComprobacion`.
- Eliminar `PanelWatch.comprobar`, `resumenDiario`, `probar`.
- Eliminar prefs y tarjetas sin efecto (`servicio`, `intervalo`, `resumenHora`, alerta de umbral) o conectarlas al Worker.
- Manifest: quitar servicios/receivers muertos.

### Fase 2 — Shell único
- `Settings` con `MaterialToolbar` + `Navegacion`, igual que Hoy/Historial.
- `Settings` partido en secciones claras: Notificaciones, Apariencia, Avisos, No molestar, Seguridad, Acerca de.
- `Historial` y `Settings` con el mismo header/back.

### Fase 3 — Worker
- Una `eventos(env)` para watch/check/FCM.
- Un `resumen(env)` para summary/FCM.
- Una `datos(env, days)` para data/widget/summary.
- Un `jwt(serviceAccount, scope)` para GA4/FCM.
- Un `push(env, tokens, data)` para FCM/test/alertas.

### Fase 4 — Panel
- Limpiar CSS muerto (`acordeon`, `section-nav`, flotantes ocultos).
- Una sola navegación: tabs + ranges.
- Revisar modo app: qué se oculta y qué se queda.

### Fase 5 — QA
- Probar Hoy, Panel, Historial, Ajustes, Widget, notificaciones, tema claro/oscuro, sesión y sin sesión.
- Accesibilidad y escala de fuente.

---

## 10. Criterios de aceptación

- Una sola `BASE` y una sola lectura de cookie.
- Una sola barra inferior y un solo tipo de cabecera.
- Cero clases de polling y cero prefs sin efecto.
- Hoy carga con sesión y muestra un error distinto sin sesión.
- Worker: una función por concepto (eventos, resumen, datos, JWT, push).
- Panel: una sola navegación y CSS sin restos.
- Ninguna tarjeta de Ajustes sin efecto real.

---

## 11. Orden recomendado

1. Hoy + `Api`.
2. Código muerto.
3. Shell de Ajustes.
4. Worker (eventos/resumen/datos/JWT/push).
5. Panel (CSS y navegación).
6. QA final.
