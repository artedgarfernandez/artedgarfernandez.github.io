# Informe — Panel v67 / Worker v68: tiempos y pestañas en una sola barra glass

Fecha: 2026-12-13 · Panel `v67` · Worker `v68` · App sin cambios (`5.16`)

## Objetivo

Unificar la barra de tiempos (Hoy/Ayer/3/7/28/90/Todo) y la barra de pestañas (Resumen/Audiencia/…) dentro de **una sola barra glass**, y quitar el fondo gris/negro que rodeaba la barra de tiempos.

## Cambios

### Una sola barra
- Nuevo contenedor `.barra-panel` que envuelve:
  - `.ranges` (tiempos)
  - `.tabs` (pestañas)
- Es un único fondo glass con:
  - Gradiente translúcido del fondo (58% → 86%).
  - `backdrop-filter: blur(18px) saturate(140%)`.
  - Sombra suave y esquinas inferiores redondeadas (18 px).
  - Sin borde.
- La barra completa queda **sticky**: al hacer scroll se quedan visibles tiempos y pestañas juntos.

### Sin fondo gris/negro
- `.ranges` ya no tiene fondo, borde, sombra ni blur propios: es transparente dentro de la barra.
- `.tabs` ya no tiene fondo ni sticky propios: también es transparente dentro de la barra.
- La franja `.rango-fila` desaparece.
- En modo app, el header `.bar` (fondo oscuro) se oculta por completo, así que no queda ningún bloque gris/negro detrás de los tiempos.
- En navegador, el header queda arriba como cabecera normal y la barra glass se pega al hacer scroll.

### Ajustes
- Píldoras de pestaña y botones de rango sin bordes.
- Activos en acento.
- `scroll-margin-top` ajustado a la nueva barra.
- En móvil, la barra de tiempos mantiene altura automática.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v68","db":true,"fcm":true}`.

## Prueba

1. Abre el panel: tiempos y pestañas deben verse dentro de la misma barra glass.
2. No debe haber un bloque gris/negro separado alrededor de los tiempos.
3. Haz scroll: la barra completa (tiempos + pestañas) debe quedar fija y difuminar el contenido.
4. Cambia de rango y de pestaña: activos en azul.
5. Tema claro y oscuro.
