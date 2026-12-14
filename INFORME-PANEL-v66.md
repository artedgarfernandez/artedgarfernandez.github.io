# Informe — Panel v66 / Worker v67: glass en tiempos y pestañas

Fecha: 2026-12-13 · Panel `v66` · Worker `v67` · App sin cambios (`5.16`)

## Objetivo

Dar a la barra de tiempos (Hoy/Ayer/3/7/28/90/Todo) y a la barra de pestañas (Resumen/Audiencia/…) el mismo lenguaje glass de la barra inferior: translúcido, sin borde, con sombra y desenfoque real del contenido.

## Cambios

### Barra de tiempos (`.ranges`)
- Eliminados el borde y el fondo sólido.
- Fondo glass con gradiente translúcido (55% → 82%).
- `backdrop-filter: blur(16px) saturate(140%)` con prefijo `-webkit-`.
- Sombra suave, radio de 16 px y sin borde.
- Botones sin borde; activo en acento; hover adaptado a claro/oscuro.
- La franja exterior `.rango-fila` queda transparente, sin sus bordes antiguos.
- En móvil, altura automática para no recortar los botones.

### Barra de pestañas (`.tabs`)
- Sigue siendo sticky, pero ahora con fondo glass:
  - Gradiente translúcido del fondo (58% → 84%).
  - `backdrop-filter: blur(18px) saturate(140%)`.
  - Sin borde inferior.
  - Sombra suave y esquinas inferiores redondeadas (18 px).
- Píldoras de pestaña sin borde.
- Activa en acento con sombra suave; hover adaptado al tema.
- Al hacer scroll, el contenido se ve difuminado detrás de la barra.

### Versiones
- `PANEL_VERSION = v66`.
- `WORKER_VERSION = v67`.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v67","db":true,"fcm":true}`.

## Prueba

1. Abre el panel: la barra de tiempos debe verse translúcida, sin borde.
2. Haz scroll: la barra de pestañas debe quedar fija y difuminar el contenido detrás.
3. Cambia entre rangos: el activo debe marcarse en acento.
4. Cambia a tema claro: el glass debe verse blanquecino y el texto legible.
