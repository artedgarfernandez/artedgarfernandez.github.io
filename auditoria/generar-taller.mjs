import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, '../nuevas-obras/taller/manifest.json'), 'utf8'));
const obras = JSON.parse(fs.readFileSync(path.join(ROOT, 'obras-datos.js'), 'utf8').replace(/^window\.OBRAS\s*=\s*/, '').replace(/;\s*$/, ''));
const slugs = new Set(obras.map(o => o.slug));
const faq = fs.readFileSync(path.join(ROOT, 'faq.html'), 'utf8');
let header = (faq.match(/<header class="site-header">[\s\S]*?<\/header>/) || [''])[0];
header = header.replace('<a href="taller.html">En el taller</a>', '<a href="taller.html" aria-current="page">En el taller</a>');
const footer = (faq.match(/<footer class="site-footer">[\s\S]*?<\/footer>/) || [''])[0];
if (!header || !footer) throw new Error('No se encontró header/footer de faq.html');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escAttr = esc;
const BASE = 'https://artedgarfernandez.github.io';
const identify = f => execFileSync('magick', ['identify', '-format', '%w %h', f]).toString().trim().split(' ').map(Number);
const cssVer = '20261215h';
const jsVer = '20261215f';

const chapters = [
  { id: 'estudio', numero: '01', title: 'El estudio', desc: 'El espacio donde ocurre todo: la mesa, los cuadernos, los gatos y las paredes que se llenan de obras.', ids: [2, 12, 13, 22, 42] },
  { id: 'pintar', numero: '02', title: 'Pintar', desc: 'Del primer boceto a la última capa: el trabajo lento de dibujar, corregir y volver a mirar.', ids: [1, 4, 5, 6, 7, 9, 14, 19, 20, 21, 24, 25, 26, 27, 29, 31, 32, 33, 34, 35, 36, 37, 39, 41, 43] },
  { id: 'obras', numero: '03', title: 'Las obras salen', desc: 'Cuando la pieza termina, sale del caballete, se enmarca y se encuentra con quien la va a mirar.', ids: [3, 8, 10, 11, 15, 16, 17, 18, 23, 28, 30, 38, 40] }
];
const plates = { estudio: 2, pintar: 25, obras: 23 };
chapters.forEach(c => {
  const plate = plates[c.id];
  if (!plate || !c.ids.includes(plate)) return;
  c.ids = [plate, ...c.ids.filter(x => x !== plate)];
});
const photoById = new Map(manifest.photos.map(p => [parseInt(p.id.split('-')[1], 10), p]));
const ordered = [];
const idChapter = new Map();
chapters.forEach(c => c.ids.forEach(id => {
  const p = photoById.get(id);
  if (!p) throw new Error('Falta la foto ' + id + ' en el capítulo ' + c.id);
  ordered.push(p);
  idChapter.set(id, c);
}));
if (ordered.length !== manifest.photos.length) throw new Error('Capítulos incompletos: ' + ordered.length + ' de ' + manifest.photos.length);
const itemsPorCapitulo = {};
const platesPorCapitulo = {};
chapters.forEach(c => { itemsPorCapitulo[c.id] = []; platesPorCapitulo[c.id] = []; });

const destacadas = new Set([2, 6, 12, 27, 31, 42]);
const pequenas = new Set([4, 9, 14, 24, 33, 36, 43]);
const ldImages = [];
let first = true;
let seq = 0;
for (const p of ordered) {
  const id = parseInt(p.id.split('-')[1], 10);
  const cap = idChapter.get(id);
  const out400 = p.outputs.find(o => o.file.endsWith('-400.webp'));
  const out800 = p.outputs.find(o => o.file.endsWith('-800.webp'));
  const large = p.outputs.find(o => o.file.endsWith('.webp') && !o.file.endsWith('-400.webp') && !o.file.endsWith('-800.webp'));
  const avif = p.outputs.find(o => o.file.endsWith('.avif'));
  if (!out400 || !out800 || !large || !avif) throw new Error('Salidas incompletas en ' + p.id);
  for (const f of [out400.file, out800.file, large.file, avif.file]) {
    if (!fs.existsSync(path.join(ROOT, 'imagenes', f))) throw new Error('Falta imagen ' + f);
  }
  if (p.work && !slugs.has(p.work)) throw new Error('Obra inexistente ' + p.work + ' en ' + p.id);
  const [w, h] = identify(path.join(ROOT, 'imagenes', out800.file));
  const alt = p.caption + '. En el taller de Edgar Fernández.';
  const num = id;
  const numero = String(++seq).padStart(2, '0');
  const figuraClase = 'taller-item' + (destacadas.has(num) ? ' taller-item--destacada' : '') + (pequenas.has(num) ? ' taller-item--pequena' : '');
  const captionHtml = p.work
    ? '<a href="obras/' + p.work + '.html">' + esc(p.caption) + '</a>'
    : esc(p.caption);
  const workAttr = p.work ? escAttr(p.work) : '';
  const esPlaca = cap.ids[0] === id;
  if (esPlaca) {
    const [lw, lh] = identify(path.join(ROOT, 'imagenes', large.file));
    platesPorCapitulo[cap.id].push(
`                <figure class="taller-placa">
                    <a class="taller-foto" href="imagenes/${large.file}" data-grande="imagenes/${large.file}" data-avif="imagenes/${avif.file}" data-caption="${escAttr(p.caption)}" data-num="${numero}" data-work="${workAttr}" aria-label="Ampliar: ${escAttr(p.caption)}">
                        <img src="imagenes/${large.file}" srcset="imagenes/${out400.file} 400w, imagenes/${out800.file} 800w, imagenes/${large.file} ${lw}w" sizes="(max-width: 900px) 100vw, 1180px" width="${lw}" height="${lh}" loading="${first ? 'eager' : 'lazy'}"${first ? ' fetchpriority="high"' : ''} decoding="async" alt="${escAttr(alt)}">
                    </a>
                    <figcaption class="taller-placa-pie"><span class="taller-num">${numero}</span><span class="taller-titulo">${captionHtml}</span></figcaption>
                </figure>`);
  } else {
  itemsPorCapitulo[cap.id].push(
`                <figure class="${figuraClase}">
                    <div class="taller-media">
                        <a class="taller-foto" href="imagenes/${large.file}" data-grande="imagenes/${large.file}" data-avif="imagenes/${avif.file}" data-caption="${escAttr(p.caption)}" data-num="${numero}" data-work="${workAttr}" aria-label="Ampliar: ${escAttr(p.caption)}">
                            <img src="imagenes/${out800.file}" srcset="imagenes/${out400.file} 400w, imagenes/${out800.file} 800w" sizes="(max-width: 620px) 50vw, (max-width: 980px) 33vw, 300px" width="${w}" height="${h}" loading="${first ? 'eager' : 'lazy'}"${first ? ' fetchpriority="high"' : ''} decoding="async" alt="${escAttr(alt)}">
                        </a>
                        <figcaption class="taller-pie"><span class="taller-num">${numero}</span><span class="taller-titulo">${captionHtml}</span></figcaption>
                    </div>
                </figure>`);
  }
  ldImages.push({
    '@type': 'ImageObject',
    contentUrl: BASE + '/imagenes/' + large.file,
    thumbnailUrl: BASE + '/imagenes/' + out800.file,
    name: p.caption,
    caption: p.caption
  });
  first = false;
}

const filtrosHtml = '<div class="taller-indice">\n' +
  '  <p class="taller-indice-titulo">Índice</p>\n' +
  '  <div class="filtros taller-filtros" role="group" aria-label="Filtrar fotografías">\n' +
  '    <button class="filtro taller-filtro is-activo" type="button" data-filtro="todas" aria-pressed="true">Todas <span class="filtro-num">' + manifest.photos.length + '</span></button>\n' +
  chapters.map(c => '    <button class="filtro taller-filtro" type="button" data-filtro="' + c.id + '" aria-pressed="false">' + c.title + ' <span class="filtro-num">' + c.ids.length + '</span></button>').join('\n') +
  '\n  </div>\n' +
  '</div>';
const galeriaHtml = chapters.map(c =>
  '<section class="taller-capitulo" data-capitulo="' + c.id + '">\n' +
  '  <header class="taller-capitulo-cab">\n' +
  '    <div class="taller-capitulo-titular">\n' +
  '      <p class="taller-capitulo-num">' + c.numero + '</p>\n' +
  '      <h2>' + c.title + '</h2>\n' +
  '    </div>\n' +
  '    <div class="taller-capitulo-texto">\n' +
  '      <p class="taller-capitulo-kicker">Capítulo ' + c.numero + '</p>\n' +
  '      <p class="taller-capitulo-desc">' + c.desc + '</p>\n' +
  '    </div>\n' +
  '  </header>\n' +
  '  ' + platesPorCapitulo[c.id].join('\n') + '\n' +
  '  <div class="taller-galeria" aria-label="' + c.title + '">\n' +
  itemsPorCapitulo[c.id].join('\n') + '\n  </div>\n' +
  '</section>').join('\n\n');

const ld = {
  '@context': 'https://schema.org',
  '@type': 'ImageGallery',
  name: 'En el taller — Edgar Fernández',
  description: 'Fotografías del taller de Edgar Fernández: proceso de pintura, bocetos, obras terminadas y el día a día del estudio.',
  url: BASE + '/taller.html',
  creator: { '@type': 'Person', name: 'Edgar Fernández', url: BASE + '/' },
  image: ldImages
};
const bread = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Inicio', item: BASE + '/' },
    { '@type': 'ListItem', position: 2, name: 'En el taller', item: BASE + '/taller.html' }
  ]
};

const html = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>En el taller — Proceso y estudio | Edgar Fernández</title>
    <meta name="description" content="Fotografías del taller de Edgar Fernández: proceso de pintura, bocetos, obras terminadas y el día a día del estudio en San Cristóbal, Táchira.">
    <link rel="canonical" href="${BASE}/taller.html">
    <meta name="author" content="Edgar Fernández">
    <meta name="theme-color" content="#ffffff">
    <link rel="icon" href="favicon.ico" sizes="any">
    <link rel="icon" href="favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="apple-touch-icon.png">

    <meta property="og:type" content="website">
    <meta property="og:locale" content="es_VE">
    <meta property="og:site_name" content="Edgar Fernández">
    <meta property="og:url" content="${BASE}/taller.html">
    <meta property="og:title" content="En el taller — Edgar Fernández">
    <meta property="og:description" content="Proceso, bocetos y vida de estudio: 43 fotografías del taller de Edgar Fernández.">
    <meta property="og:image" content="${BASE}/og-taller.jpg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Edgar Fernández en su taller, con obras en las paredes">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="En el taller — Edgar Fernández">
    <meta name="twitter:description" content="Proceso, bocetos y vida de estudio: 43 fotografías del taller.">
    <meta name="twitter:image" content="${BASE}/og-taller.jpg">

    <script>
        (function () {
            var tema = 'claro';
            try {
                tema = localStorage.getItem('tema') ||
                    (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro');
            } catch (e) { }
            document.documentElement.setAttribute('data-tema', tema);
            var meta = document.querySelector('meta[name="theme-color"]');
            if (meta) meta.setAttribute('content', tema === 'oscuro' ? '#0b0b0b' : '#ffffff');
        })();
    </script>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="preload" href="https://fonts.gstatic.com/s/outfit/v11/QGYsz_wNahGAdqQ43RhVcRLY.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="https://fonts.gstatic.com/s/dmsans/v16/rP2Hp2ywxg089UriCZ2IHTRl3g.woff2" as="font" type="font/woff2" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="style.css?v=20261215h">
    <link rel="stylesheet" href="taller.css?v=${cssVer}">
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-2WDPK6LZJT"></script>
    <script>
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', 'G-2WDPK6LZJT', { anonymize_ip: true });
    </script>
    <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
    <script type="application/ld+json">${JSON.stringify(bread).replace(/</g, '\\u003c')}</script>
</head>
<body id="top">
    <a class="skip-link" href="#contenido">Saltar al contenido</a>

${header}

    <main id="contenido" class="taller-main">
        <section class="seccion taller-intro">
            <div class="env">
                <nav class="migas" aria-label="Ruta de navegación">
                    <a href="index.html">Inicio</a><span>/</span>
                    <span aria-current="page">En el taller</span>
                </nav>

                <div class="seccion-cabecera reveal">
                    <div>
                        <p class="etiqueta">Proceso</p>
                        <h1>En el taller</h1>
                    </div>
                    <div>
                        <p>En el taller es el cuaderno de proceso: el estudio, los bocetos, las obras a medio camino y los días de trabajo. Aquí conviven los pinceles, los cuadernos y los gatos; también las paredes que guardan lo que estoy haciendo.</p>
                        <p class="taller-meta">${manifest.photos.length} fotografías · ${chapters.length} capítulos</p>
                    </div>
                </div>

                ${filtrosHtml}

${galeriaHtml}
            </div>
        </section>

        <div class="env">
            <section class="banda banda--fila reveal" aria-labelledby="banda-taller">
                <div class="banda-texto">
                    <h2 id="banda-taller">¿Quieres ver las obras o encargar una?</h2>
                    <p>Las piezas terminadas están en la galería. Si tienes una idea, escríbeme y la vemos con calma.</p>
                </div>
                <div class="banda-acciones">
                    <a class="btn btn--primario" href="contacto.html">Hablemos</a>
                    <a class="btn btn--contorno" href="obra.html">Ver la obra</a>
                </div>
            </section>
        </div>
    </main>

    <div class="tg-lightbox" id="tgLightbox" role="dialog" aria-modal="true" aria-label="Foto ampliada" aria-hidden="true">
        <button class="tg-btn tg-zoom" id="tgZoom" type="button" aria-label="Ampliar imagen" aria-pressed="false">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5"></circle><path d="m16 16 4.5 4.5"></path><path d="M11 8.5v5M8.5 11h5"></path></svg>
        </button>
        <button class="tg-btn tg-cerrar" id="tgCerrar" type="button" aria-label="Cerrar (Esc)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"></path></svg>
        </button>
        <button class="tg-btn tg-prev" id="tgPrev" type="button" aria-label="Foto anterior">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7"></path></svg>
        </button>
        <button class="tg-btn tg-next" id="tgNext" type="button" aria-label="Foto siguiente">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7"></path></svg>
        </button>
        <figure class="tg-figura">
            <img id="tgImg" alt="">
            <figcaption class="tg-pie"><span id="tgCaption" aria-live="polite"></span><a id="tgObra" class="tg-obra" hidden>Ver la obra</a></figcaption>
        </figure>
        <span class="tg-contador" id="tgContador" aria-live="polite"></span>
    </div>

${footer}

    <script src="script.js?v=20261215c"></script>
    <script src="taller.js?v=${jsVer}"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'taller.html'), html);
console.log('taller.html generado con', manifest.photos.length, 'fotografías');
