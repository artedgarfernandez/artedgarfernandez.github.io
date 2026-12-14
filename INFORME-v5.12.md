# Informe — v5.12: contenido detrás de los botones y de la barra Android

Fecha: 2026-12-13 · App `versionCode 44` · `versionName 5.12`

## Lo que se corrigió

La v5.11 dejaba una franja sólida detrás de los 5 botones y pintaba la barra de Android con el color de la app. En v5.12:

- La fila de 5 botones pasó a ser un **overlay real** dentro de un `FrameLayout`: el contenido (WebView/scroll) sigue por debajo.
- El contenedor ya **no reserva una franja inferior**: no hay fondo sólido detrás de los botones.
- La **barra de Android es transparente**: se ve el contenido detrás de ella; solo quedan sus iconos del sistema.
- Los botones se elevan por encima de la barra de Android usando el inset inferior.
- El fondo del overlay es transparente; solo se ven los círculos.

## Ajustes de contenido

- **Panel**: al terminar de cargar se añade `padding-bottom: 150px` al `body` del WebView, para que el último contenido pueda subir por encima de los botones.
- **Historial** y **Ajustes**: el scroll lleva 150 dp de padding inferior para poder desplazar el último elemento por encima de la fila.
- La fila no bloquea los toques fuera de los círculos.

## Verificación

- CI `build`: success.
- Release `v5.12`: pública, no draft.
- APK: `44 / 5.12`.

## Prueba

1. Abre el panel y desplázate hasta el final: el contenido debe pasar por detrás de los círculos.
2. Detrás de los 5 botones no debe haber una franja de color: se ve el contenido.
3. La barra de Android debe ser transparente; sus iconos se dibujan sobre el contenido.
4. Entra a Historial y Ajustes: el scroll debe permitir subir el último elemento por encima de la fila.
5. Prueba tema claro y oscuro.

## Nota

Los círculos en sí conservan su relleno de superficie y borde, igual que el botón “Volver arriba”. Si también los quieres totalmente transparentes (solo el icono), se puede quitar el fondo de los círculos.
