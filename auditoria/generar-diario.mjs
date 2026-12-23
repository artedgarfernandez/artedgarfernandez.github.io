import fs from 'node:fs';
import path from 'node:path';
import { generarHistoria, temaPara } from './historias.mjs';

let sharp = null;
try {
  const moduloSharp = await import('sharp');
  sharp = moduloSharp.default || moduloSharp;
} catch (e) {
  console.warn('sharp no disponible: no se generarán historias del Diario.');
}

const ROOT = process.cwd();
const BASE = 'https://artedgarfernandez.github.io';
const STYLE_VER = '20261217y';
const TALLER_CSS_VER = '20261215ad';
const SCRIPT_VER = '20261217t';
const TALLER_JS_VER = '20261215l';

const manifestPath = fs.existsSync(path.join(ROOT, 'auditoria/taller-manifest.json')) ? path.join(ROOT, 'auditoria/taller-manifest.json') : path.join(ROOT, '../nuevas-obras/taller/manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const rawDiario = fs.readFileSync(path.join(ROOT, 'diario-datos.js'), 'utf8');
const diario = JSON.parse(rawDiario.slice(rawDiario.indexOf('{'), rawDiario.lastIndexOf('}') + 1));
const rawObras = fs.readFileSync(path.join(ROOT, 'obras-datos.js'), 'utf8');
const obras = JSON.parse(rawObras.slice(rawObras.indexOf('['), rawObras.lastIndexOf(']') + 1));
const slugs = new Set(obras.map(o => o.slug));
const faq = fs.readFileSync(path.join(ROOT, 'faq.html'), 'utf8');
const headerBase = (faq.match(/<header class="site-header">[\s\S]*?<\/header>/) || [''])[0];
const footerBase = (faq.match(/<footer class="site-footer">[\s\S]*?<\/footer>/) || [''])[0];
if (!headerBase || !footerBase) throw new Error('No se encontró header/footer en faq.html');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escAttr = esc;
const dimCache = new Map();
function dims(file) {
  if (!dimCache.has(file)) {
    const buf = fs.readFileSync(path.join(ROOT, 'imagenes', file));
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
      w = buf.readUInt16LE(26) & 0x3fff;
      h = buf.readUInt16LE(28) & 0x3fff;
    } else {
      throw new Error('WebP inválido: ' + file);
    }
    dimCache.set(file, [w, h]);
  }
  return dimCache.get(file);
}
const photoById = new Map();
for (const p of manifest.photos) {
  const id = parseInt(p.id.split('-')[1], 10);
  const out400 = p.outputs.find(o => o.file.endsWith('-400.webp'));
  const out800 = p.outputs.find(o => o.file.endsWith('-800.webp'));
  const large = p.outputs.find(o => o.file.endsWith('.webp') && !o.file.endsWith('-400.webp') && !o.file.endsWith('-800.webp'));
  const avif = p.outputs.find(o => o.file.endsWith('.avif'));
  if (!out400 || !out800 || !large || !avif) throw new Error('Salidas incompletas en ' + p.id);
  for (const f of [out400.file, out800.file, large.file, avif.file]) {
    if (!fs.existsSync(path.join(ROOT, 'imagenes', f))) throw new Error('Falta imagen ' + f);
  }
  photoById.set(id, { ...p, id, out400, out800, large, avif });
}
const usados = [];
for (const post of diario.posts) {
  if (!post.slug || !post.titulo || !post.fotos || !post.fotos.length) throw new Error('Post incompleto: ' + (post.slug || post.titulo));
  if (!post.fotos.includes(post.portada)) throw new Error('La portada no está en las fotos de ' + post.slug);
  for (const id of post.fotos) {
    if (!photoById.has(id)) throw new Error('Foto inexistente ' + id + ' en ' + post.slug);
    usados.push(id);
  }
  if (post.obra && !slugs.has(post.obra)) throw new Error('Obra inexistente ' + post.obra + ' en ' + post.slug);
}
if (new Set(usados).size !== usados.length) throw new Error('Hay fotos repetidas en el diario');
const sinPost = [...photoById.keys()].filter(id => !usados.includes(id));

function storyDiarioFileName(slug) {
  return 'story-diario-' + slug + '.jpg';
}

function partirTextoHistoria(texto, maxChars, maxLineas) {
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

function ogDiarioFileName(slug) {
  return 'og-diario-' + slug + '.jpg';
}

async function generarOGDiario() {
  if (!sharp) return;
  for (const post of diario.posts) {
    const cover = photoById.get(post.portada);
    if (!cover) continue;
    const coverPath = path.join(ROOT, 'imagenes', cover.large.file);
    if (!fs.existsSync(coverPath)) continue;
    try {
      const claro = temaPara(post.slug) === 'claro';
      const fondo = claro
        ? await sharp(coverPath).rotate().resize({ width: 1200, height: 630, fit: 'cover' }).blur(42).modulate({ brightness: 1.25, saturation: 0.76 }).toBuffer()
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

      const lineas = partirTextoHistoria(post.titulo, 20, 3);
      const tituloSize = lineas.length >= 3 ? 42 : 48;
      const lineHeight = Math.round(tituloSize * 1.18);
      const tituloY = 222;
      const tspans = lineas.map(function (linea, i) {
        return '<tspan x="640" dy="' + (i === 0 ? 0 : lineHeight) + '">' + esc(linea) + '</tspan>';
      }).join('');
      const finTitulo = tituloY + (lineas.length - 1) * lineHeight;
      const extractoLineas = partirTextoHistoria(post.extracto, 44, 2);
      const extractoSvg = extractoLineas.map(function (linea, i) {
        return '<tspan x="640" dy="' + (i === 0 ? 0 : 31) + '">' + esc(linea) + '</tspan>';
      }).join('');

      const c = claro ? {
        tinta: '#101010', suave: '#555555', apagado: '#6e6e6e', acento: '#004d91',
        card: '#ffffff', stroke: '#111111', opacity: '0.16', linea: '#111111', lineaOp: '0.16'
      } : {
        tinta: '#f4f4f4', suave: '#b8b8b8', apagado: '#9aa4b2', acento: '#9ec6ea',
        card: '#141414', stroke: '#ffffff', opacity: '0.22', linea: '#ffffff', lineaOp: '0.16'
      };
      const velo = claro
        ? '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfaf7" stop-opacity="0.96"/><stop offset="0.5" stop-color="#f2f0ea" stop-opacity="0.84"/><stop offset="1" stop-color="#f8f7f3" stop-opacity="0.98"/></linearGradient></defs><rect width="1200" height="630" fill="url(#p)"/></svg>'
        : '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#050505" stop-opacity="0.90"/><stop offset="0.45" stop-color="#050505" stop-opacity="0.42"/><stop offset="1" stop-color="#050505" stop-opacity="0.92"/></linearGradient></defs><rect width="1200" height="630" fill="url(#d)"/></svg>';

      const pillW = 224;
      const pillX = 1130 - pillW;
      const baseSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">' +
        (claro ? '<rect x="48" y="64" width="540" height="530" rx="18" fill="#111111" opacity="0.13"/>' : '') +
        '<rect x="40" y="50" width="540" height="530" rx="18" fill="' + c.card + '" stroke="' + c.stroke + '" stroke-opacity="' + c.opacity + '" stroke-width="1.5"/>' +
        '<rect x="52" y="62" width="516" height="506" rx="12" fill="none" stroke="' + c.stroke + '" stroke-opacity="0.08" stroke-width="1"/>' +
        '<line x1="640" y1="88" x2="680" y2="88" stroke="' + c.acento + '" stroke-width="3" stroke-linecap="round"/>' +
        '</svg>';
      const textSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">' +
        '<text x="694" y="95" fill="' + c.tinta + '" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="700" letter-spacing="3.5">DIARIO DE TALLER</text>' +
        '<rect x="' + pillX + '" y="74" width="' + pillW + '" height="36" rx="18" fill="' + c.acento + '"/>' +
        '<text x="' + (pillX + pillW / 2) + '" y="98" text-anchor="middle" fill="' + (claro ? '#ffffff' : '#0b0b0b') + '" font-family="Arial, Helvetica, sans-serif" font-size="12.5" font-weight="700" letter-spacing="2">' + esc(String(post.categoria || 'DIARIO').toUpperCase()) + '</text>' +
        '<text x="640" y="' + tituloY + '" fill="' + c.tinta + '" font-family="Arial, Helvetica, sans-serif" font-size="' + tituloSize + '" font-weight="700">' + tspans + '</text>' +
        (extractoSvg ? '<text x="640" y="' + (finTitulo + 52) + '" fill="' + c.suave + '" font-family="Arial, Helvetica, sans-serif" font-size="23">' + extractoSvg + '</text>' : '') +
        '<line x1="640" y1="540" x2="1140" y2="540" stroke="' + c.linea + '" stroke-opacity="' + c.lineaOp + '" stroke-width="1"/>' +
        '<text x="640" y="580" fill="' + c.apagado + '" font-family="Arial, Helvetica, sans-serif" font-size="18" letter-spacing="1">artedgarfernandez.github.io</text>' +
        '<text x="1140" y="580" text-anchor="end" fill="' + c.apagado + '" font-family="Arial, Helvetica, sans-serif" font-size="12" font-weight="700" letter-spacing="2">DIARIO DE TALLER</text>' +
        '</svg>';

      await sharp(fondo)
        .composite([
          { input: Buffer.from(velo) },
          { input: Buffer.from(baseSvg) },
          { input: arteRedondeado, left: left, top: top },
          { input: Buffer.from(textSvg) }
        ])
        .jpeg({ quality: 86, mozjpeg: true })
        .toFile(path.join(ROOT, 'imagenes', ogDiarioFileName(post.slug)));
    } catch (e) {
      console.warn('No se pudo generar OG del diario', post.slug, e && e.message ? e.message : e);
    }
  }
  console.log('Imágenes OG del Diario generadas:', diario.posts.length);
}

async function generarHistoriasDiario() {
  if (!sharp) return;
  let claras = 0;
  let oscuras = 0;
  for (const post of diario.posts) {
    const cover = photoById.get(post.portada);
    if (!cover) continue;
    const coverPath = path.join(ROOT, 'imagenes', cover.large.file);
    if (!fs.existsSync(coverPath)) continue;
    try {
      const tema = await generarHistoria({
        sharp: sharp,
        coverPath: coverPath,
        outPath: path.join(ROOT, 'imagenes', storyDiarioFileName(post.slug)),
        titulo: post.titulo,
        etiqueta: post.categoria || '',
        meta: post.extracto || '',
        tipo: 'diario',
        slug: post.slug
      });
      if (tema === 'claro') claras++; else oscuras++;
    } catch (e) {
      console.warn('No se pudo generar historia del diario', post.slug, e && e.message ? e.message : e);
    }
  }
  console.log('Historias IG del Diario generadas:', diario.posts.length, '· claras:', claras, '· oscuras:', oscuras);
}
await generarOGDiario();
await generarHistoriasDiario();

function marcaActiva(html) {
  const a = '<a href="diario.html">Diario de Taller</a>';
  if (!html.includes(a)) throw new Error('El nav no contiene Diario de Taller');
  return html.replace(a, '<a href="diario.html" aria-current="page">Diario de Taller</a>');
}
function prefijar(html) {
  return html.replace(/\b(href|src)="(?!https?:|mailto:|tel:|#|\/\/)([^"]*)"/g, (m, attr, url) => {
    if (url.startsWith('../')) return m;
    return attr + '="' + '../' + url + '"';
  });
}
const headerIndex = marcaActiva(headerBase);
const headerPost = prefijar(headerIndex);
const footerIndex = footerBase;
const footerPost = prefijar(footerBase);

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

const analytics = `    <script async src="https://www.googletagmanager.com/gtag/js?id=G-2WDPK6LZJT"></script>
    <script>
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', 'G-2WDPK6LZJT', { anonymize_ip: true });
    </script>`;

const lightboxHtml = `    <div class="tg-lightbox" id="tgLightbox" role="dialog" aria-modal="true" aria-label="Foto ampliada" aria-hidden="true">
        <button class="tg-btn tg-full" id="tgFull" type="button" aria-label="Pantalla completa" aria-pressed="false">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5"></path></svg>
        </button>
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
            <img id="tgImg" width="1200" height="1600" alt="">
            <figcaption class="tg-pie"><span id="tgCaption" aria-live="polite"></span><a id="tgObra" class="tg-obra" hidden>Ver la obra</a></figcaption>
        </figure>
        <span class="tg-contador" id="tgContador" aria-live="polite"></span>
    </div>`;

const destacadas = new Set([2, 6, 12, 27, 31, 42]);
const pequenas = new Set([4, 9, 14, 24, 33, 36, 43]);

function tieneCaption(photo) {
  return !!(photo && photo.caption && String(photo.caption).trim());
}
function dataAttrs(photo, numero, prefix) {
  const workAttr = photo.work ? escAttr(photo.work) : '';
  const cap = tieneCaption(photo) ? String(photo.caption).trim() : '';
  const etiqueta = cap ? 'Ampliar: ' + cap : 'Ampliar fotografía ' + numero;
  return `href="${prefix}imagenes/${photo.large.file}" data-grande="${prefix}imagenes/${photo.large.file}" data-avif="${prefix}imagenes/${photo.avif.file}" data-caption="${escAttr(cap)}" data-num="${numero}" data-work="${workAttr}" aria-label="${escAttr(etiqueta)}"`;
}
function pieHtml(photo, numero, prefix, clase) {
  if (!tieneCaption(photo)) return '';
  return `<figcaption class="${clase}"><span class="taller-num">${numero}</span><span class="taller-titulo">${captionHtml(photo, prefix)}</span></figcaption>`;
}
function captionHtml(photo, prefix) {
  return photo.work
    ? '<a href="' + prefix + 'obras/' + photo.work + '.html">' + esc(photo.caption) + '</a>'
    : esc(photo.caption);
}
function plateHtml(photo, numero, post, prefix) {
  const [lw, lh] = dims(photo.large.file);
  const alt = (tieneCaption(photo) ? photo.caption : 'Fotografía ' + numero) + '. En el taller de Edgar Fernández.';
  const pos = post.pos ? ' style="object-position:' + escAttr(post.pos) + '"' : '';
  return `                <figure class="taller-placa">
                    <a class="taller-foto" ${dataAttrs(photo, numero, prefix)}>
                        <img src="${prefix}imagenes/${photo.large.file}" srcset="${prefix}imagenes/${photo.out400.file} 400w, ${prefix}imagenes/${photo.out800.file} 800w, ${prefix}imagenes/${photo.large.file} ${lw}w" sizes="(max-width: 900px) 100vw, 1180px" width="${lw}" height="${lh}" loading="eager" fetchpriority="high" decoding="async" alt="${escAttr(alt)}"${pos}>
                    </a>
                    ${pieHtml(photo, numero, prefix, 'taller-placa-pie')}
                </figure>`;
}
function plateWideHtml(photo, numero, prefix) {
  const [lw, lh] = dims(photo.large.file);
  const alt = (tieneCaption(photo) ? photo.caption : 'Fotografía ' + numero) + '. En el taller de Edgar Fernández.';
  return `                <figure class="taller-placa diario-foto-ancha diario-foto-ensayo">
                    <a class="taller-foto" ${dataAttrs(photo, numero, prefix)}>
                        <img src="${prefix}imagenes/${photo.out800.file}" srcset="${prefix}imagenes/${photo.out400.file} 400w, ${prefix}imagenes/${photo.out800.file} 800w, ${prefix}imagenes/${photo.large.file} ${lw}w" sizes="(max-width: 700px) 92vw, 1120px" width="${lw}" height="${lh}" loading="lazy" decoding="async" alt="${escAttr(alt)}">
                    </a>
                    ${pieHtml(photo, numero, prefix, 'taller-placa-pie')}
                </figure>`;
}
function fotoRevistaHtml(photo, numero, prefix, esPortada) {
  const [lw, lh] = dims(photo.large.file);
  const alt = (tieneCaption(photo) ? photo.caption : 'Fotografía ' + numero) + '. En el taller de Edgar Fernández.';
  const carga = esPortada ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  const marco = (lw / lh) >= 1.15 ? ' diario-foto-3-2' : ' diario-foto-1-1';
  const cls = 'taller-placa diario-foto-revista' + marco + (esPortada ? ' diario-foto-portada' : '');
  return `                <figure class="${cls}">
                    <a class="taller-foto" ${dataAttrs(photo, numero, prefix)}>
                        <img src="${prefix}imagenes/${photo.out800.file}" srcset="${prefix}imagenes/${photo.out400.file} 400w, ${prefix}imagenes/${photo.out800.file} 800w, ${prefix}imagenes/${photo.large.file} ${lw}w" sizes="(max-width: 880px) 100vw, 620px" width="${lw}" height="${lh}" ${carga} decoding="async" alt="${escAttr(alt)}">
                    </a>
                    ${pieHtml(photo, numero, prefix, 'taller-placa-pie')}
                </figure>`;
}

function gridItemHtml(photo, numero, prefix) {
  const [w, h] = dims(photo.large.file);
  const alt = (tieneCaption(photo) ? photo.caption : 'Fotografía ' + numero) + '. En el taller de Edgar Fernández.';
  const sizes = '(max-width: 900px) 48vw, (max-width: 1120px) 33vw, 360px';
  return `                <figure class="taller-item">
                    <div class="taller-media">
                        <a class="taller-foto" ${dataAttrs(photo, numero, prefix)}>
                            <img src="${prefix}imagenes/${photo.out800.file}" srcset="${prefix}imagenes/${photo.out400.file} 400w, ${prefix}imagenes/${photo.out800.file} 800w, ${prefix}imagenes/${photo.large.file} ${w}w" sizes="${sizes}" width="${w}" height="${h}" loading="lazy" decoding="async" alt="${escAttr(alt)}">
                        </a>
                        ${pieHtml(photo, numero, prefix, 'taller-pie')}
                    </div>
                </figure>`;
}

function minutosPost(post) {
  const palabras = (post.cuerpo || []).map(block => {
    if (typeof block === 'string') return block;
    return block && block.texto ? block.texto : '';
  }).join(' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(palabras / 200));
}

function cardHtml(post, featured) {
  const cover = photoById.get(post.portada);
  const [w, h] = dims(cover.out800.file);
  const pos = post.pos || 'center center';
  const alt = (tieneCaption(cover) ? cover.caption : post.titulo) + ' — ' + post.categoria;
  const min = minutosPost(post);
  const sizes = featured ? '(max-width: 900px) 100vw, 1100px' : '(max-width: 600px) 100vw, (max-width: 980px) 50vw, 33vw';
  const loading = featured ? 'eager' : 'lazy';
  const fetch = featured ? ' fetchpriority="high"' : '';
  if (featured) {
    return `                <a class="diario-destacado-portada reveal" href="diario/${post.slug}.html" aria-label="Leer: ${escAttr(post.titulo)}">
                    <span class="diario-destacado-media"><img src="imagenes/${cover.out800.file}" srcset="imagenes/${cover.out400.file} 400w, imagenes/${cover.out800.file} 800w" sizes="${sizes}" width="${w}" height="${h}" loading="${loading}"${fetch} decoding="async" alt="${escAttr(alt)}" style="object-position:${escAttr(pos)}"></span>
                    <span class="diario-destacado-capa">
                        <span class="diario-destacado-meta"><span class="diario-etiqueta">${esc(post.categoria)}</span><span>${plural(post.fotos.length, 'foto', 'fotos')} · ${min} min de lectura</span></span>
                        <h2>${esc(post.titulo)}</h2>
                        <p>${esc(post.extracto)}</p>
                        <span class="contador-card contador-card--diario" data-contador-card></span>
                        <span class="diario-destacado-leer">Leer el proceso &rarr;</span>
                    </span>
                </a>`;
  }
  return `                <a class="diario-card" href="diario/${post.slug}.html" aria-label="Leer: ${escAttr(post.titulo)}">
                    <span class="diario-card-media"><img src="imagenes/${cover.out800.file}" srcset="imagenes/${cover.out400.file} 400w, imagenes/${cover.out800.file} 800w" sizes="${sizes}" width="${w}" height="${h}" loading="${loading}" decoding="async" alt="${escAttr(alt)}" style="object-position:${escAttr(pos)}"></span>
                    <span class="diario-card-cab"><span class="diario-etiqueta">${esc(post.categoria)}</span><span class="diario-conteo">${plural(post.fotos.length, 'foto', 'fotos')} · ${min} min</span></span>
                    <h2>${esc(post.titulo)}</h2>
                    <p>${esc(post.extracto)}</p>
                    <span class="diario-leer">Leer el proceso &rarr;</span>
                </a>`;
}

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const posts = diario.posts;
const featured = posts.find(p => p.destacado) || posts[0];
const others = posts.filter(p => p !== featured);
const totalFotos = posts.reduce((n, p) => n + p.fotos.length, 0);

function spansGaleriaDiario(n) {
  if (n <= 0) return [];
  if (n === 1) return [12];
  if (n === 2) return [7, 5];
  if (n === 3) return [12, 7, 5];
  if (n === 4) return [7, 5, 5, 7];
  const spans = [];
  let i = 0;
  let siguienteAncha = true;
  let paresDesdeAncha = 0;
  let par = 0;
  while (i < n) {
    const rem = n - i;
    if (siguienteAncha && rem >= 3) {
      spans.push(12);
      i++;
      siguienteAncha = false;
      paresDesdeAncha = 0;
    } else if (rem === 1) {
      spans.push(12);
      i++;
      siguienteAncha = true;
    } else if (rem === 2 && siguienteAncha) {
      const a = par === 0 ? 7 : 5;
      spans.push(a, 12 - a);
      i += 2;
      par = 1 - par;
      siguienteAncha = true;
    } else {
      const a = par === 0 ? 7 : 5;
      spans.push(a, 12 - a);
      i += 2;
      par = 1 - par;
      paresDesdeAncha++;
      if (paresDesdeAncha >= 2) siguienteAncha = true;
    }
  }
  return spans;
}

function cardGridHtml() {
  return others.map(p => cardHtml(p, false)).join('\n');
}

function homeDestacadoHtml(post) {
  const cover = photoById.get(post.portada);
  const [w, h] = dims(cover.out800.file);
  const pos = post.pos || 'center center';
  const alt = (tieneCaption(cover) ? cover.caption : post.titulo) + ' — ' + post.categoria;
  return `                    <a class="diario-home-destacado-enlace" href="diario/${post.slug}.html" aria-label="Leer: ${escAttr(post.titulo)}">
                        <span class="diario-home-destacado-media"><img src="imagenes/${cover.out800.file}" srcset="imagenes/${cover.out400.file} 400w, imagenes/${cover.out800.file} 800w" sizes="(max-width: 760px) 100vw, 55vw" width="${w}" height="${h}" loading="lazy" decoding="async" alt="${escAttr(alt)}" style="object-position:${escAttr(pos)}"></span>
                        <span class="diario-home-destacado-texto">
                            <span class="diario-home-cat">${esc(post.categoria)}</span>
                            <h3>${esc(post.titulo)}</h3>
                            <p>${esc(post.extracto)}</p>
                            <span class="diario-home-meta">${plural(post.fotos.length, 'foto', 'fotos')} · ${minutosPost(post)} min de lectura</span>
                            <span class="contador-card contador-card--diario" data-contador-card></span>
                            <span class="enlace-flecha">Leer el proceso &rarr;</span>
                        </span>
                    </a>`;
}

function homeItemHtml(post) {
  const cover = photoById.get(post.portada);
  const [w, h] = dims(cover.out800.file);
  const pos = post.pos || 'center center';
  const alt = (tieneCaption(cover) ? cover.caption : post.titulo) + ' — ' + post.categoria;
  return `                    <a class="diario-home-item" href="diario/${post.slug}.html" aria-label="Leer: ${escAttr(post.titulo)}">
                        <span class="diario-home-item-media"><img src="imagenes/${cover.out800.file}" srcset="imagenes/${cover.out400.file} 400w, imagenes/${cover.out800.file} 800w" sizes="(max-width: 600px) 100px, 140px" width="${w}" height="${h}" loading="lazy" decoding="async" alt="${escAttr(alt)}" style="object-position:${escAttr(pos)}"></span>
                        <span class="diario-home-item-texto">
                            <span class="diario-home-item-cat">${esc(post.categoria)}</span>
                            <strong>${esc(post.titulo)}</strong>
                            <span class="diario-home-item-meta">${plural(post.fotos.length, 'foto', 'fotos')} · ${minutosPost(post)} min</span>
                            <span class="contador-card contador-card--diario" data-contador-card></span>
                        </span>
                    </a>`;
}

const homeSlugs = Array.isArray(diario.home) ? diario.home : posts.map(p => p.slug);
let homePosts = homeSlugs.map(s => posts.find(p => p.slug === s)).filter(p => p && p.fotos.length >= 1);
if (!homePosts.length) homePosts = posts.filter(p => p.fotos.length >= 1).slice(0, 7);
if (!homePosts.length) throw new Error('No hay entradas para el carrusel de Inicio');
const homeSectionHtml = `<section class="seccion" id="diario-taller">
            <div class="env">
                <div class="seccion-cabecera reveal">
                    <div>
                        <p class="etiqueta">Diario de Taller</p>
                        <h2>El proceso, contado por partes</h2>
                    </div>
                    <div>
                        <p>El estudio, los bocetos y las obras a medio camino: entra al diario y sigue cada proceso.</p>
                        <div class="diario-home-acciones">
                            <a class="enlace-flecha" href="diario.html">Entrar al diario &rarr;</a>
                        </div>
                    </div>
                </div>

                <div class="diario-home-destacado reveal">
${homeDestacadoHtml(homePosts[0])}
                </div>

                <div class="diario-home-lista reveal">
${homePosts.slice(1, 5).map(homeItemHtml).join('\n')}
                </div>
            </div>
        </section>`;

// ---------- Índice del diario ----------
const indexTitle = 'Diario de Taller — Proceso y cuaderno de taller | Edgar Fernández';
const indexDesc = 'El cuaderno de proceso de Edgar Fernández: el estudio, los bocetos, las obras a medio camino y los encuentros con las piezas terminadas.';
const indexLd = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Diario de Taller — Edgar Fernández',
  description: indexDesc,
  url: BASE + '/diario.html',
  inLanguage: 'es',
  mainEntity: {
    '@type': 'ItemList',
    itemListElement: posts.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: BASE + '/diario/' + p.slug + '.html',
      name: p.titulo
    }))
  }
};
const indexBread = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Inicio', item: BASE + '/' },
    { '@type': 'ListItem', position: 2, name: 'Diario de Taller', item: BASE + '/diario.html' }
  ]
};

const diarioHtml = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>${esc(indexTitle)}</title>
    <meta name="description" content="${escAttr(indexDesc)}">
    <link rel="canonical" href="${BASE}/diario.html">
    <meta name="author" content="Edgar Fernández">
    <meta name="theme-color" content="#ffffff">
    <link rel="icon" href="favicon.ico" sizes="any">
    <link rel="icon" href="favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="apple-touch-icon.png">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="es_VE">
    <meta property="og:site_name" content="Edgar Fernández">
    <meta property="og:url" content="${BASE}/diario.html">
    <meta property="og:title" content="Diario de Taller — Edgar Fernández">
    <meta property="og:description" content="Proceso, bocetos y vida de estudio: ${totalFotos} fotografías repartidas en ${posts.length} entradas.">
    <meta property="og:image" content="${BASE}/og-taller.jpg">
    <meta property="og:image:type" content="image/jpeg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Diario de Taller de Edgar Fernández">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="Diario de Taller — Edgar Fernández">
    <meta name="twitter:description" content="Proceso, bocetos y vida de estudio: ${totalFotos} fotografías repartidas en ${posts.length} entradas.">
    <meta name="twitter:image" content="${BASE}/og-taller.jpg">

${temaScript}

    <link rel="preload" href="fonts/outfit.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="fonts/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="style.css?v=${STYLE_VER}">
    <link rel="stylesheet" href="taller.css?v=${TALLER_CSS_VER}">
${analytics}
    <script type="application/ld+json">${JSON.stringify(indexLd).replace(/</g, '\\u003c')}</script>
    <script type="application/ld+json">${JSON.stringify(indexBread).replace(/</g, '\\u003c')}</script>
</head>
<body id="top">
    <a class="skip-link" href="#contenido">Saltar al contenido</a>

${headerIndex}

    <main id="contenido" class="taller-main diario-index">
        <section class="seccion taller-intro diario-index-intro">
            <div class="env">
                <nav class="migas" aria-label="Ruta de navegación">
                    <a href="index.html">Inicio</a><span>/</span>
                    <span aria-current="page">Diario de Taller</span>
                </nav>

                <div class="seccion-cabecera reveal">
                    <div>
                        <p class="etiqueta">Cuaderno de proceso</p>
                        <h1>Diario de Taller</h1>
                    </div>
                    <div>
                        <p>${esc(diario.intro)}</p>
                        <p class="taller-meta">${plural(posts.length, 'entrada', 'entradas')} · ${plural(totalFotos, 'fotografía', 'fotografías')}</p>
                    </div>
                </div>

                ${cardHtml(featured, true)}

                <div class="diario-grid reveal">
${cardGridHtml()}
                </div>
            </div>
        </section>

        <div class="env">
            <section class="banda banda--fila reveal" aria-labelledby="banda-diario">
                <div class="banda-texto">
                    <h2 id="banda-diario">¿Quieres ver las obras o encargar una?</h2>
                    <p>Las piezas terminadas están en la galería. Si tienes una idea, escríbeme y la vemos con calma.</p>
                </div>
                <div class="banda-acciones">
                    <a class="btn btn--primario" href="contacto.html">Hablemos</a>
                    <a class="btn btn--contorno" href="obra.html">Ver la obra</a>
                </div>
            </section>
        </div>
    </main>

${footerIndex}

    <script src="lqip.js?v=20261219e"></script>

    <script src="script.js?v=${SCRIPT_VER}"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'diario.html'), diarioHtml);

// ---------- Entradas ----------
fs.mkdirSync(path.join(ROOT, 'diario'), { recursive: true });
for (const post of posts) {
  const cover = photoById.get(post.portada);
  const rest = post.fotos.filter(id => id !== post.portada).map(id => photoById.get(id));
  const idx = posts.indexOf(post);
  const prev = posts[idx - 1];
  const next = posts[idx + 1];
  const [cw, ch] = dims(cover.large.file);
  const coverUrl = BASE + '/imagenes/' + cover.large.file;
  const ogDiarioUrl = BASE + '/imagenes/' + ogDiarioFileName(post.slug);
  const title = post.titulo + ' — Diario de Taller | Edgar Fernández';
  const desc = post.extracto;

  const postLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.titulo,
    description: post.extracto,
    image: coverUrl,
    url: BASE + '/diario/' + post.slug + '.html',
    inLanguage: 'es',
    author: { '@type': 'Person', name: 'Edgar Fernández', url: BASE + '/' }
  };
  const postBread = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: BASE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Diario de Taller', item: BASE + '/diario.html' },
      { '@type': 'ListItem', position: 3, name: post.titulo, item: BASE + '/diario/' + post.slug + '.html' }
    ]
  };

  const bloquesTexto = (post.cuerpo || []).map(block => {
    if (typeof block === 'string') return '                <p>' + esc(block) + '</p>';
    if (block && block.tipo === 'cita') return '                <blockquote>' + esc(block.texto || '') + '</blockquote>';
    if (block && block.tipo === 'parrafo') return '                <p>' + esc(block.texto || '') + '</p>';
    return '';
  }).filter(Boolean);

  const palabrasCuerpo = (post.cuerpo || []).map(block => {
    if (typeof block === 'string') return block;
    return block && block.texto ? block.texto : '';
  }).join(' ').trim().split(/\s+/).filter(Boolean).length;
  const minutosLectura = Math.max(1, Math.ceil(palabrasCuerpo / 200));
  const obraSlug = post.obra || [cover, ...rest].map(f => f && f.work).filter(Boolean)[0] || '';
  const obraRel = obraSlug ? obras.find(o => o.slug === obraSlug) : null;
  const obraRelImg = obraRel && obraRel.s && obraRel.s.length ? obraRel.s[obraRel.s.length - 1][0] : (obraRel ? obraRel.g : '');
  const obraRelHtml = obraRel ? `                <aside class="diario-obra-relacionada" aria-label="Obra relacionada">
                    <a class="diario-obra-relacionada-enlace" href="../obras/${obraRel.slug}.html">
                        <span class="diario-obra-relacionada-media"><img src="../imagenes/${obraRelImg}" width="${obraRel.w || 800}" height="${obraRel.h || 800}" loading="lazy" decoding="async" alt="${escAttr(obraRel.t + ' — ' + obraRel.te)}"></span>
                        <span class="diario-obra-relacionada-texto">
                            <span class="diario-obra-relacionada-etiqueta">Obra relacionada</span>
                            <strong>${esc(obraRel.t)}</strong>
                            <span class="diario-obra-relacionada-meta">${esc(obraRel.te)}${obraRel.m ? ' · ' + esc(obraRel.m) : ''}</span>
                            <span class="enlace-flecha">Ver la obra &rarr;</span>
                        </span>
                    </a>
                </aside>` : '';
  const obraHeaderHtml = (!obraRel && post.obra) ? `<p class="diario-post-obra"><a class="enlace-flecha" href="../obras/${post.obra}.html">Ver la obra &rarr;</a></p>` : '';
  const cuerpoRevistaHtml = bloquesTexto.length
    ? '                <div class="diario-post-cuerpo diario-revista-cuerpo">\n' + bloquesTexto.join('\n') + '\n                </div>'
    : '';
  const fotosRevistaHtml = [fotoRevistaHtml(cover, '01', '../', true)]
    .concat(rest.map((photo, i) => fotoRevistaHtml(photo, String(i + 2).padStart(2, '0'), '../', false)))
    .join('\n');
  const navHtml = `                <nav class="diario-post-nav" aria-label="Más entradas del diario">
${prev ? `                    <a class="anterior" href="${prev.slug}.html"><span>Anterior</span><strong>${esc(prev.titulo)}</strong></a>` : '                    <span class="vacio" aria-hidden="true"></span>'}
${next ? `                    <a class="siguiente" href="${next.slug}.html"><span>Siguiente</span><strong>${esc(next.titulo)}</strong></a>` : '                    <span class="vacio" aria-hidden="true"></span>'}
                </nav>`;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>${esc(title)}</title>
    <meta name="description" content="${escAttr(desc)}">
    <link rel="canonical" href="${BASE}/diario/${post.slug}.html">
    <meta name="author" content="Edgar Fernández">
    <meta name="theme-color" content="#ffffff">
    <link rel="icon" href="../favicon.ico" sizes="any">
    <link rel="icon" href="../favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="../apple-touch-icon.png">
    <meta property="og:type" content="article">
    <meta property="og:locale" content="es_VE">
    <meta property="og:site_name" content="Edgar Fernández">
    <meta property="og:url" content="${BASE}/diario/${post.slug}.html">
    <meta property="og:title" content="${escAttr(post.titulo)} — Diario de Taller">
    <meta property="og:description" content="${escAttr(desc)}">
    <meta property="og:image" content="${ogDiarioUrl}">
    <meta property="og:image:type" content="image/jpeg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${escAttr(post.titulo)} — ${escAttr(post.categoria)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escAttr(post.titulo)} — Diario de Taller">
    <meta name="twitter:description" content="${escAttr(desc)}">
    <meta name="twitter:image" content="${ogDiarioUrl}">

${temaScript}

    <link rel="preload" href="../fonts/outfit.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="../fonts/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="../style.css?v=${STYLE_VER}">
    <link rel="stylesheet" href="../taller.css?v=${TALLER_CSS_VER}">
${analytics}
    <script type="application/ld+json">${JSON.stringify(postLd).replace(/</g, '\\u003c')}</script>
    <script type="application/ld+json">${JSON.stringify(postBread).replace(/</g, '\\u003c')}</script>
</head>
<body id="top" class="diario-post-body">
    <a class="skip-link" href="#contenido">Saltar al contenido</a>

    <button class="diario-cabecera-toggle" type="button" data-cabecera-toggle aria-label="Mostrar cabecera" aria-expanded="false" title="Mostrar cabecera"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"></path></svg></button>

${headerPost}

    <div class="diario-lectura-barra" data-diario-barra aria-label="Navegación de lectura">
        <div class="diario-lectura-barra-interior">
            <a href="../diario.html">&larr; Diario</a>
            <span class="diario-lectura-barra-titulo">${esc(post.titulo)}</span>
        </div>
        <span class="diario-lectura-barra-progreso" aria-hidden="true"><span data-diario-progreso></span></span>
    </div>

    <main id="contenido" class="taller-main diario-main">
        <section class="seccion">
            <div class="env">
                <nav class="migas" aria-label="Ruta de navegación">
                    <a href="../index.html">Inicio</a><span>/</span>
                    <a href="../diario.html">Diario de Taller</a><span>/</span>
                    <span aria-current="page">${esc(post.titulo)}</span>
                </nav>

                <article class="diario-post diario-revista">
                    <div class="diario-revista-grid">
                        <div class="diario-revista-texto">
                            <header class="diario-post-cab diario-portada">
                                <div class="diario-portada-texto">
                                    <p class="etiqueta">${esc(post.categoria)}</p>
                                    <h1>${esc(post.titulo)}</h1>
                                    <p class="diario-post-extracto">${esc(post.extracto)}</p>
                                    <div class="diario-post-meta">
                                        <span>${plural(post.fotos.length, 'fotografía', 'fotografías')}</span>
                                        <span>${minutosLectura} min de lectura</span>
                                        <span class="diario-meta-desliza-grupo"><button class="btn btn--contorno btn--desliza" type="button" data-desliza aria-label="Desliza para ver las fotos" title="Desliza para ver las fotos"><span class="btn-desliza-icono" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"></path></svg></span><span class="btn-desliza-texto">Desliza</span></button></span>
                                        <button class="btn btn--contorno btn--compacto btn--compartir" type="button" data-compartir aria-label="Compartir" title="Compartir" data-share-title="${escAttr(post.titulo)} — Diario de Taller" data-share-text="${escAttr(post.extracto)}" data-story-image="../imagenes/${storyDiarioFileName(post.slug)}?v=4"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="M8.6 10.7l6.8-4.1M8.6 13.3l6.8 4.1"></path></svg></button>
                                    </div>
                                    ${obraHeaderHtml}
                                </div>
                            </header>
                            ${cuerpoRevistaHtml}
                        </div>
                        <div class="diario-revista-fotos" tabindex="0" role="region" aria-label="Fotografías de ${escAttr(post.titulo)}">
${fotosRevistaHtml}
                        </div>
                    </div>

${obraRelHtml}

                    <section class="diario-post-siguiente" aria-label="Más entradas del diario">
                        <p class="diario-post-siguiente-titulo">Seguir leyendo</p>
${navHtml}
                    </section>

                    <p class="diario-volver"><a class="enlace-flecha" href="../diario.html">&larr; Volver al diario</a></p>
                </article>
            </div>
        </section>

        <div class="env">
            <section class="banda banda--fila reveal" aria-labelledby="banda-diario-post">
                <div class="banda-texto">
                    <h2 id="banda-diario-post">¿Quieres ver las obras o encargar una?</h2>
                    <p>Las piezas terminadas están en la galería. Si tienes una idea, escríbeme y la vemos con calma.</p>
                </div>
                <div class="banda-acciones">
                    <a class="btn btn--primario" href="../contacto.html">Hablemos</a>
                    <a class="btn btn--contorno" href="../obra.html">Ver la obra</a>
                </div>
            </section>
        </div>
    </main>

${lightboxHtml}

${footerPost}

    <script src="../lqip.js?v=20261219e"></script>

    <script src="../script.js?v=${SCRIPT_VER}"></script>
    <script>window.TG_OBRAS_BASE = '../obras/';</script>
    <script src="../taller.js?v=${TALLER_JS_VER}"></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, 'diario', post.slug + '.html'), html);
}

// ---------- Redirecciones de entradas renombradas o divididas ----------
for (const [from, to] of Object.entries(diario.redirecciones || {})) {
  if (posts.some(p => p.slug === from)) throw new Error('La redirección pisa un post existente: ' + from);
  const toIndex = to === 'diario';
  const target = toIndex ? '../diario.html' : to + '.html';
  const canonical = toIndex ? BASE + '/diario.html' : BASE + '/diario/' + to + '.html';
  const redirectPost = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Diario de Taller — Edgar Fernández</title>
    <meta name="robots" content="noindex, follow">
    <link rel="canonical" href="${canonical}">
    <meta http-equiv="refresh" content="0; url=${target}">
</head>
<body>
    <p>Esta entrada ahora está en el <a href="${target}">Diario de Taller</a>.</p>
    <script>location.replace('${target}' + (location.search || '') + (location.hash || ''));</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, 'diario', from + '.html'), redirectPost);
}

// ---------- Redirección desde la URL antigua ----------
const redirectHtml = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Diario de Taller — Edgar Fernández</title>
    <meta name="robots" content="noindex, follow">
    <link rel="canonical" href="${BASE}/diario.html">
    <meta http-equiv="refresh" content="0; url=diario.html">
</head>
<body>
    <p>El taller ahora es el <a href="diario.html">Diario de Taller</a>.</p>
    <script>location.replace('diario.html' + (location.search || '') + (location.hash || ''));</script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'taller.html'), redirectHtml);

// ---------- Sección de Inicio (carrusel de entradas) ----------
const indexPath = path.join(ROOT, 'index.html');
let indexHtml = fs.readFileSync(indexPath, 'utf8');
const startMark = '<!-- DIARIO-HOME:INICIO -->';
const endMark = '<!-- DIARIO-HOME:FIN -->';
if (indexHtml.includes(startMark) && indexHtml.includes(endMark)) {
  const a = indexHtml.indexOf(startMark);
  const b = indexHtml.indexOf(endMark);
  indexHtml = indexHtml.slice(0, a + startMark.length) + '\n' + homeSectionHtml + '\n' + indexHtml.slice(b);
} else {
  const oldStart = indexHtml.indexOf('        <!-- Diario de Taller (muestra) -->');
  const oldEnd = indexHtml.indexOf('        <!-- Sobre mí (avance) -->');
  if (oldStart < 0 || oldEnd < 0) throw new Error('No se encontró la sección Diario de Taller en index.html');
  indexHtml = indexHtml.slice(0, oldStart) + startMark + '\n' + homeSectionHtml + '\n' + endMark + '\n\n' + indexHtml.slice(oldEnd);
}
fs.writeFileSync(indexPath, indexHtml);

console.log('Diario generado:', posts.length, 'entradas,', totalFotos, 'fotografías;', sinPost.length, 'fotos sin post;', homePosts.length, 'en Inicio');
