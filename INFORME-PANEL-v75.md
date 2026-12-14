# Informe — Panel v75 / Worker v76: barra de 5 acciones también en escritorio

Fecha: 2026-12-14 · Panel `v75` · Worker `v76` · App sin cambios (`5.16`)

## Problema

En escritorio seguía apareciendo la barra flotante vieja (tema, refrescar, GA4, salir, subir) porque la barra de 5 acciones era exclusiva del shell nativo de Android.

## Solución

- Nueva **barra web** `.dock` con 5 acciones, mismo lenguaje glass que la app:
  1. **Panel**: vuelve a Resumen y sube al inicio.
  2. **Historial**: modal con los últimos 14 días de `/api/history` (usuarios/sesiones).
  3. **Ajustes**: modal con tema Claro/Oscuro, Abrir GA4 y Cerrar sesión.
  4. **Refrescar**: recarga datos, tiempo real y obras.
  5. **Subir**: vuelve al inicio.
- Iconos + nombre, activo en acento.
- Se **oculta la barra flotante vieja** en el panel web.
- En la app Android (`?app=1`) la barra web se oculta y sigue mandando la barra nativa de 5 iconos.
- El contenido del panel tiene padding inferior en web para que la barra no tape el final.
- Modales con overlay, cierre por fondo o ×, y adaptados a tema claro/oscuro.

## Diferencias de acción (web vs app)

- **Historial** web muestra el histórico diario de GA4; en la app es el historial local de avisos.
- **Ajustes** web ofrece tema, GA4 y logout; en la app incluye notificaciones, seguridad, etc.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v76","db":true,"fcm":true}`.

## Prueba

1. Abre el panel en escritorio y recarga con Ctrl+F5.
2. Abajo debe estar la barra glass con Panel/Historial/Ajustes/Refrescar/Subir.
3. Prueba cada acción y los modales de Historial/Ajustes.
4. En la app Android no debe aparecer esta barra web (manda la nativa).
5. Tema claro/oscuro y móvil web.
