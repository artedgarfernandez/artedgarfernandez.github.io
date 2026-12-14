# Informe — Panel v73 / Worker v74: 18 tarjetas en 2 columnas con el mismo aire

Fecha: 2026-12-14 · Panel `v73` · Worker `v74` · App sin cambios (`5.16`)

## Objetivo

Los 18 tarjetones del Resumen (4 principales + 8 de métricas + 6 destacados) deben quedar como 9 filas de 2, con exactamente la misma separación horizontal y vertical entre todos.

## Cambios

- Nueva variable única `--gap-cartas: .7rem` usada para:
  - Separación horizontal y vertical dentro de cada rejilla.
  - Separación entre la sección principal y métricas.
  - Separación entre métricas y destacados.
- Las tres rejillas pasan a **2 columnas**:
  - 4 principales → 2 filas.
  - 8 métricas → 4 filas.
  - 6 destacados → 3 filas.
  - Total: **9 filas × 2 columnas = 18 tarjetas**.
- Se normalizaron los márgenes de sección para que el aire entre secciones sea el mismo `.7rem` que entre filas.
- Se eliminó el margen extra que quedaba entre bloques (`.9rem`, `1rem`, `.2rem`).
- En móvil se mantiene 2 columnas; en escritorio también, para respetar el 9 + 9 solicitado.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v74","db":true,"fcm":true}`.

## Prueba

1. Abre Resumen.
2. Deben verse 18 tarjetas en 9 filas de 2.
3. La separación horizontal debe ser igual en todas.
4. La separación vertical entre filas y entre bloques debe ser la misma.
5. Prueba móvil y escritorio; tema claro/oscuro.
