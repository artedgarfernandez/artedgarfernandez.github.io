# Peso de las imágenes

Fecha: 2026-12-15

## Cuánto pesan

Antes:

- **157 archivos**, **22 MB** en `imagenes/`.
- 400 px: 52 archivos, 1,6 MB (media 31 KB).
- 800 px: 52 archivos, 6,7 MB (media 129 KB).
- 1080/1400/1052 px: 51 archivos, 13 MB (media 255 KB).
- 11 archivos no los usaba ninguna página: ~1,5 MB.

No todo eso se descarga al abrir la web:

- La home carga el retrato (40 KB) y las primeras obras visibles; el resto es lazy.
- Una ficha de obra carga la versión de **800** (media 122 KB; máximo 230 KB).
- El lightbox cargaba la de 1080/1400 (media 255 KB; máximo 722 KB).
- Las 42 obras de la galería no se descargan enteras: solo las visibles.

## Lo que ya hice

1. **Limpieza**: eliminé 11 imágenes sin usar (9 vistas extra de 800 px, el retrato de 1200 y un fondo antiguo). Quedan **146 archivos** y ~20 MB.
2. **Lightbox en móvil**: en pantallas de hasta 700 px, las obras de una sola vista usan la versión de **800** en lugar de 1080/1400.
   - Ejemplo: `la-tregua-del-pensamiento` pasa de 722 KB a 230 KB en móvil.
   - En escritorio se mantiene la imagen grande.
   - Las obras con varias vistas mantienen la grande para no perder detalle.
3. No toqué la calidad de ningún archivo de obra.

## Cómo reducir más (opciones)

### Opción A: redimensionar los archivos grandes
- 1400 → 1200 y 1080 → 900, calidad 84.
- Ejemplos:
  - 1400: 722 KB → 504 KB (−30 %).
  - 1080: 516 KB → 324 KB (−37 %).
- Ahorro estimado en el bloque de 13 MB: **~4,5 MB**.
- La obra se vería algo menos nítida solo en el lightbox de escritorio.

### Opción B: AVIF para el lightbox
- AVIF q50: 1400 → 291 KB (−60 %), 1080 → 248 KB (−52 %).
- Se mantiene la resolución; se usa WebP como respaldo para navegadores antiguos.
- Requiere generar variantes AVIF y adaptar el lightbox.
- En 2026 casi todos los navegadores lo soportan.

### Opción C: recomprimir 400/800
- Ahorro pequeño (5–15 %) y pérdida de calidad perceptible.
- No lo recomiendo: esas versiones ya son ligeras.

## Recomendación

Si quieres mantener calidad máxima, **Opción B (AVIF)**.
Si prefieres reducir también el peso total del repositorio, **Opción A**.
Antes de aplicarla dejaría copia de los originales y compararía una muestra.

## Opción B aplicada: AVIF en el lightbox

- Se generaron **51 variantes AVIF** (calidad 55) para todas las imágenes grandes (1080/1400/1052).
- Peso de esas variantes: **7,5 MB** frente a **13 MB** de los WebP grandes (−42 %).
- Ejemplos:
  - 1400: 722 KB → 353 KB (−51 %).
  - 1080: 516 KB → 292 KB (−43 %).
- El lightbox detecta si el navegador soporta AVIF y usa la variante; si no, usa el WebP.
- Si una variante AVIF fallara, el script reintenta con el WebP original.
- En móvil, las obras de una sola vista siguen usando la versión de 800 WebP, que es aún más ligera.
- Los WebP grandes se conservan para respaldo, Open Graph y redes sociales.
- Las miniaturas y las páginas de obra no cambian.
- `imagenes/` queda en ~27 MB (146 WebP + 51 AVIF). El contenido del repositorio suma ~28 MB; con historial GitHub ronda los 30–38 MB.

## Límites de GitHub

- Repositorio recomendado: **menos de 1 GB**.
- Archivo individual: **100 MB**.
- Push: límite duro de **2 GB**.
- Si el repositorio supera **5 GB**, GitHub puede contactarte para reducirlo.
- GitHub Pages:
  - Sitio publicado: **≤ 1 GB**.
  - Repositorio fuente recomendado: **≤ 1 GB**.
  - Ancho de banda: **100 GB/mes** (límite suave).
  - Construcciones: **10/hora** (límite suave).

Con ~28 MB de contenido (≈38 MB con historial) estamos muy lejos de los límites.
