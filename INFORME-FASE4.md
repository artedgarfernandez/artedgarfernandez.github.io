# Informe — Fase 4 (Panel v64 / Worker v65)

Fecha: 2026-12-13 · Panel `v64` · Worker `v65` · App `5.6`

## Objetivo

Quitar CSS, navegación y JS muertos del panel, y dejar una sola navegación (tabs + rangos).

## Cambios

### Navegación muerta
- Eliminado el CSS de `.section-nav` (barra horizontal vieja) y sus reglas responsive.
- Eliminadas las IIFEs `activarNavegacion` y `abrirSecciones`, que solo actuaban sobre `.section-nav` y ya no encontraban elementos.

### Acordeón muerto
- Eliminado el CSS de `.acordeon-seccion` y `.acordeon-titulo` (incluida su regla responsive).
- Eliminado el bloque JS que escuchaba `toggle` en `.acordeon-seccion`.
- Se conserva `.acordeon-datos`: sí se usa en el detalle de “Datos”.
- Se conservan `.seccion-cuerpo`, `.datos-*`, `.tabla-*`, etc.

### Comportamiento
- Al cambiar de pestaña se redimensionan los gráficos (`trendChart`, `deviceChart`, `barCharts`) con `requestAnimationFrame`. Esto reemplaza el resize que antes hacía el acordeón al abrirse y evita gráficos a tamaño cero en pestañas ocultas.

### Versiones
- `PANEL_VERSION = v64`.
- `WORKER_VERSION = v65`.

## Verificación

- `node --check worker.js` → OK.
- `node tests/check-panel.mjs` → Todo OK.
- `/health` → `{"ok":true,"version":"v65","db":true,"fcm":true}`.
- Sin referencias a `section-nav`, `acordeon-seccion`, `activarNavegacion` ni `abrirSecciones`.

## Pendiente

- **Fase 5**: QA final en dispositivo — Hoy con sesión, tabs/rangos, gráficos al cambiar pestaña, tema claro/oscuro, Ajustes, widget y FCM.
