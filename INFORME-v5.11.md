# Informe — v5.11: fila flotante transparente sobre la barra Android

Fecha: 2026-12-13 · App `versionCode 43` · `versionName 5.11`

## Lo que se corrigió

La v5.10 ocultaba la barra de Android; no era lo pedido. En v5.11:

- **La barra de Android vuelve a estar visible** (cuadrado/círculo/triángulo o gestos).
- La barra se pinta con el color de fondo de la app (`FONDO`), para que los iconos del sistema se lean bien en claro y oscuro.
- **La fila de 5 iconos tiene fondo transparente**: solo se ven los círculos, no una barra sólida.
- La fila queda **encima de la barra de Android**, porque el inset inferior la levanta por encima del área del sistema.
- Se mantienen los 5 círculos: Panel · Historial · Ajustes · Refrescar · Subir.

## Comportamiento

- La barra del sistema está visible y funcional.
- Los 5 botones flotan uno al lado del otro, centrados, con su círculo de superficie y borde.
- El contenedor de la fila es transparente; el fondo que se ve es el de la app.
- La fila sigue ocupando su franja de 64 dp; el contenido termina encima de ella. Si se quiere que el contenido pase por detrás de los círculos (overlay real), se puede cambiar a un FrameLayout con padding inferior.

## Verificación

- CI `build`: success.
- Release `v5.11`: pública, no draft.
- APK: `43 / 5.11`.

## Prueba

1. Abre la app: deben verse los botones de navegación de Android abajo.
2. Justo encima, los 5 círculos, sin barra de fondo.
3. La franja de los círculos debe ser transparente, del color del fondo.
4. Prueba Panel, Historial, Ajustes, Refrescar y Subir.
5. Cambia a tema claro: la barra de Android debe seguir legible y la fila transparente.
