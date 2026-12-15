# Informe UX — primera pasada

## Cómo lo enfoqué

Antes de tocar colores, revisé los recorridos reales:

1. Home → Obra → ficha de obra → contacto.
2. Home → Servicios → contacto.
3. Home → Sobre mí.
4. Contacto → WhatsApp/correo.

Busqué fricción, claridad de llamadas a la acción, navegación móvil, accesibilidad y consistencia entre las páginas nuevas y las antiguas.

## Problemas detectados y corregidos

### 1. Las fichas de obra no se podían abrir desde la galería
- El clic en una obra abre el lightbox y no había enlace visible a la ficha.
- Las páginas individuales solo se alcanzaban por SEO o abriendo el enlace en otra pestaña.
- **Corrección:** el lightbox ahora muestra **“Ver ficha de la obra”** y lleva a la página completa.

### 2. “Consultar por esta obra” llevaba a un contacto genérico
- El botón de la ficha no mencionaba la obra.
- **Corrección:** el botón lleva a `contacto.html?obra=Título`.
- En contacto:
  - Aparece un aviso: “Consulta sobre la obra «…»”.
  - Los enlaces de WhatsApp y correo se rellenan con el título de la obra.
  - El enlace del lightbox a WhatsApp ya lo hacía.

### 3. La FAQ no aparecía en los puntos de decisión
- Solo estaba en el pie.
- **Corrección:**
  - Enlace a FAQ en la ficha de obra, junto al botón de consulta.
  - Enlace a FAQ en la sección de preguntas de Servicios.
  - Enlace a FAQ en Contacto.

### 4. Caché de CSS/JS
- Se subió la versión de `style.css` y `script.js` a `20261214c` en todas las páginas para que los cambios se vean sin borrar caché.

## Siguientes pasos de UX/diseño

1. **Home:** jerarquía y selección de obras destacadas; clarificar las tres acciones (ver obra, encargar, clases).
2. **Móvil:** revisar menú, filtros, lightbox, botones y tamaños táctiles.
3. **Accesibilidad:** teclado, foco, contraste y lectores de pantalla.
4. **Galería:** filtros con estado en la URL y una ruta clara a la ficha.
5. **Confianza:** proceso, disponibilidad, testimonios y reseñas (requiere contenido).
6. **Medición:** eventos de clic en “Consultar”, “Ver ficha”, WhatsApp y correo.

## Comprobado

- Las 42 fichas regeneradas con el botón de contacto con obra y el enlace a FAQ.
- `style.css` y `script.js` en versión `c`.
- La FAQ usa la versión `c`.

## Corrección posterior: fichas en toda la galería

- Se detectó que `obra.html` tenía las 42 tarjetas en HTML estático con `href` a la imagen y sin `data-pagina`; el botón “Ver ficha” del lightbox no aparecía ahí.
- Ahora las **42 tarjetas** de la galería:
  - Enlazan a `obras/<slug>.html`.
  - Tienen `data-imagen` (para el lightbox) y `data-pagina` (para “Ver ficha”).
- Las 3 tarjetas de respaldo de la home también apuntan a su ficha.
- Verificado: 42/42 obras con página, 42/42 con botón de contacto que incluye el título, 42/42 con FAQ y relacionadas.

## Refinamiento visual de los dos enlaces

### “Ver ficha de la obra” (lightbox)
- Ahora está dentro de un grupo de acciones centrado junto a “Consultar por WhatsApp”.
- WhatsApp pasa a ser el botón principal (píldora blanca).
- “Ver ficha” es un botón fantasma con borde fino, fondo translúcido, blur y flecha.
- Hover: fondo y borde se iluminan, se eleva 1 px y la flecha se desplaza.
- Se mantiene el foco visible para teclado.

### “¿Dudas antes de escribir? Preguntas frecuentes” (ficha de obra)
- Se convirtió en una píldora de ayuda con:
  - Icono de pregunta en un círculo.
  - Texto “¿Dudas antes de escribir?”.
  - Enlace “Preguntas frecuentes” con flecha.
- Hover: el fondo pasa al azul suave y el borde se tiñe de acento; el enlace se subraya y la flecha avanza.
- En móvil se adapta con radio más suave y permite salto de línea.
- Aplicado a las 42 fichas mediante el generador.

Versión de CSS/JS actualizada a `20261214d`.
