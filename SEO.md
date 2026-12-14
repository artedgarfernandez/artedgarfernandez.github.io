# SEO del portafolio

## Implementado

- Páginas individuales por obra: `obras/<slug>.html` (42).
- Título, meta description, canonical, Open Graph y Twitter Cards por obra.
- JSON-LD `VisualArtwork` + `BreadcrumbList` por obra.
- Enlaces desde la galería (`obra.html`) a cada página; el lightbox sigue funcionando.
- Sitemap con las 42 obras y sus imágenes (`image:image`).
- Corregido el dato “51 obras” por 42 en el Open Graph de `obra.html`.
- `robots.txt` permite el sitio y apunta al sitemap.
- Fechas `lastmod` actualizadas a 2026-12-14.
- Portafolio: HTTPS, responsive, WebP, `srcset`, lazy loading y `alt`.

## Pendiente: Google Search Console

La verificación necesita un código tuyo; no se puede inventar.

1. Entra en https://search.google.com/search-console/
2. Añade la propiedad `https://artedgarfernandez.github.io/`.
3. Elige verificación por **etiqueta HTML**.
4. Copia el valor de `content` de la etiqueta que te da Google.
5. Pásamelo y lo agrego al `<head>` de `index.html`.
   - Alternativa: descarga el archivo HTML de verificación y súbelo a la raíz del repositorio.
6. Cuando esté verificado, envía `https://artedgarfernandez.github.io/sitemap.xml`.
7. Haz lo mismo en Bing Webmaster Tools.

## Siguientes mejoras

- Contenido de encargos, clases, proceso y preguntas frecuentes.
- Enlaces internos entre obras y servicios.
- Rendimiento/Core Web Vitals.
- SEO local (Google Business Profile) y backlinks.
- Panel privado con `noindex` (no debe indexarse).

## Implementado después

- Obras relacionadas en cada página de obra (3 enlaces internos).
- Página `faq.html` con `FAQPage` y 8 preguntas.
- Enlace a FAQ en el pie de todas las páginas.
- `Service` para encargos y clases en `servicios.html`.
- GA4 en las páginas de obra y FAQ.
- Panel privado con `noindex, nofollow` y `/robots.txt` que bloquea todo.
- GitHub Action `SEO de obras` que regenera páginas y sitemap al cambiar `obras-datos.js`.
