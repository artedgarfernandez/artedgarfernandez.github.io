# Informe — v5.10: la app controla la zona inferior

Fecha: 2026-12-13 · App `versionCode 42` · `versionName 5.10`

## Objetivo

Que la barra de navegación de Android deje de ocupar la zona inferior y que la app use ese espacio con su propia fila de 5 iconos.

## Cambios

- Nuevo `Ui.ocultarNavegacion(Activity)`:
  - Usa `WindowCompat` + `WindowInsetsControllerCompat`.
  - Oculta `navigationBars()`.
  - Comportamiento `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE`: Android puede mostrar la barra un instante al deslizar desde el borde, y se vuelve a ocultar sola.
- Se llama desde `Ui.aplicarTema(Activity)`, así que aplica a Panel, Historial, Ajustes, PIN, Welcome y Splash.
- Nuevo `Ui.aplicarInsets(View, WindowInsets)`:
  - Aplica el inset inferior **solo si la barra de navegación está visible**.
  - Con la barra oculta, la fila de 5 iconos queda al fondo real, sin hueco.
- La fila inferior (`Navegacion`) tiene 6 dp arriba y 10 dp abajo de respiro.
- La barra de estado superior no se oculta; el foco era la barra inferior.

## Verificación

- CI `build`: success.
- Release `v5.10`: pública, no draft.
- APK: `42 / 5.10`.

## Prueba

1. Abre la app: no deben verse los botones de navegación de Android (cuadrado/círculo/triángulo o la píldora de gestos).
2. La fila de 5 círculos debe quedar pegada al borde inferior, con un pequeño respiro.
3. Desliza desde el borde inferior: Android puede mostrar su barra un instante; debe ocultarse sola.
4. Entra a Historial y Ajustes: sin barra de Android; misma fila de 5 iconos.
5. Prueba PIN y Welcome: sin barra inferior del sistema.

## Nota

Ocultar la barra del sistema no es modo kiosco: Android siempre permite revelarla con un gesto. Si en tu versión de Android ves un hueco o la barra no se oculta, se puede forzar edge-to-edge con `WindowCompat.setDecorFitsSystemWindows(false)`; dime y lo ajusto.
