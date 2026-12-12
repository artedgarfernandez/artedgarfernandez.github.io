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

La galería de `obra.html` es una rejilla de tarjetas (`<a class="obra-card">`) dentro de
`<div class="obras">`. Añadir una obra son tres pasos.

**1. Las imágenes.** Genera tres tamaños en `imagenes/`, con un nombre sin espacios ni acentos:

```
mi-obra-400.webp    (móvil)
mi-obra-800.webp    (tarjeta)
mi-obra-1400.webp   (vista ampliada del lightbox)
```

**2. La tarjeta.** Copia un `<a class="obra-card reveal">` existente y cambia `href`, `src`,
`srcset`, `width`/`height` (los de la versión de 800), `alt`, `data-titulo`, `data-tecnica`,
`data-medidas` y `data-categoria`.

`data-categoria` decide en qué filtro cae. Los filtros que existen ahora son `oleo`, `acrilico` y
`dibujo`; si añades otra técnica (por ejemplo pastel), crea su botón en el bloque `.filtros` con
`data-filtro="pastel"` y usa esa misma clave en las tarjetas.

**Una obra con varias imágenes.** Cuando dos o tres fotos son la misma pieza (por ejemplo *Nahiara II*,
que tiene la versión dibujada y una toma más avanzada), se publican como **una sola ficha** con varias
vistas. Se añaden dos atributos a la tarjeta:

```html
data-vistas="nahiara-ii-1-1080.webp|nahiara-ii-2-1080.webp"
data-vistas-mini="nahiara-ii-1-400.webp|nahiara-ii-2-400.webp"
```

La ficha muestra la primera como portada y un aviso con el número de vistas ("2 vistas", "6 vistas");
al abrirla, el lightbox ofrece las miniaturas y el pie indica "Vista 1 de 2". Las flechas siguen saltando entre obras, no entre vistas.

**3. Nada más.** Los contadores de los filtros (`Todas 5`, `Óleo 4`…) y el total (*5 obras*) se
calculan solos desde el HTML, así que no hay que tocarlos. El lightbox también se adapta: recorre
solo las obras visibles con el filtro activo.

Atajo: si prefieres no montar la tarjeta a mano, usa el script
[`alta-obra.py`](../auditoria/alta-obra.py). Rellenas `obras-nuevas.json` con la ruta de cada foto y
sus datos, lo ejecutas, y te deja las tres versiones webp generadas más la tarjeta lista para pegar.

**Reglas que no conviene romper:**

- Nunca fuerces `aspect-ratio` ni `object-fit: cover` sobre una obra. Las tarjetas usan `contain`
  dentro de una caja 4/5: todas miden igual y ninguna se recorta.
- Los textos con medidas usan espacios duros (`37&nbsp;×&nbsp;45&nbsp;cm`) para que no se partan
  en dos líneas.
- Si cambias imágenes que ya existían, sube el `?v=` de las siete páginas.

## Imágenes y peso

## Tipografías

Dos familias, **las dos alojadas en el propio sitio** (`fuentes/`), declaradas en dos tokens de
`style.css`:

| Token | Familia | Dónde se usa | Pesos |
|---|---|---|---|
| `--fuente-titulo` | **Cormorant Garamond** | Titulares, marca, citas y titulos de fila | 400 |
| `--fuente-texto` | **Nata Sans** | Cuerpo, fichas, navegación, botones, etiquetas y numerales | 400 · 500 · 600 |

Cambiar de tipografía es tocar esos dos tokens y los `@font-face`. No escribas `font-family` con el
nombre de la familia en un componente: usa el token.

Detalles que conviene no romper:

- **Solo se carga el peso 400 de Cormorant Garamond.** Los titulares no deben pedir 500 ni 600: el
  navegador fabricaría una negrita falsa. La jerarquía se resuelve con tamaño y color.
- **No se carga la cursiva.** Por eso el énfasis del titular del hero (`.hero h1 em`) va solo en
  color; una cursiva sintética deformaría esta fuente.
- Cormorant Garamond tiene rasgos altos y mucho contraste: los titulares van con interlineado
  1,16–1,22. Bajarlo menos hace que las letras se toquen entre líneas.
- **Los numerales no van en Cormorant Garamond.** Esta fuente usa cifras de estilo antiguo (el 3,
  el 4 y el 9 bajan de la línea), así que los contadores van en Nata Sans con cifras tabulares.
- Cormorant Garamond no trae flechas (`→`, `↑`). No pasa nada: esos glifos salen en Nata Sans, que
  sí las tiene y es la familia del texto donde aparecen.
- Los `.woff2` están **recortados al juego de caracteres del sitio** (ASCII + Latin-1 + comillas,
  guiones y flechas). Si algún día se añade texto en otro alfabeto, hay que regenerarlos con el
  script de subsetting o volver a la versión completa.
- Se precargan `cormorant-garamond-400.woff2` y `nata-sans-400.woff2`: son las que pintan lo primero.

Peso total de tipografía: **69 KB** y **cero peticiones a Google Fonts**. Las licencias están en
`fuentes/OFL-Cormorant-Garamond.txt` y `fuentes/OFL-Nata-Sans.txt` (ambas SIL Open Font License).

## Temas: claro y oscuro

El sitio tiene dos temas y un conmutador en la cabecera. El mecanismo es **uno solo**: el atributo
`data-tema` en `<html>`, con dos valores, `claro` y `oscuro`.

- `style.css` define todos los tokens en `:root` (claro) y **los redefine** en
  `:root[data-tema='oscuro']`. Ningún componente sabe en qué tema está: solo usa tokens.
- Un script en línea en el `<head>` fija el tema **antes de pintar**, leyendo `localStorage` y, si
  no hay elección guardada, `prefers-color-scheme`. Así no hay destello blanco al cargar.
- `script.js` gestiona el botón `.tema-btn`: cambia el atributo, actualiza `aria-pressed`,
  `aria-label` y el `meta theme-color`, y guarda la elección. Si el usuario nunca ha elegido, el
  sitio sigue los cambios del sistema en vivo.
- `color-scheme` va en cada bloque de tokens, para que los controles nativos y las barras se pinten
  acordes.

Al añadir un color nuevo, **declara su token en los dos bloques**. Si solo lo pones en el claro, en
oscuro se quedará con el valor claro y probablemente no cumpla contraste.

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
