# artedgarfernandez.github.io

Portafolio de **Edgar Fernández**, artista visual figurativo (San Cristóbal, Táchira — Venezuela).
Sitio estático publicado con GitHub Pages: <https://artedgarfernandez.github.io/>

## Páginas

| Archivo | Qué es |
|---|---|
| `index.html` | Portada: presentación, 3 obras destacadas, servicios, avance biográfico y llamada a la acción |
| `obra.html` | Las cinco obras en fichas grandes, con técnica, medidas y consulta por WhatsApp |
| `sobre-mi.html` | Biografía, retrato y otros intereses |
| `servicios.html` | Encargos, clases y obra original, con el proceso en tres pasos y preguntas frecuentes |
| `contacto.html` | WhatsApp, correo, teléfono y datos de un vistazo |
| `privacidad.html` | Política de privacidad y cookies |
| `404.html` | Página de error (rutas absolutas, la sirve GitHub Pages) |

Archivos de apoyo: `style.css` (todos los estilos), `script.js` (menú, lightbox, animaciones),
`imagenes/`, `favicon.*`, `apple-touch-icon.png`, `og-*.jpg` (vista previa al compartir),
`robots.txt`, `sitemap.xml`.

## Cómo publicar

```bash
git add .
git commit -m "Descripción del cambio"
git push origin main
```

GitHub Pages tarda uno o dos minutos. Si no ves los cambios, recarga con **Ctrl + F5**.

### Si cambias `style.css` o `script.js`, sube la versión

Los enlaces del CSS y del JS llevan un número de versión al final:

```html
<link rel="stylesheet" href="style.css?v=20261210">
<script src="script.js?v=20261210"></script>
```

GitHub Pages guarda los archivos en caché 10 minutos y el navegador hace lo mismo. Como el nombre
`style.css` no cambia entre despliegues, un visitante puede quedarse con el CSS antiguo aplicado
sobre el HTML nuevo: se ve **sin estilo**. Al cambiar `?v=` se fuerza la descarga de la versión nueva.

**Cada vez que modifiques `style.css` o `script.js`, cambia el número en las siete páginas**
(`index`, `obra`, `sobre-mi`, `servicios`, `contacto`, `privacidad` y `404`). Sirve cualquier valor
distinto, por ejemplo la fecha `?v=20270115`.

## Mantenimiento: la cabecera y el pie están repetidos

Al ser un sitio estático sin plantillas, el bloque de cabecera (`<header class="site-header">`) y el
pie (`<footer class="site-footer">`) están copiados en cada página. **Si cambias un enlace del menú,
cámbialo en las siete páginas.** En `404.html` las rutas son absolutas (`/obra.html`); en el resto,
relativas (`obra.html`).

## Cómo añadir una obra

1. Prepara la imagen en `.webp`, sin espacios ni acentos: `mi-obra.webp`.
2. Genera tres tamaños en `imagenes/`:
   - `mi-obra-400.webp` (móvil)
   - `mi-obra-800.webp` (fichas y tarjetas)
   - `mi-obra-1400.webp` (visión ampliada)
3. Añade la ficha en `obra.html` copiando un bloque `<article class="obra-fila">` y cambia
   `href`, `src`, `srcset`, `width`, `height`, `alt`, `data-titulo`, `data-tecnica`, `data-medidas`
   y el enlace de WhatsApp.
4. Si quieres que aparezca en la portada, copia un bloque `<a class="obra reveal">` en `index.html`.
5. Actualiza `sitemap.xml` sólo si añades una página nueva (las obras no tienen URL propia).

**Regla importante:** no fuerces `aspect-ratio` ni `object-fit: cover` sobre una obra. El diseño
muestra cada cuadro completo; en la portada se usa `contain` dentro de una caja 4/5 para que las
fichas queden alineadas.

## Tipografías

Dos familias, **las dos alojadas en el propio sitio** (`fuentes/`), declaradas en dos tokens de
`style.css`:

| Token | Familia | Dónde se usa | Pesos |
|---|---|---|---|
| `--fuente-titulo` | **Tilt Neon** | Titulares, nombres de obra, marca y numerales | 400 |
| `--fuente-texto` | **Nata Sans** | Cuerpo, fichas, navegación, botones y etiquetas | 400 · 500 · 600 |

Cambiar de tipografía es tocar esos dos tokens y los `@font-face`. No escribas `font-family` con el
nombre de la familia en un componente: usa el token.

Detalles que conviene no romper:

- **Tilt Neon solo tiene el peso 400.** Los titulares no deben pedir 500 ni 600: el navegador
  fabricaría una negrita falsa. La jerarquía se resuelve con tamaño y color.
- **Tilt Neon tampoco tiene cursiva.** Por eso el énfasis del titular del hero
  (`.hero h1 em`) va solo en color; una cursiva sintética deformaría esta fuente.
- Los `.woff2` están **recortados al juego de caracteres del sitio** (ASCII + Latin-1 + comillas,
  guiones y flechas). Si algún día se añade texto en otro alfabeto, hay que regenerarlos con el
  script de subsetting o volver a la versión completa.
- Tilt Neon es variable en los ejes `XROT`/`YROT` (el "tilt" en 3D). Se usa el instante plano
  (0, 0), que es el que mantiene la lectura cómoda.
- Se precargan `tilt-neon-400.woff2` y `nata-sans-400.woff2`: son las que pintan lo primero.

Peso total de tipografía: **68,5 KB** y **cero peticiones a Google Fonts**. Las licencias están en
`fuentes/OFL-Tilt-Neon.txt` y `fuentes/OFL-Nata-Sans.txt` (ambas SIL Open Font License).

### TT Ramillas no se puede usar aquí

El paquete `tt_ramillas.zip` contiene las versiones **Trial** de TypeType. Su licencia y la nota
del propio autor en DaFont lo dejan claro:

> THIS IS A TRIAL FONT FOR PERSONAL USE ONLY. If you want to use this font in published or
> commercial projects you will have to buy it — [dafont.com/tt-ramillas.font](https://www.dafont.com/tt-ramillas.font)

> Licensee may not embed the Fonts in any products or webpages that are publicly accessible.
> — `TypeType Trial License.pdf`

Una web pública que además promociona encargos no es «personal use», así que **los archivos de
Ramillas no se suben al repositorio**. Si algún día se compra la licencia webfont en
[typetype.org](https://typetype.org/fonts/tt-ramillas), basta con añadir los `.woff2` licenciados,
declarar los `@font-face` y apuntar los dos tokens a Ramillas.

## Imágenes y peso

Las originales pesaban 3,78 MB; ahora la portada carga menos de 0,5 MB. Mantén las miniaturas por
debajo de ~150 KB y las versiones grandes por debajo de ~700 KB.

## Accesibilidad y calidad

- Contraste mínimo 4,5:1 en todo el texto (paleta verificada).
- Navegación completa con teclado; el lightbox gestiona el foco y se cierra con `Esc`.
- Menú móvil con `aria-expanded`, cierre con `Esc` y al pulsar fuera.
- Contenido visible sin JavaScript; el JS sólo añade mejoras.
- Se respeta `prefers-reduced-motion`.

## Analítica

Google Analytics 4 (`G-2WDPK6LZJT`) con IP anonimizada. La información para el visitante está en
`privacidad.html`, enlazada desde el pie.

## Pendiente de contenido

Ver [`CONTENIDO-PENDIENTE.md`](CONTENIDO-PENDIENTE.md): usuario de Instagram, trayectoria, disponibilidad
y precios de las obras, y detalle de las clases.
