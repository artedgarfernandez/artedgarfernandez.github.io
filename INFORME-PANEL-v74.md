# Informe — Panel v74 / Worker v75: misma estructura en móvil y escritorio

Fecha: 2026-12-14 · Panel `v74` · Worker `v75` · App sin cambios (`5.16`)

## Objetivo

Que todo lo aplicado en el panel móvil se cumpla también en escritorio: misma estructura, mismos elementos y mismo orden; solo cambian tamaños y tipografía.

## Verificación de paridad

- **18 tarjetas del Resumen**:
  - 2 columnas en móvil y en escritorio.
  - 9 filas de 2 en ambos.
  - Mismo `--gap-cartas: .7rem` horizontal, vertical y entre bloques.
- **“Más métricas”**:
  - Título eliminado en ambos.
  - 8 tarjetas con el mismo estilo/tamaño que “Mejor día” en ambos.
  - 2 columnas en ambos.
- **Embudo de conversión**:
  - Misma estructura en ambos: resumen de 3 bloques + 2 pasos + pie.
  - Se eliminó el cambio móvil que pasaba el resumen a 2 columnas.
  - En móvil solo cambian tipografía, padding y gap; no la estructura.
- **Barras glass** (tiempos + pestañas) y **barra de acciones de la app**:
  - El lenguaje glass, sin borde, se mantiene.
- **Barra inferior de 5 iconos**:
  - Es parte del shell nativo de Android; no existe en el panel web de escritorio. En el navegador, el panel usa sus propios controles flotantes.

## Cambios técnicos

- Eliminado el `@media` estructural del embudo.
- Eliminado el `@media` redundante de `.kpis-main` (ya es 2 columnas por defecto).
- Añadidas solo reglas de tamaño para el embudo en móvil.
- Se mantiene una única definición de rejilla para las 18 tarjetas.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v75","db":true,"fcm":true}`.

## Prueba

1. Abre el panel en móvil: 18 tarjetas en 9 filas de 2.
2. Abre en escritorio: misma estructura, tarjetas más grandes.
3. Verifica el aire uniforme en ambos.
4. Embudo: 3 bloques arriba y 2 pasos, en ambos.
5. Tema claro/oscuro.
