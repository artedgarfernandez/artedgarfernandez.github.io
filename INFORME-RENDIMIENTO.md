# Informe de rendimiento y Core Web Vitals

Fecha: 2026-12-14 · Web pública · App sin cambios

## Medición manual (GitHub Pages)

- HTML de la home: **5,6 KB gzip**, `cache-control: max-age=600`.
- CSS: **11 KB gzip**.
- JS principal: **6,5 KB gzip**.
- Datos de obras: ~12 KB sin comprimir.
- Imagen del hero: **40 KB** (800 px; 13 KB la de 400 px).
- Imágenes de obras: WebP con versiones 400/800/1400 y `loading="lazy"`.
- Total de imágenes: 21 MB, pero solo se descargan las visibles; no se cargan las 42 de golpe.
- La API de PageSpeed Insights devolvió **429 (cuota diaria agotada)** desde esta red, así que la medición de laboratorio queda pendiente de hacerla desde el navegador.

## Problemas encontrados y corregidos

### 1. Fichas de obra cargaban la imagen de 1400 px
- Antes: `src` apuntaba a la versión 1400 (hasta **721 KB** por obra).
- Ahora: `src` usa la versión **800** y `srcset` ofrece 400/800.
- Ejemplo: `la-tregua-del-pensamiento` pasa de 721 KB a **230 KB**.
- La versión 1400 queda para el lightbox y las redes sociales.

### 2. Faltaba precargar la imagen LCP
- Home: `preload` del retrato con `imagesrcset` 400/800 y `fetchpriority="high"`.
- Fichas de obra: `preload` de la imagen principal con `imagesrcset` 400/800.

### 3. Las páginas generadas no cargaban las fuentes del sitio
- Se añadieron `preconnect` a Google Fonts y la hoja de Outfit/DM Sans con `display=swap` en las 42 fichas y en `faq.html`.
- Evita que se vean con la tipografía del sistema.

### 4. Lo que ya estaba bien
- `width` y `height` en imágenes (evita CLS).
- `loading="lazy"` y `decoding="async"`.
- WebP en todas las imágenes.
- `fetchpriority="high"` en la imagen principal.
- CSS/JS versionados para cache.
- Gzip y `cache-control` de GitHub Pages.
- GA4 asíncrono.

## Qué falta medir

1. Ejecutar **PageSpeed Insights** desde el navegador para la home, `/obra.html`, una ficha y `/servicios.html`.
2. Revisar **Search Console → Core Web Vitals** cuando haya datos reales.
3. Si el LCP sigue alto:
   - Comprimir aún más las imágenes 800.
   - Autohospedar las fuentes.
   - Revisar el CSS crítico.
4. Las imágenes 1400 se usan en el lightbox y en redes; si pesan mucho, se pueden recomprimir sin perder calidad visible.

## Prueba rápida

- Abre una ficha de obra y mira en Network que la imagen principal sea la de **800**, no la de 1400.
- Abre la home: el retrato debe empezar a cargar antes y no cambiar de tamaño al aparecer la fuente.
