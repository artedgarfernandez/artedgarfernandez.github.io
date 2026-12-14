# Informe — v5.8: sin barras superiores y 5 acciones inferiores

Fecha: 2026-12-13 · App `versionCode 40` · `versionName 5.8`
Panel `v65` · Worker `v66`

## Objetivo

Quitar las barras superiores nativas y unificar la navegación y acciones en una sola fila inferior de 5 iconos circulares, con el mismo aspecto del botón “Volver arriba” del panel.

## Cambios

### Sin barra superior
- `MainActivity`: eliminado `MaterialToolbar` (“Tráfico web”, refrescar, ajustes).
- `HistorialActivity`: eliminado `MaterialToolbar`; el título “Historial” y la acción “Vaciar” pasan al contenido.
- `SettingsActivity`: eliminado `MaterialToolbar`; el título “Ajustes” pasa al contenido.
- Eliminados `menu_main.xml` y `menu_historial.xml` (sin uso).

### Barra inferior de 5 acciones
Una fila horizontal centrada con 5 círculos de 46 dp, borde de 1 dp, fondo de superficie e icono tintado:

1. **Panel**
2. **Historial**
3. **Ajustes**
4. **Refrescar**
5. **Volver arriba**

- Panel/Historial/Ajustes se marcan en acento cuando están activos.
- Sin etiquetas de texto; cada icono tiene `contentDescription` para TalkBack.
- Refrescar y Subir actúan según la pantalla:
  - Panel: refrescar fuerza `load(true)` del panel; subir hace scroll al inicio del WebView.
  - Historial: refrescar repinta la lista; subir hace scroll al inicio.
  - Ajustes: refrescar recrea la pantalla; subir hace scroll al inicio.

### Panel
- En modo app (`?app=1`) se oculta por completo `.flotantes`, para no duplicar refrescar/subir/tema/cerrar.
- El navegador/PWA conserva sus botones flotantes.
- Nuevo `ic_up` vectorial para “Volver arriba”.

## Verificación

- CI `build`: success.
- Release `v5.8`: pública, no draft.
- APK: `40 / 5.8`.
- `/health` → `{"ok":true,"version":"v66","db":true,"fcm":true}`.
- Sin referencias a `MaterialToolbar` en Main/Historial/Settings ni a `menu_main`/`menu_historial`.

## Prueba

1. Abre la app: no debe haber barra superior; el panel ocupa la pantalla.
2. Abajo deben verse 5 círculos, sin textos.
3. Toca Refrescar: el panel debe recargar datos.
4. Toca Subir: debe volver al inicio del panel.
5. Entra a Historial: título y “Vaciar” dentro del contenido; Refrescar repinta.
6. Entra a Ajustes: título dentro del contenido; Refrescar recrea.
7. Verifica que ya no aparece ningún botón flotante del panel en modo app.

La barra de navegación de Android (la del borde inferior del sistema) no es nuestra y sigue visible.
