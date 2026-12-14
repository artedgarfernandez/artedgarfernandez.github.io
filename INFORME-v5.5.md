# Informe — v5.5 (Fase 0 y 1)

Fecha: 2026-12-13 · App `com.artedgar.panel` · `versionCode 37` · `versionName 5.5`
Panel: v63 (sin cambios en esta fase)

## Objetivo

Cerrar la Fase 0 (Hoy + sesión) y la Fase 1 (eliminar polling muerto y prefs sin efecto) de la auditoría, sin tocar aún el shell de Ajustes ni el Worker.

## Cambios realizados

### 1. Nueva capa de red única — `Api.java`
- Una sola constante `Api.BASE`.
- Un solo lugar para la cookie (`CookieManager`).
- `getJson()` y `postJson()` con timeouts y lectura de error.
- `Api.Error` con código HTTP y `sinSesion()` (401).
- Elimina la necesidad de repetir `HttpURLConnection` + cookie en cada clase.

### 2. Hoy (`HoyActivity`)
- Usa `Api` para todo.
- Fuente principal: `/api/widget` (ligero y con la misma sesión).
- `/api/data?days=1` solo para completar meta/eventos.
- `/api/goal` y `/api/realtime` con captura independiente.
- Error diferenciado:
  - 401 → “Sesión no disponible. Abre el panel e inicia sesión.”
  - Red → “Sin conexión. Revisa tu red e inténtalo de nuevo.”
- Mantiene skeleton, botón Reintentar, recarga en `onResume` y accesibilidad.
- Eliminado el botón “Ajustes” de la tarjeta Acciones (duplicaba la barra inferior).

### 3. Widget (`WidgetUpdater`)
- Usa `Api.getJson("api/widget")`.
- Eliminados `BASE`, lectura de cookie y HTTP propios.

### 4. Notificaciones (`PanelWatch`)
- Reducido de 366 a ~150 líneas.
- Eliminados: `comprobar`, `resumenDiario`, `probar`, etiquetas/traducciones y todo el polling local.
- Conservados: canal, notificación con imagen, historial, `registrarToken` y `probarNotificacion`, ahora vía `Api`.
- FCM sigue intacto.

### 5. Pantalla principal (`MainActivity`)
- `PANEL_URL` eliminado; usa `Api.BASE`.
- Eliminados `programarComprobacion`, `WatchService.detener`, `JobScheduler`, `JobInfo`, `ComponentName` y `JOB_ID`.

### 6. Código muerto eliminado
- Clases: `WatchService`, `CheckJobService`, `BootReceiver`.
- Manifest: servicios y receiver eliminados; permisos `RECEIVE_BOOT_COMPLETED`, `FOREGROUND_SERVICE` y `FOREGROUND_SERVICE_DATA_SYNC` retirados.
- `Ajustes`: 12 métodos sin uso (`servicio`, `intervalo`, `resumenHora`, `alertaActiva`, `alertaUmbral`, `ultimoChequeo`, `marcarChequeo`, `ultimoResumen`, `ultimaAlerta`, etc.).
- `SettingsActivity`: eliminadas la hora del resumen y la tarjeta completa “Alerta de tráfico” (no implementada en FCM); eliminados `spIntervalo`, `primeraIntervalo`, `swAlerta`, `spUmbral`, `btnHoraResumen`, `actualizarResumen`.
- Se conserva el interruptor “Resumen cada día” porque `PanelMessagingService` sí lo respeta; el horario lo fija el servidor a las 08:00.

### 7. Incidencia durante el despliegue
El primer build falló porque el commit por API no borra archivos: la API de árbol solo actualiza. Se corrigió con un commit explícito de bajas (`sha: null`) para los tres archivos muertos. Segundo build: correcto.

También se detectó y corrigió que el primer commit había arrancado el receiver del widget y el servicio FCM al limpiar el manifest; ambos quedaron restaurados y verificados.

## Verificación

- CI `build` → `success`.
- Release `v5.5` → `draft:false`, `prerelease:false`.
- APK: `versionCode 37`, `versionName 5.5`.
- `grep` final sin referencias a `WatchService`, `CheckJobService`, `BootReceiver`, `PanelWatch.BASE`, `programarComprobacion`.
- Manifest contiene `PanelWidget` y `PanelMessagingService` con `MESSAGING_EVENT`.

## Pendiente (siguientes fases)

- **Fase 2**: Ajustes con `MaterialToolbar` + barra inferior, igual que Hoy/Historial; dividir la pantalla en secciones.
- **Fase 3**: Worker — una función de eventos, una de resumen, una de datos, un JWT y un push.
- **Fase 4**: panel — limpiar CSS muerto y dejar una sola navegación.
- **Fase 5**: QA en dispositivo (Hoy con sesión, sin sesión, avión, tema claro/oscuro, widget, FCM).

## Nota sobre Hoy

El código ya usa la sesión correcta y distingue 401 de red. La prueba definitiva es en el dispositivo: abrir el panel, iniciar sesión, volver a Hoy y comprobar que carga. Si el `CookieManager` no tuviera la cookie persistida, Hoy mostrará “Sesión no disponible” en lugar del error genérico.
