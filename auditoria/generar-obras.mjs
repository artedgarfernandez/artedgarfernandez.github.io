import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const dataPath = path.join(ROOT, 'obras-datos.js');
const raw = fs.readFileSync(dataPath, 'utf8');
const start = raw.indexOf('[');
const end = raw.lastIndexOf(']');
if (start < 0 || end < 0) throw new Error('No se pudo leer obras-datos.js');
const obras = JSON.parse(raw.slice(start, end + 1));

const BASE = 'https://artedgarfernandez.github.io';
const HOY = '2026-12-14';

function slugify(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
const usados = new Map();
for (const o of obras) {
  let slug = slugify(o.t);
  if (!slug) slug = 'obra';
  if (usados.has(slug)) {
    const n = usados.get(slug) + 1;
    usados.set(slug, n);
    slug = slug + '-' + n;
  } else {
    usados.set(slug, 1);
  }
  o.slug = slug;
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escXml(s) {
  return esc(s);
}
function medidas(o) {
  const m = /([\d.,]+)\s*[×x]\s*([\d.,]+)/.exec(o.m || '');
  if (!m) return {};
  return { width: m[1].replace(',', '.') + ' cm', height: m[2].replace(',', '.') + ' cm' };
}
function descripcion(o) {
  const med = o.m ? ` ${o.m}.` : '';
  return `${o.t} — ${o.te} de Edgar Fernández.${med} Obra original del portafolio del artista visual figurativo en San Cristóbal, Táchira.`;
}
function artform(o) {
  return o.c === 'dibujo' ? 'Drawing' : 'Painting';
}

const header = `    <a class="skip-link" href="#contenido">Saltar al contenido</a>

    <header class="site-header">
        <div class="cabecera">
            <a class="marca" href="../index.html">
                <span class="marca-nombre">Edgar Fernández</span>
                <span class="marca-sub">Artista visual figurativo</span>
            </a>

            <nav class="nav" id="menu-principal" aria-label="Navegación principal" data-menu>
                <a href="../index.html">Inicio</a>
                <a href="../obra.html" aria-current="page">Obra</a>
                <a href="../sobre-mi.html">Sobre mí</a>
                <a href="../servicios.html">Servicios</a>
                <a href="../contacto.html">Contacto</a>
            </nav>

            <div class="cabecera-der">
                <button class="tema-btn" type="button" data-tema-btn aria-pressed="false" aria-label="Activar modo oscuro">
                    <svg class="icono-luna" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"></path></svg>
                    <svg class="icono-sol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path></svg>
                </button>

                <a class="nav-cta" href="../contacto.html">Encargar obra <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></a>

                <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu-principal"
                        aria-label="Abrir menú" data-menu-btn>
                    <span class="menu-btn-caja" aria-hidden="true"><span></span><span></span></span>
                </button>
            </div>
        </div>
        <span class="progreso" aria-hidden="true"></span>
    </header>`;

const footer = `    <footer class="site-footer">
        <div class="pie-firma">
            <p class="pie-firma-nombre">Edgar Fernández</p>
            <p class="pie-firma-sub">Artista visual figurativo · San Cristóbal, Táchira</p>
        </div>

        <div class="pie">
            <div class="pie-marca">
                <p class="pie-texto">Pinto retratos, figura humana y paisaje desde San Cristóbal, Táchira. Encargos y clases personalizadas.</p>
                <a class="pie-cta" href="../contacto.html">Hablemos de tu proyecto <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></a>
            </div>

            <nav class="pie-col" aria-label="Secciones del sitio">
                <p class="pie-titulo">Explorar</p>
                <ul class="pie-lista">
                    <li><a href="../index.html">Inicio</a></li>
                    <li><a href="../obra.html">Obra</a></li>
                    <li><a href="../sobre-mi.html">Sobre mí</a></li>
                    <li><a href="../servicios.html">Servicios</a></li>
                </ul>
            </nav>

            <div class="pie-col">
                <p class="pie-titulo">Contacto</p>
                <ul class="pie-lista">
                    <li><a href="mailto:Artedgarfernandez@gmail.com">Artedgarfernandez@gmail.com</a></li>
                    <li><a href="tel:+584247818447">+58 424 781 8447</a></li>
                    <li><a href="https://wa.me/584247818447" target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
                </ul>
            </div>
        </div>

        <div class="pie-legal">
            <div class="pie-legal-interior">
                <p>© 2026 Edgar Fernández — Todos los derechos reservados</p>
                <p>Cookies de Google Analytics. <a href="../privacidad.html">Más info</a></p>
                <a class="pie-arriba" href="#top" aria-label="Volver arriba">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 19V5M6 11l6-6 6 6"></path></svg>
                </a>
            </div>
        </div>
    </footer>`;

const temaScript = `    <script>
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
    </script>`;

for (const o of obras) {
  const url = `${BASE}/obras/${o.slug}.html`;
  const img = `${BASE}/imagenes/${o.g}`;
  const img800 = o.s && o.s.length ? `${BASE}/imagenes/${o.s[o.s.length - 1][0]}` : img;
  const dim = medidas(o);
  const desc = descripcion(o);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'VisualArtwork',
    name: o.t,
    description: desc,
    image: img,
    url,
    artform: artform(o),
    artMedium: o.te,
    ...(dim.width ? { width: dim.width, height: dim.height } : {}),
    creator: { '@type': 'Person', name: 'Edgar Fernández', url: BASE + '/' },
    copyrightHolder: { '@type': 'Person', name: 'Edgar Fernández' },
    keywords: [o.t, o.te, 'Edgar Fernández', 'arte figurativo', 'San Cristóbal', 'Venezuela'].join(', ')
  };
  const bread = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: BASE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Obra', item: BASE + '/obra.html' },
      { '@type': 'ListItem', position: 3, name: o.t, item: url }
    ]
  };
  const ldJson = JSON.stringify(ld).replace(/</g, '\\u003c');
  const breadJson = JSON.stringify(bread).replace(/</g, '\\u003c');
  const alt = o.alt || (o.t + ' — ' + o.te);
  const srcset = o.s && o.s.length
    ? o.s.map(p => `../imagenes/${p[0]} ${p[1]}w`).join(', ')
    : '';
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(o.t)} — ${esc(o.te)} | Edgar Fernández</title>
    <meta name="description" content="${esc(desc)}">
    <link rel="canonical" href="${url}">
    <meta name="author" content="Edgar Fernández">
    <meta name="theme-color" content="#ffffff">

    <link rel="icon" href="../favicon.ico" sizes="any">
    <link rel="icon" href="../favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="../apple-touch-icon.png">

    <meta property="og:type" content="article">
    <meta property="og:locale" content="es_VE">
    <meta property="og:site_name" content="Edgar Fernández">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${esc(o.t)} — Edgar Fernández">
    <meta property="og:description" content="${esc(desc)}">
    <meta property="og:image" content="${img}">
    <meta property="og:image:width" content="${o.w || 800}">
    <meta property="og:image:height" content="${o.h || 800}">
    <meta property="og:image:alt" content="${esc(alt)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(o.t)} — Edgar Fernández">
    <meta name="twitter:description" content="${esc(desc)}">
    <meta name="twitter:image" content="${img800}">

${temaScript}

    <link rel="stylesheet" href="../style.css?v=20261214b">
    <script type="application/ld+json">${ldJson}</script>
    <script type="application/ld+json">${breadJson}</script>
</head>
<body id="top">

${header}

    <main id="contenido">
        <section class="seccion">
            <div class="env">
                <nav class="migas" aria-label="Ruta de navegación">
                    <a href="../index.html">Inicio</a><span>/</span>
                    <a href="../obra.html">Obra</a><span>/</span>
                    <span aria-current="page">${esc(o.t)}</span>
                </nav>

                <div class="obra-detalle reveal">
                    <figure class="obra-detalle-figura">
                        <img src="../imagenes/${o.g}"
                             ${srcset ? `srcset="${srcset}" sizes="(max-width: 800px) 100vw, 55vw"` : ''}
                             width="${o.w || 800}" height="${o.h || 800}"
                             alt="${esc(alt)}" fetchpriority="high" decoding="async">
                    </figure>
                    <div class="obra-detalle-info">
                        <p class="eyebrow">Obra original</p>
                        <h1>${esc(o.t)}</h1>
                        <p class="obra-detalle-meta">${esc(o.te)}${o.m ? ' · ' + esc(o.m) : ''}</p>
                        <p class="obra-detalle-desc">${esc(desc)}</p>
                        <div class="obra-detalle-acciones">
                            <a class="btn btn--primario" href="../contacto.html">Consultar por esta obra</a>
                            <a class="btn btn--contorno" href="../obra.html">Volver a la galería</a>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    </main>

${footer}

    <script src="../script.js?v=20261214b"></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, 'obras', o.slug + '.html'), html);
}

fs.writeFileSync(dataPath, 'window.OBRAS = ' + JSON.stringify(obras) + ';\n');

const mainPages = [
  ['/', '1.0'], ['/obra.html', '0.9'], ['/sobre-mi.html', '0.8'],
  ['/servicios.html', '0.8'], ['/contacto.html', '0.7'], ['/privacidad.html', '0.2']
];
let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n';
xml += '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n';
for (const [p, prio] of mainPages) {
  xml += '    <url>\n';
  xml += '        <loc>' + BASE + p + '</loc>\n';
  xml += '        <lastmod>' + HOY + '</lastmod>\n';
  xml += '        <changefreq>monthly</changefreq>\n';
  xml += '        <priority>' + prio + '</priority>\n';
  xml += '    </url>\n';
}
for (const o of obras) {
  const url = BASE + '/obras/' + o.slug + '.html';
  const img = BASE + '/imagenes/' + o.g;
  xml += '    <url>\n';
  xml += '        <loc>' + url + '</loc>\n';
  xml += '        <lastmod>' + HOY + '</lastmod>\n';
  xml += '        <changefreq>yearly</changefreq>\n';
  xml += '        <priority>0.6</priority>\n';
  xml += '        <image:image>\n';
  xml += '            <image:loc>' + escXml(img) + '</image:loc>\n';
  xml += '            <image:title>' + escXml(o.t) + '</image:title>\n';
  xml += '            <image:caption>' + escXml(o.alt || (o.t + ' — ' + o.te)) + '</image:caption>\n';
  xml += '        </image:image>\n';
  xml += '    </url>\n';
}
xml += '</urlset>\n';
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), xml);
console.log('Obras generadas:', obras.length);
