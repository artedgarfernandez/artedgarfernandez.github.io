# Informe — Panel v76 / Worker v77: Historial y Ajustes web con diseño de app

Fecha: 2026-12-14 · Panel `v76` · Worker `v77` · App sin cambios (`5.16`)

## Objetivo

Que Historial y Ajustes de escritorio se vean y estructuren como las pantallas móviles, no como modales simples.

## Historial web

- Cabecera “Historial” con acción **Actualizar** y cierre.
- Lista de tarjetas por día con:
  - Fecha.
  - Usuarios, sesiones y vistas.
- Estado vacío “Sin histórico todavía”.
- En móvil web el modal ocupa toda la pantalla; en escritorio va centrado.
- Fuente: histórico diario de GA4 (`/api/history`). En la app, el Historial es de avisos locales; por eso el contenido no es idéntico, pero el diseño sí.

## Ajustes web

Secciones en tarjetas, como la app:

1. **Apariencia**: Sistema / Claro / Oscuro. “Sistema” sigue el tema del dispositivo.
2. **Notificaciones**: botón real “Enviar notificación de prueba” contra `/api/test-push`.
3. **Avisos**: nota de que se configuran en la app móvil.
4. **Resumen diario**: aviso de envío a las 08:00 a la app.
5. **Horas de silencio**: se configuran en la app móvil.
6. **Seguridad**: PIN y biometría solo en la app móvil.
7. **Sistema**: Abrir GA4 y Cerrar sesión.
8. **Acerca de**: versión del panel y enlace al portafolio.

Las secciones nativas se muestran para mantener la misma estructura, con nota clara de dónde se configuran.

## Extras

- El tema “Sistema” escucha cambios de `prefers-color-scheme`.
- Los modales se adaptan a pantalla completa en móvil web.
- Se mantiene la barra inferior de 5 acciones; los flotantes viejos siguen ocultos.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v77","db":true,"fcm":true}`.

## Prueba

1. Recarga el panel en escritorio con Ctrl+F5.
2. Historial: debe verse como lista de tarjetas con Actualizar.
3. Ajustes: debe mostrar las secciones/cards.
4. Prueba tema Sistema/Claro/Oscuro y la notificación de prueba.
5. Revisa móvil web: los modales deben ocupar la pantalla.
