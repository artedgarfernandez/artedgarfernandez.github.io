# artedgarfernandez.github.io

Portafolio de **Edgar Fernández**, artista visual figurativo (San Cristóbal, Táchira — Venezuela).
Sitio estático publicado con GitHub Pages: <https://artedgarfernandez.github.io/>

## Estructura

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Página principal: bienvenida, galería y sección «Acerca de» |
| `style.css` | Todos los estilos del sitio |
| `script.js` | Ampliación de obras (lightbox) y navegación entre secciones |
| `privacidad.html` | Política de privacidad y cookies |
| `404.html` | Página que aparece cuando una dirección no existe |
| `robots.txt`, `sitemap.xml` | Archivos para buscadores |
| `og-portada.jpg` | Imagen que se ve al compartir el enlace (WhatsApp, Telegram, redes) |
| `favicon.*`, `apple-touch-icon.png` | Icono del sitio |
| `imagenes/` | Obras en varios tamaños |

## Cómo publicar

Los cambios se publican al subirlos a GitHub (rama `main`). GitHub Pages tarda uno o dos minutos.

```bash
git add .
git commit -m "Descripción del cambio"
git push
```

## Cómo añadir una obra nueva

1. Prepara la imagen en formato `.webp`, sin espacios ni acentos en el nombre.
   Ejemplo: `mi-obra-nueva.webp`.
2. Genera tres tamaños y guárdalos en `imagenes/`:
   - `mi-obra-nueva-400.webp` (400 px de ancho, para móvil)
   - `mi-obra-nueva-800.webp` (800 px, para la tarjeta)
   - `mi-obra-nueva-1400.webp` (1400 px, para la vista ampliada)
3. Copia un bloque `<a class="artwork">` de `index.html` y cambia:
   - `href` → la versión de 1400 px
   - `src` y `srcset` → las versiones de 800 y 400 px
   - `width` y `height` → el tamaño real de la versión de 800 px
   - `alt` → descripción breve de la obra
   - `data-title` y `data-medium` → título y técnica
   - el texto visible de `.title` y `.medium`

**Importante:** nunca fuerces una proporción fija (`aspect-ratio`) ni uses `object-fit: cover`
en las obras. El CSS actual muestra cada cuadro completo, con su proporción real.

## Peso de las imágenes

Las imágenes originales pesaban 3,78 MB en total. Ahora la galería carga unos 0,72 MB.
Si añades obras, mantén cada miniatura por debajo de ~150 KB y las versiones grandes por
debajo de ~700 KB.

## Analítica

Se usa Google Analytics 4 (`G-2WDPK6LZJT`) con la IP anonimizada.
La información para el visitante está en `privacidad.html`, enlazada desde el pie de página.
Si algún día quieres pedir consentimiento antes de medir, hay que cargar `gtag` sólo después
de que la persona acepte.
