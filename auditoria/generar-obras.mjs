import fs from 'node:fs';
import path from 'node:path';
import { generarHistoria, temaPara } from './historias.mjs';
import { generarOGGenerales } from './og-generales.mjs';

let sharp = null;
try {
  const moduloSharp = await import('sharp');
  sharp = moduloSharp.default || moduloSharp;
} catch (e) {
  console.warn('sharp no disponible: no se generarán imágenes Open Graph.');
}

const ROOT = process.cwd();
const dataPath = path.join(ROOT, 'obras-datos.js');
const raw = fs.readFileSync(dataPath, 'utf8');
const start = raw.indexOf('[');
const end = raw.lastIndexOf(']');
if (start < 0 || end < 0) throw new Error('No se pudo leer obras-datos.js');
const obras = JSON.parse(raw.slice(start, end + 1));
const diarioRaw = fs.readFileSync(path.join(ROOT, 'diario-datos.js'), 'utf8');
const diario = JSON.parse(diarioRaw.slice(diarioRaw.indexOf('{'), diarioRaw.lastIndexOf('}') + 1));

const BASE = 'https://artedgarfernandez.github.io';
const HOY = '2026-12-18';
const dimCache = new Map();
function dims(file) {
  if (!dimCache.has(file)) {
    const buf = fs.readFileSync(path.join(ROOT, 'imagenes', file));
    if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
      throw new Error('No es WebP: ' + file);
    }
    const chunk = buf.toString('ascii', 12, 16);
    let w, h;
    if (chunk === 'VP8X') {
      w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    } else if (chunk === 'VP8L') {
      const bits = buf.readUInt32LE(21);
      w = 1 + (bits & 0x3fff);
      h = 1 + ((bits >> 14) & 0x3fff);
    } else if (chunk === 'VP8 ') {
      if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) {
        throw new Error('Cabecera VP8 inválida: ' + file);
      }
      w = buf.readUInt16LE(26) & 0x3fff;
      h = buf.readUInt16LE(28) & 0x3fff;
    } else {
      throw new Error('Formato WebP no soportado (' + chunk + '): ' + file);
    }
    dimCache.set(file, [w, h]);
  }
  return dimCache.get(file);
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

function sincronizarObraHtml() {
  const file = path.join(ROOT, 'obra.html');
  if (!fs.existsSync(file)) return;
  let html = fs.readFileSync(file, 'utf8');

  html = html.replace(/(style\.css\?v=)[^"']+/g, '$120261217p').replace(/(script\.js\?v=)[^"']+/g, '$120261217p');
  const conteoCategoria = new Map();
  const etiquetasCategoria = new Map();
  for (const o of obras) {
    if (!o.c) continue;
    conteoCategoria.set(o.c, (conteoCategoria.get(o.c) || 0) + 1);
    if (!etiquetasCategoria.has(o.c)) {
      const conocidas = { oleo: 'Óleo', acrilico: 'Acrílico', dibujo: 'Dibujo' };
      const etiqueta = (o.cl && String(o.cl).trim()) || conocidas[o.c] || String(o.c).split('-').filter(Boolean).map(function (p) { return p.charAt(0).toUpperCase() + p.slice(1); }).join(' ');
      etiquetasCategoria.set(o.c, etiqueta);
    }
  }
  const baseCategorias = ['oleo', 'acrilico', 'dibujo'];
  const categoriasOrden = baseCategorias.filter(function (c) { return conteoCategoria.has(c); })
    .concat(Array.from(conteoCategoria.keys()).filter(function (c) { return !baseCategorias.includes(c); }));
  const botonesFiltro = ['todas'].concat(categoriasOrden).map(function (c) {
    const activo = c === 'todas';
    const etiqueta = activo ? 'Todas' : (etiquetasCategoria.get(c) || c);
    const num = activo ? obras.length : (conteoCategoria.get(c) || 0);
    return '<button class="filtro' + (activo ? ' is-activo' : '') + '" type="button"\n' +
      '                            data-filtro="' + esc(c) + '" aria-pressed="' + (activo ? 'true' : 'false') + '">\n' +
      '                        ' + esc(etiqueta) + ' <span class="filtro-num">' + num + '</span>\n' +
      '                    </button>';
  }).join('\n                    ');
  html = html.replace(/<div class="filtros" role="group" aria-label="Filtrar por técnica">[\s\S]*?<\/div>/, '<div class="filtros" role="group" aria-label="Filtrar por técnica">\n                    ' + botonesFiltro + '\n                    </div>');
  html = html.replace(/(<p class="obras-cuenta"[^>]*>)\d+ obras(<\/p>)/, '$1' + obras.length + ' obras$2');
  const descObra = obras.length + ' obras originales: dibujos a grafito, claroscuros, autorretratos, retratos y pinturas al óleo y acrílico.';
  html = html.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(descObra) + '">');
  html = html.replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(descObra) + '">');
  html = html.replace(/<meta name="twitter:description" content="[^"]*">/, '<meta name="twitter:description" content="' + esc(descObra) + '">');
  if (!/property="og:image:type"/.test(html)) {
    html = html.replace(/(<meta property="og:image" content="[^"]*">\n)/, '$1    <meta property="og:image:type" content="image/jpeg">\n');
  }
  html = html.replace(/<meta property="og:image:alt" content="[^"]*">/, '<meta property="og:image:alt" content="Obras originales de Edgar Fernández">');
  html = html.replace(/<meta name="twitter:image:alt" content="[^"]*">/, '<meta name="twitter:image:alt" content="Obras originales de Edgar Fernández">');

  const tarjetas = obras.map(function (o) {
    const s400 = (o.s && o.s[0] && o.s[0][0]) || o.g;
    const s800 = (o.s && o.s[1] && o.s[1][0]) || s400;
    const medidasAttr = o.m ? esc(o.m).replace(/ /g, '&nbsp;') : '';
    const alt = esc(o.alt || (o.t + ' — ' + o.te));
    const aria = esc(o.t) + ' — ' + esc(o.te) + (o.m ? ', ' + esc(o.m) : '');
    const nVistas = (o.v && o.v.length > 1) ? o.v.length : 0;
    const vistas = nVistas ? '\n                   data-vistas="' + esc(o.v.join('|')) + '" data-vistas-mini="' + esc((o.vm || []).join('|')) + '"' : '';
    const badge = nVistas ? '\n                        <span class="obra-card-vistas">' + nVistas + ' vistas</span>' : '';
    return '<a class="obra-card" href="obras/' + o.slug + '.html" data-imagen="imagenes/' + esc(o.g) + '" data-pagina="obras/' + o.slug + '.html"\n' +
      '                   data-obra data-categoria="' + esc(o.c) + '"' + vistas + '\n' +
      '                   data-titulo="' + esc(o.t) + '" data-tecnica="' + esc(o.te) + '" data-medidas="' + medidasAttr + '"\n' +
      '                   aria-label="' + aria + '">\n' +
      '                    <span class="obra-card-figura">\n' +
      '                        <img src="imagenes/' + esc(s800) + '"\n' +
      '                             srcset="imagenes/' + esc(s400) + ' 400w, imagenes/' + esc(s800) + ' 800w"\n' +
      '                             sizes="(max-width: 620px) 92vw, (max-width: 980px) 45vw, 300px"\n' +
      '                             width="' + (o.w || 800) + '" height="' + (o.h || 800) + '" loading="lazy" decoding="async"\n' +
      '                             alt="' + alt + '">\n' +
      '                        <span class="obra-card-velo" aria-hidden="true">\n' +
      '                            <span class="obra-card-velo-titulo">' + esc(o.t) + '</span>\n' +
      '                            <span class="obra-card-velo-meta">' + esc(o.te) + (medidasAttr ? ' · ' + medidasAttr : '') + '</span>\n' +
      '                        </span>' + badge + '\n' +
      '                    </span>\n' +
      '                </a>';
  }).join('\n                ');

  const inicio = html.indexOf('<div class="obras" id="obras">');
  const cierre = inicio >= 0 ? html.indexOf('</div>', inicio) : -1;
  if (inicio >= 0 && cierre > inicio) {
    html = html.slice(0, inicio) + '<div class="obras" id="obras">\n                ' + tarjetas + '\n                ' + html.slice(cierre);
  }

  html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, function (todo, abre, cuerpo, cierraTag) {
    try {
      const j = JSON.parse(cuerpo);
      if (j['@type'] === 'CollectionPage') {
        j.hasPart = obras.map(function (o) {
          const d = medidas(o);
          const img = (o.s && o.s.length) ? o.s[o.s.length - 1][0] : o.g;
          return Object.assign(
            { '@type': 'VisualArtwork', name: o.t, artform: artform(o), artMedium: o.te },
            d.width ? { width: d.width, height: d.height } : {},
            { image: BASE + '/imagenes/' + img }
          );
        });
        return abre + JSON.stringify(j) + cierraTag;
      }
    } catch (e) { }
    return todo;
  });

  fs.writeFileSync(file, html);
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
                <a href="../diario.html">Diario de Taller</a>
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
                    <li><a href="../diario.html">Diario de Taller</a></li>
                </ul>
            </nav>

            <div class="pie-col">
                <p class="pie-titulo">Contacto</p>
                <ul class="pie-lista">
                    <li><a href="mailto:Artedgarfernandez@gmail.com">Artedgarfernandez@gmail.com</a></li>
                    <li><a href="tel:+584247818447">+58 424 781 8447</a></li>
                </ul>
            </div>
        </div>

        <div class="pie-legal">
            <div class="pie-legal-interior">
                <p>© 2026 Edgar Fernández — Todos los derechos reservados</p>
                <p>Cookies de Google Analytics. <a href="../privacidad.html">Más info</a></p>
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

function ogFileName(slug) {
  return 'og-obra-' + slug + '.jpg';
}

function partirTexto(texto, maxChars, maxLineas) {
  const palabras = String(texto || '').trim().split(/\s+/).filter(Boolean);
  const lineas = [];
  let actual = '';
  for (const palabra of palabras) {
    const prueba = actual ? actual + ' ' + palabra : palabra;
    if (prueba.length > maxChars && actual) {
      lineas.push(actual);
      actual = palabra;
    } else {
      actual = prueba;
    }
  }
  if (actual) lineas.push(actual);
  if (lineas.length > maxLineas) {
    const recorte = lineas.slice(0, maxLineas);
    recorte[maxLineas - 1] = recorte[maxLineas - 1].replace(/\s+\S*$/, '') + '…';
    return recorte;
  }
  return lineas;
}

async function generarOGObras() {
  if (!sharp) return;
  for (const o of obras) {
    const coverFile = o.s && o.s.length ? o.s[o.s.length - 1][0] : o.g;
    const coverPath = path.join(ROOT, 'imagenes', coverFile);
    if (!fs.existsSync(coverPath)) {
      console.warn('Sin portada para OG:', o.slug);
      continue;
    }
    try {
      const claro = temaPara(o.slug) === 'claro';
      const fondo = claro
        ? await sharp(coverPath).rotate().resize({ width: 1200, height: 630, fit: 'cover' }).blur(42).modulate({ brightness: 1.25, saturation: 0.78 }).toBuffer()
        : await sharp(coverPath).rotate().resize({ width: 1200, height: 630, fit: 'cover' }).blur(26).modulate({ brightness: 0.42, saturation: 1.12 }).jpeg({ quality: 82 }).toBuffer();
      const arte = await sharp(coverPath)
        .rotate()
        .resize({ width: 480, height: 490, fit: 'inside', withoutEnlargement: false })
        .jpeg({ quality: 90 })
        .toBuffer();
      const metaArte = await sharp(arte).metadata();
      const ancho = metaArte.width || 400;
      const alto = metaArte.height || 490;
      const left = Math.round(70 + (480 - ancho) / 2);
      const top = Math.round(70 + (490 - alto) / 2);
      const mascara = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + ancho + '" height="' + alto + '"><rect width="' + ancho + '" height="' + alto + '" rx="12" fill="#fff"/></svg>');
      const arteRedondeado = await sharp(arte).composite([{ input: mascara, blend: 'dest-in' }]).png().toBuffer();

      const lineas = partirTexto(o.t, 20, 3);
      const tituloSize = lineas.length >= 3 ? 44 : 50;
      const lineHeight = Math.round(tituloSize * 1.18);
      const tituloY = 215;
      const tspans = lineas.map(function (linea, i) {
        return '<tspan x="640" dy="' + (i === 0 ? 0 : lineHeight) + '">' + escXml(linea) + '</tspan>';
      }).join('');
      const finTitulo = tituloY + (lineas.length - 1) * lineHeight;
      const tecY = finTitulo + 58;
      const medY = tecY + 40;

      const c = claro ? {
        tinta: '#101010', suave: '#555555', apagado: '#6e6e6e', acento: '#004d91',
        card: '#ffffff', stroke: '#111111', opacity: '0.16', sombra: '0.13', linea: '#111111', lineaOp: '0.16'
      } : {
        tinta: '#f4f4f4', suave: '#c9c9c9', apagado: '#9aa4b2', acento: '#9ec6ea',
        card: '#141414', stroke: '#ffffff', opacity: '0.22', sombra: '0', linea: '#ffffff', lineaOp: '0.16'
      };
      const velo = claro
        ? '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfaf7" stop-opacity="0.96"/><stop offset="0.5" stop-color="#f2f0ea" stop-opacity="0.84"/><stop offset="1" stop-color="#f8f7f3" stop-opacity="0.98"/></linearGradient></defs><rect width="1200" height="630" fill="url(#p)"/></svg>'
        : '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#050505" stop-opacity="0.90"/><stop offset="0.45" stop-color="#050505" stop-opacity="0.42"/><stop offset="1" stop-color="#050505" stop-opacity="0.92"/></linearGradient></defs><rect width="1200" height="630" fill="url(#d)"/></svg>';

      const pillW = 196;
      const pillX = 1130 - pillW;
      const baseSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">' +
        (claro ? '<rect x="48" y="64" width="540" height="530" rx="18" fill="#111111" opacity="0.13"/>' : '') +
        '<rect x="40" y="50" width="540" height="530" rx="18" fill="' + c.card + '" stroke="' + c.stroke + '" stroke-opacity="' + c.opacity + '" stroke-width="1.5"/>' +
        '<rect x="52" y="62" width="516" height="506" rx="12" fill="none" stroke="' + c.stroke + '" stroke-opacity="0.08" stroke-width="1"/>' +
        '<line x1="640" y1="88" x2="680" y2="88" stroke="' + c.acento + '" stroke-width="3" stroke-linecap="round"/>' +
        '</svg>';
      const textSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">' +
        '<text x="694" y="95" fill="' + c.tinta + '" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="700" letter-spacing="3.5">EDGAR FERNÁNDEZ</text>' +
        '<rect x="' + pillX + '" y="74" width="' + pillW + '" height="36" rx="18" fill="' + c.acento + '"/>' +
        '<text x="' + (pillX + pillW / 2) + '" y="98" text-anchor="middle" fill="' + (claro ? '#ffffff' : '#0b0b0b') + '" font-family="Arial, Helvetica, sans-serif" font-size="12.5" font-weight="700" letter-spacing="2">OBRA ORIGINAL</text>' +
        '<text x="640" y="' + tituloY + '" fill="' + c.tinta + '" font-family="Arial, Helvetica, sans-serif" font-size="' + tituloSize + '" font-weight="700">' + tspans + '</text>' +
        '<text x="640" y="' + tecY + '" fill="' + c.suave + '" font-family="Arial, Helvetica, sans-serif" font-size="24">' + escXml(o.te || '') + '</text>' +
        (o.m ? '<text x="640" y="' + medY + '" fill="' + c.apagado + '" font-family="Arial, Helvetica, sans-serif" font-size="20">' + escXml(o.m) + '</text>' : '') +
        '<line x1="640" y1="540" x2="1140" y2="540" stroke="' + c.linea + '" stroke-opacity="' + c.lineaOp + '" stroke-width="1"/>' +
        '<text x="640" y="580" fill="' + c.apagado + '" font-family="Arial, Helvetica, sans-serif" font-size="18" letter-spacing="1">artedgarfernandez.github.io</text>' +
        '<text x="1140" y="580" text-anchor="end" fill="' + c.apagado + '" font-family="Arial, Helvetica, sans-serif" font-size="12" font-weight="700" letter-spacing="2">ARTE FIGURATIVO</text>' +
        '</svg>';

      await sharp(fondo)
        .composite([
          { input: Buffer.from(velo) },
          { input: Buffer.from(baseSvg) },
          { input: arteRedondeado, left: left, top: top },
          { input: Buffer.from(textSvg) }
        ])
        .jpeg({ quality: 86, mozjpeg: true })
        .toFile(path.join(ROOT, 'imagenes', ogFileName(o.slug)));
    } catch (e) {
      console.warn('No se pudo generar OG para', o.slug, e && e.message ? e.message : e);
    }
  }
  console.log('Imágenes OG de obras generadas:', obras.length);
}

function storyFileName(slug) {
  return 'story-obra-' + slug + '.jpg';
}

async function generarHistoriasObras() {
  if (!sharp) return;
  let claras = 0;
  let oscuras = 0;
  for (const o of obras) {
    const coverFile = o.s && o.s.length ? o.s[o.s.length - 1][0] : o.g;
    const coverPath = path.join(ROOT, 'imagenes', coverFile);
    if (!fs.existsSync(coverPath)) continue;
    try {
      const tema = await generarHistoria({
        sharp: sharp,
        coverPath: coverPath,
        outPath: path.join(ROOT, 'imagenes', storyFileName(o.slug)),
        titulo: o.t,
        etiqueta: o.te || '',
        meta: o.m || '',
        tipo: 'obra',
        slug: o.slug
      });
      if (tema === 'claro') claras++; else oscuras++;
    } catch (e) {
      console.warn('No se pudo generar historia para', o.slug, e && e.message ? e.message : e);
    }
  }
  console.log('Historias IG de obras generadas:', obras.length, '· claras:', claras, '· oscuras:', oscuras);
}

await generarOGObras();
await generarHistoriasObras();
await generarOGGenerales({ sharp, root: ROOT, obras, diario });

for (const o of obras) {
  const url = `${BASE}/obras/${o.slug}.html`;
  const img = `${BASE}/imagenes/${o.g}`;
  const img800 = o.s && o.s.length ? `${BASE}/imagenes/${o.s[o.s.length - 1][0]}` : img;
  const ogUrl = `${BASE}/imagenes/${ogFileName(o.slug)}`;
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
  const local800 = o.s && o.s.length ? o.s[o.s.length - 1][0] : o.g;
  const porCategoria = obras.filter(function (x) { return x.slug !== o.slug && x.c === o.c; });
  const otras = obras.filter(function (x) { return x.slug !== o.slug && x.c !== o.c; });
  const relacionadas = porCategoria.slice(0, 8).concat(otras).slice(0, 15);
  const relHtml = relacionadas.map(function (r) {
    const mini = r.s && r.s.length ? r.s[0][0] : r.g;
    const mini2 = r.s && r.s.length > 1 ? r.s[1][0] : null;
    const rset = mini2 ? `../imagenes/${mini} 400w, ../imagenes/${mini2} 800w` : '';
    return '<a class="obra-relacionada" href="' + r.slug + '.html">' +
      '<img src="../imagenes/' + mini + '"' + (rset ? ' srcset="' + rset + '" sizes="(max-width: 800px) 42vw, 210px"' : '') +
      ' width="' + (r.w || 800) + '" height="' + (r.h || 800) + '" alt="' + esc(r.alt || (r.t + ' — ' + r.te)) + '" loading="lazy" decoding="async">' +
      '<span>' + esc(r.t) + '</span><small>' + esc(r.te) + '</small></a>';
  }).join('');
  const vistas = (o.v && o.v.length > 1 ? o.v : []).map(function (file, i) {
    if (!fs.existsSync(path.join(ROOT, 'imagenes', file))) throw new Error('Falta vista ' + file);
    const mini = o.vm && o.vm[i] ? o.vm[i] : file;
    const [vw, vh] = dims(file);
    return { file, mini, w: vw, h: vh };
  });
  const vistasHtml = vistas.length ? `
                        <div class="obra-vistas" data-obra-vistas>
                            <p class="obra-vistas-cab"><span>Vistas de la obra</span><span data-obra-vistas-contador aria-live="polite">1 / ${vistas.length}</span></p>
                            <div class="obra-vistas-grid" role="group" aria-label="Elige una vista de la obra">
${vistas.map(function (v, i) { return '                                <button type="button" class="obra-vista' + (i === 0 ? ' is-active' : '') + '" data-vista-src="../imagenes/' + v.file + '" data-vista-w="' + v.w + '" data-vista-h="' + v.h + '" data-vista-alt="' + esc(alt) + '" aria-label="Ver vista ' + (i + 1) + ' de ' + vistas.length + ': ' + esc(alt) + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '">' +
                                '<img src="../imagenes/' + v.mini + '" width="' + v.w + '" height="' + v.h + '" loading="lazy" decoding="async" alt="">' +
                                '</button>'; }).join('\n')}
                            </div>
                        </div>` : '';
  const srcset = o.s && o.s.length
    ? o.s.map(p => `../imagenes/${p[0]} ${p[1]}w`).join(', ')
    : '';
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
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
    <meta property="og:image" content="${ogUrl}">
    <meta property="og:image:type" content="image/jpeg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${esc(o.t)} — ${esc(o.te)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(o.t)} — Edgar Fernández">
    <meta name="twitter:description" content="${esc(desc)}">
    <meta name="twitter:image" content="${ogUrl}">

${temaScript}

    <link rel="preload" href="../fonts/outfit.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="../fonts/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" as="image" href="../imagenes/${local800}"
          ${srcset ? `imagesrcset="${srcset}"` : ''} imagesizes="(max-width: 800px) 100vw, 55vw" fetchpriority="high">
    <link rel="stylesheet" href="../style.css?v=20261217w">
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-2WDPK6LZJT"></script>
    <script>
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', 'G-2WDPK6LZJT', { anonymize_ip: true });
    </script>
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
                    <div class="obra-detalle-media">
                        <figure class="obra-detalle-figura">
                            <img data-obra-principal src="../imagenes/${local800}"
                                 ${srcset ? `srcset="${srcset}" sizes="(max-width: 800px) 100vw, 55vw"` : ''}
                                 width="${o.w || 800}" height="${o.h || 800}"
                                 alt="${esc(alt)}" fetchpriority="high" decoding="async">
                        </figure>
${vistasHtml}
                    </div>
                    <div class="obra-detalle-info">
                        <p class="eyebrow">Obra original</p>
                        <h1>${esc(o.t)}</h1>
                        <p class="obra-detalle-meta">${esc(o.te)}${o.m ? ' · ' + esc(o.m) : ''}</p>
                        <p class="obra-detalle-desc">${esc(desc)}</p>
                        <div class="obra-detalle-acciones">
                            <a class="btn btn--primario btn--consultar" href="../contacto.html?obra=${encodeURIComponent(o.t)}" aria-label="Consultar por esta obra" title="Consultar por esta obra"><span class="btn-consultar-icono" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z"></path></svg></span><span class="btn-consultar-texto">Consultar por esta obra</span></a>
                            <button class="btn btn--contorno btn--compartir" type="button" data-compartir aria-label="Compartir" title="Compartir" data-share-title="${esc(o.t)} — Edgar Fernández" data-share-text="${esc(o.t)} — ${esc(o.te)}${o.m ? ' · ' + esc(o.m) : ''}" data-story-image="../imagenes/${storyFileName(o.slug)}?v=4"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="M8.6 10.7l6.8-4.1M8.6 13.3l6.8 4.1"></path></svg></button>
                            <a class="btn btn--contorno btn--volver" href="../obra.html" aria-label="Volver a la galería" title="Volver a la galería"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M19 12H5M11 6l-6 6 6 6"></path></svg></a>
                        </div>
                        <p class="obra-detalle-ayuda">
                            <span class="obra-detalle-ayuda-icono" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"></circle><path d="M9.6 9.3a2.5 2.5 0 1 1 4.1 1.9c-.9.7-1.7 1.1-1.7 2.4"></path><path d="M12 17h.01"></path></svg></span>
                            <span class="obra-detalle-ayuda-texto">¿Dudas antes de escribir?</span>
                            <a href="../faq.html">Preguntas frecuentes <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></a>
                        </p>
                    </div>
                </div>

                ${relHtml ? '<section class="obras-relacionadas"><h2>Otras obras</h2><div class="carrusel"><div class="carrusel-pista" data-carrusel tabindex="0" role="group" aria-label="Otras obras. Desplázate en horizontal para ver más.">' + relHtml + '</div></div></section>' : ''}
            </div>
        </section>
    </main>

${footer}

    <script src="../lqip.js?v=20261219e"></script>

    <script src="../script.js?v=20261217j"></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, 'obras', o.slug + '.html'), html);
}

sincronizarObraHtml();
fs.writeFileSync(dataPath, 'window.OBRAS = ' + JSON.stringify(obras) + ';\n');

const faqs = [
  { q: '¿Cómo encargo una obra?', a: 'Escríbeme desde la página de contacto o por WhatsApp con la idea, las medidas aproximadas y el plazo. Te propongo una solución y un presupuesto; el trabajo empieza cuando apruebas la propuesta.' },
  { q: '¿Cuánto tarda un encargo?', a: 'Depende del formato y la técnica. Un retrato puede llevar varias semanas. El plazo se acuerda antes de empezar y se ajusta al calendario del taller.' },
  { q: '¿Qué técnicas utilizas?', a: 'Trabajo óleo, acrílico, grafito y carboncillo, además de técnicas mixtas. La técnica se elige según la obra y el resultado que buscas.' },
  { q: '¿Las obras son originales?', a: 'Sí. Cada pieza es una obra original y firmada. No vendo copias de una obra original salvo que se acuerde expresamente una edición.' },
  { q: '¿Haces envíos?', a: 'Se pueden coordinar envíos nacionales e internacionales. El embalaje y el coste dependen del tamaño de la obra y del destino; se cotiza antes de enviar.' },
  { q: '¿Das clases de dibujo y pintura?', a: 'Sí, doy clases personalizadas de dibujo y pintura figurativa en San Cristóbal, Táchira. Escríbeme para consultar disponibilidad y horarios.' },
  { q: '¿Cómo se paga un encargo?', a: 'Se acuerda un anticipo para reservar el trabajo y el resto al finalizar o entregar la obra. El medio de pago se define al confirmar el encargo.' },
  { q: '¿Puedo ver la obra antes de comprarla?', a: 'Sí, en San Cristóbal con cita previa. Si estás fuera, te envío fotografías, detalles de textura y medidas antes de decidir.' }
];
const faqLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map(function (f) {
    return { '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } };
  })
};
const headerFaq = header.replace(/\.\.\//g, '').replace(' aria-current="page"', '');
const footerFaq = footer.replace(/\.\.\//g, '');
const faqHtml = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>Preguntas frecuentes — Encargos y clases | Edgar Fernández</title>
    <meta name="description" content="Preguntas frecuentes sobre encargos de retratos, obras originales, envíos, clases de dibujo y pintura y formas de pago.">
    <link rel="canonical" href="${BASE}/faq.html">
    <meta name="author" content="Edgar Fernández">
    <meta name="theme-color" content="#ffffff">
    <link rel="icon" href="favicon.ico" sizes="any">
    <link rel="icon" href="favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="apple-touch-icon.png">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="es_VE">
    <meta property="og:site_name" content="Edgar Fernández">
    <meta property="og:url" content="${BASE}/faq.html">
    <meta property="og:title" content="Preguntas frecuentes — Edgar Fernández">
    <meta property="og:description" content="Encargos, obras originales, envíos, clases y pagos: respuestas claras antes de empezar.">
    <meta property="og:image" content="${BASE}/og-faq.jpg">
    <meta property="og:image:type" content="image/jpeg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Preguntas frecuentes de Edgar Fernández">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="Preguntas frecuentes — Edgar Fernández">
    <meta name="twitter:description" content="Encargos, obras originales, envíos, clases y pagos.">
    <meta name="twitter:image" content="${BASE}/og-faq.jpg">

${temaScript}

    <link rel="preload" href="fonts/outfit.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="fonts/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="style.css?v=20261217w">
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-2WDPK6LZJT"></script>
    <script>
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', 'G-2WDPK6LZJT', { anonymize_ip: true });
    </script>
    <script type="application/ld+json">${JSON.stringify(faqLd).replace(/</g, '\u003c')}</script>
</head>
<body id="top">
${headerFaq}
    <main id="contenido">
        <section class="seccion">
            <div class="env">
                <nav class="migas" aria-label="Ruta de navegación">
                    <a href="index.html">Inicio</a><span>/</span><span aria-current="page">Preguntas frecuentes</span>
                </nav>
                <div class="seccion-cabecera">
                    <p class="eyebrow">Ayuda</p>
                    <h1>Preguntas frecuentes</h1>
                    <p>Lo que suele preguntarse antes de encargar una obra o empezar clases.</p>
                </div>
                <div class="faq-herramientas" role="search">
                    <input id="faqBuscar" class="faq-buscar" type="search" placeholder="Buscar en las preguntas…" aria-label="Buscar preguntas frecuentes" autocomplete="off" data-faq-buscar>
                    <button class="btn btn--contorno faq-accion" type="button" data-faq-abrir>Expandir todo</button>
                    <button class="btn btn--contorno faq-accion" type="button" data-faq-cerrar>Cerrar todo</button>
                </div>
                <p class="faq-contador" data-faq-contador aria-live="polite">${faqs.length} preguntas</p>
                <div class="faq-lista">
${faqs.map(function (f) { return '<details class="faq-item"><summary>' + f.q + '</summary><div class="faq-respuesta"><p>' + f.a + '</p></div></details>'; }).join('\n')}
                </div>
                <p class="faq-vacio" data-faq-vacio hidden>No hay preguntas que coincidan con tu búsqueda.</p>
                <p class="faq-cta">¿No encuentras tu respuesta? <a class="enlace-flecha" href="contacto.html">Escríbeme &rarr;</a></p>
            </div>
        </section>
    </main>
${footerFaq}
    <script src="lqip.js?v=20261219e"></script>
    <script src="script.js?v=20261217j"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'faq.html'), faqHtml);

const mainPages = [
  ['/', '1.0'], ['/obra.html', '0.9'], ['/sobre-mi.html', '0.8'],
  ['/servicios.html', '0.8'], ['/faq.html', '0.7'], ['/diario.html', '0.8'], ['/contacto.html', '0.7'], ['/privacidad.html', '0.2']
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
for (const p of diario.posts) {
  xml += '    <url>\n';
  xml += '        <loc>' + BASE + '/diario/' + p.slug + '.html</loc>\n';
  xml += '        <lastmod>' + HOY + '</lastmod>\n';
  xml += '        <changefreq>monthly</changefreq>\n';
  xml += '        <priority>0.6</priority>\n';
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
