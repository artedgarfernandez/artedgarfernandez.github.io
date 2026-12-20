import fs from 'node:fs';
import path from 'node:path';

function escXml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function imagenObra(o) {
  if (!o) return null;
  if (o.s && o.s.length) return o.s[o.s.length - 1][0];
  return o.g || null;
}

function obraPorSlug(obras, slugs, indice) {
  for (const slug of slugs) {
    const o = (obras || []).find(x => x.slug === slug);
    if (o) return imagenObra(o);
  }
  const o = (obras || [])[indice % Math.max(1, (obras || []).length)] || (obras || [])[0];
  return imagenObra(o);
}

function imagenDiario(root, diario) {
  const posts = (diario && diario.posts) || [];
  try {
    const m = JSON.parse(fs.readFileSync(path.join(root, 'auditoria', 'taller-manifest.json'), 'utf8'));
    const photos = m.photos || [];
    const portadas = posts.map(p => p.portada).filter(Number.isInteger);
    const candidatas = [];
    for (const n of portadas) {
      const p = photos.find(x => parseInt(String(x.id || '').split('-')[1], 10) === parseInt(String(n), 10));
      if (p) candidatas.push(p);
    }
    const ordenadas = candidatas.filter(p => p.height && p.width && p.height > p.width).concat(candidatas);
    for (const p of ordenadas) {
      const outputs = p.outputs || [];
      const grande = outputs.find(o => o.file.endsWith('.webp') && !o.file.endsWith('-400.webp') && !o.file.endsWith('-800.webp'))
        || outputs.find(o => o.file.endsWith('-800.webp'))
        || outputs.find(o => o.file.endsWith('-400.webp'));
      if (grande && fs.existsSync(path.join(root, 'imagenes', grande.file))) return grande.file;
    }
  } catch (e) { }
  return 'taller-15-800.webp';
}

function existeImagen(root, file) {
  return !!file && fs.existsSync(path.join(root, 'imagenes', file));
}

function velo(claro) {
  if (claro) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">' +
      '<defs><linearGradient id="papel" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#fbfaf7" stop-opacity="0.97"/>' +
      '<stop offset="0.48" stop-color="#f2f0ea" stop-opacity="0.86"/>' +
      '<stop offset="1" stop-color="#f8f7f3" stop-opacity="0.98"/>' +
      '</linearGradient></defs><rect width="1200" height="630" fill="url(#papel)"/></svg>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">' +
    '<defs><linearGradient id="cine" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#050505" stop-opacity="0.90"/>' +
    '<stop offset="0.45" stop-color="#050505" stop-opacity="0.38"/>' +
    '<stop offset="1" stop-color="#050505" stop-opacity="0.90"/>' +
    '</linearGradient></defs><rect width="1200" height="630" fill="url(#cine)"/></svg>';
}

async function prepararTarjeta(sharp, root, file, x, y, w, h) {
  if (!existeImagen(root, file)) return null;
  const ruta = path.join(root, 'imagenes', file);
  const pad = 10;
  const arte = await sharp(ruta)
    .rotate()
    .resize({ width: w - pad * 2, height: h - pad * 2, fit: 'inside', withoutEnlargement: false })
    .jpeg({ quality: 90 })
    .toBuffer();
  const meta = await sharp(arte).metadata();
  const aw = meta.width || w - pad * 2;
  const ah = meta.height || h - pad * 2;
  const mascara = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + aw + '" height="' + ah + '"><rect width="' + aw + '" height="' + ah + '" rx="12" fill="#fff"/></svg>');
  const rounded = await sharp(arte).composite([{ input: mascara, blend: 'dest-in' }]).png().toBuffer();
  return {
    buffer: rounded,
    left: x + Math.round((w - aw) / 2),
    top: y + Math.round((h - ah) / 2)
  };
}

function tarjetaSvg(x, y, w, h, claro, radio) {
  if (claro) {
    return '<rect x="' + (x + 8) + '" y="' + (y + 11) + '" width="' + w + '" height="' + h + '" rx="' + radio + '" fill="#111111" opacity="0.13"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + radio + '" fill="#ffffff" stroke="#111111" stroke-opacity="0.16" stroke-width="1.5"/>' +
      '<rect x="' + (x + 6) + '" y="' + (y + 6) + '" width="' + (w - 12) + '" height="' + (h - 12) + '" rx="' + (radio - 5) + '" fill="none" stroke="#111111" stroke-opacity="0.09" stroke-width="1"/>';
  }
  return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + radio + '" fill="#141414" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.5"/>' +
    '<rect x="' + (x + 6) + '" y="' + (y + 6) + '" width="' + (w - 12) + '" height="' + (h - 12) + '" rx="' + (radio - 5) + '" fill="none" stroke="#ffffff" stroke-opacity="0.10" stroke-width="1"/>';
}

async function generarUna(sharp, root, cfg, datos) {
  const claro = cfg.claro;
  const rutaFondo = existeImagen(root, cfg.fondo) ? path.join(root, 'imagenes', cfg.fondo) : null;
  let fondo;
  if (rutaFondo) {
    fondo = claro
      ? await sharp(rutaFondo).rotate().resize({ width: 1200, height: 630, fit: 'cover' }).blur(42).modulate({ brightness: 1.25, saturation: 0.78 }).toBuffer()
      : await sharp(rutaFondo).rotate().resize({ width: 1200, height: 630, fit: 'cover' }).blur(26).modulate({ brightness: 0.42, saturation: 1.12 }).jpeg({ quality: 82 }).toBuffer();
  } else {
    fondo = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="' + (claro ? '#f4efe4' : '#0b0b0b') + '"/></svg>')).jpeg({ quality: 85 }).toBuffer();
  }

  const colores = claro ? {
    tinta: '#101010', suave: '#5c5c5c', acento: '#004d91', linea: '#111111', lineaOp: '0.18', pillOp: '0.38'
  } : {
    tinta: '#f4f4f4', suave: '#cfcfcf', acento: '#9ec6ea', linea: '#ffffff', lineaOp: '0.18', pillOp: '0.30'
  };

  let cardsSvg = '';
  let arts = [];
  const tarjetas = cfg.tarjetas || [];
  for (const t of tarjetas) {
    cardsSvg += tarjetaSvg(t.x, t.y, t.w, t.h, claro, 20);
    const art = await prepararTarjeta(sharp, root, t.file, t.x, t.y, t.w, t.h);
    if (art) arts.push(art);
  }

  const pill = String(cfg.pill || '').toUpperCase();
  const pillAncho = Math.max(120, pill.length * 10 + 44);
  const pillX = 1130 - pillAncho;
  const pillCentro = pillX + pillAncho / 2;
  const tituloSize = cfg.tituloSize || 74;
  const tituloY = cfg.tituloY || 260;
  const lineHeight = Math.round(tituloSize * 1.12);
  const tituloSvg = cfg.titulo.map(function (linea, i) {
    return '<tspan x="70" dy="' + (i === 0 ? 0 : lineHeight) + '">' + escXml(linea) + '</tspan>';
  }).join('');
  const finTitulo = tituloY + (cfg.titulo.length - 1) * lineHeight;
  const subY = cfg.subY || (finTitulo + 58);
  const lineasY = subY + 54;
  const cuerpoSize = cfg.cuerpoSize || 21;
  const cuerpoSvg = (cfg.lineas || []).map(function (linea, i) {
    return '<tspan x="70" dy="' + (i === 0 ? 0 : 30) + '">' + escXml(linea) + '</tspan>';
  }).join('');

  const signo = cfg.signo
    ? '<text x="930" y="520" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="430" font-weight="700" fill="none" stroke="' + colores.acento + '" stroke-opacity="0.20" stroke-width="4">?</text>'
    : '';

  const texto = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">' +
    '<line x1="70" y1="92" x2="118" y2="92" stroke="' + colores.acento + '" stroke-width="3" stroke-linecap="round"/>' +
    '<text x="134" y="100" fill="' + colores.tinta + '" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="700" letter-spacing="3.5">EDGAR FERNÁNDEZ</text>' +
    (pill ? '<rect x="' + pillX + '" y="77" width="' + pillAncho + '" height="38" rx="19" fill="' + colores.acento + '"/>' +
      '<text x="' + pillCentro + '" y="102" text-anchor="middle" fill="' + (claro ? '#ffffff' : '#0b0b0b') + '" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="700" letter-spacing="2.2">' + escXml(pill) + '</text>' : '') +
    signo +
    '<text x="70" y="' + tituloY + '" fill="' + colores.tinta + '" font-family="Arial, Helvetica, sans-serif" font-size="' + tituloSize + '" font-weight="700">' + tituloSvg + '</text>' +
    '<text x="70" y="' + subY + '" fill="' + colores.acento + '" font-family="Arial, Helvetica, sans-serif" font-size="25" font-weight="700">' + escXml(cfg.subtitulo || '') + '</text>' +
    (cuerpoSvg ? '<text x="70" y="' + lineasY + '" fill="' + colores.suave + '" font-family="Arial, Helvetica, sans-serif" font-size="' + cuerpoSize + '">' + cuerpoSvg + '</text>' : '') +
    '<line x1="70" y1="560" x2="1130" y2="560" stroke="' + colores.linea + '" stroke-opacity="' + colores.lineaOp + '" stroke-width="1"/>' +
    '<text x="70" y="600" fill="' + colores.suave + '" font-family="Arial, Helvetica, sans-serif" font-size="18" letter-spacing="0.6">artedgarfernandez.github.io</text>' +
    '<text x="1130" y="600" text-anchor="end" fill="' + colores.suave + '" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="700" letter-spacing="2">' + escXml(cfg.etiquetaPie || 'ARTISTA VISUAL') + '</text>' +
    '</svg>';

  const capas = [
    { input: Buffer.from(velo(claro)) },
    { input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">' + cardsSvg + '</svg>') }
  ];
  for (const a of arts) capas.push({ input: a.buffer, left: a.left, top: a.top });
  capas.push({ input: Buffer.from(texto) });

  await sharp(fondo).composite(capas).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(root, cfg.file));
}

export async function generarOGGenerales(opts) {
  const { sharp, root, obras, diario } = opts;
  if (!sharp) return;
  const posts = (diario && diario.posts) || [];
  const totalFotos = posts.reduce(function (n, p) { return n + (Array.isArray(p.fotos) ? p.fotos.length : 0); }, 0);
  const fotoDiario = imagenDiario(root, diario);
  const arteInicio = obraPorSlug(obras, ['la-tregua-del-pensamiento', 'nahiara-azulada', 'misterioso-conocimiento'], 0);
  const arteObraFondo = obraPorSlug(obras, ['nahiara-azulada', 'la-tregua-del-pensamiento', 'misterioso-conocimiento'], 1);
  const arteRomero = obraPorSlug(obras, ['romero-santa-cruz-de-mora', 'nahiara-azulada', 'autorretrato-ii'], 2);
  const arteMisterio = obraPorSlug(obras, ['misterioso-conocimiento', 'la-tregua-del-pensamiento', 'nahiara-azulada'], 3);

  const tarjetasInicio = [
    { file: obraPorSlug(obras, ['la-tregua-del-pensamiento'], 0), x: 610, y: 120, w: 160, h: 380 },
    { file: obraPorSlug(obras, ['nahiara-azulada'], 1), x: 790, y: 145, w: 160, h: 380 },
    { file: obraPorSlug(obras, ['misterioso-conocimiento'], 2), x: 970, y: 120, w: 160, h: 380 }
  ];
  const tarjetasObra = [
    { file: obraPorSlug(obras, ['nahiara-azulada'], 1), x: 610, y: 120, w: 160, h: 380 },
    { file: obraPorSlug(obras, ['la-tregua-del-pensamiento'], 0), x: 790, y: 145, w: 160, h: 380 },
    { file: obraPorSlug(obras, ['misterioso-conocimiento'], 2), x: 970, y: 120, w: 160, h: 380 }
  ];
  const tarjetaUnica = function (file) {
    return file ? [{ file: file, x: 810, y: 110, w: 320, h: 400 }] : [];
  };

  const configs = [
    {
      file: 'og-inicio.jpg',
      claro: false,
      fondo: arteInicio,
      pill: 'ARTE FIGURATIVO',
      etiquetaPie: 'PORTAFOLIO',
      titulo: ['Edgar', 'Fernández'],
      tituloSize: 74,
      tituloY: 250,
      subtitulo: 'Artista visual figurativo',
      lineas: ['Retratos y figura humana al óleo,', 'acrílico y grafito. Desde San Cristóbal, Táchira.'],
      tarjetas: tarjetasInicio
    },
    {
      file: 'og-obra.jpg',
      claro: true,
      fondo: arteObraFondo,
      pill: 'PORTAFOLIO',
      etiquetaPie: 'OBRA ORIGINAL',
      titulo: ['Obra'],
      tituloSize: 84,
      tituloY: 270,
      subtitulo: (obras || []).length + ' obras originales',
      subY: 350,
      lineas: ['Óleo, acrílico, grafito y claroscuro.', 'Piezas originales del taller de Edgar Fernández.'],
      tarjetas: tarjetasObra
    },
    {
      file: 'og-taller.jpg',
      claro: false,
      fondo: fotoDiario,
      pill: 'BITÁCORA',
      etiquetaPie: 'DIARIO DE TALLER',
      titulo: ['Diario de', 'Taller'],
      tituloSize: 70,
      tituloY: 245,
      subtitulo: totalFotos + ' fotografías · ' + posts.length + ' entradas',
      lineas: ['Proceso, bocetos y vida de estudio.', 'El detrás de escena de cada obra.'],
      tarjetas: tarjetaUnica(fotoDiario)
    },
    {
      file: 'og-sobre-mi.jpg',
      claro: true,
      fondo: 'taller-12-800.webp',
      pill: 'ARTISTA',
      etiquetaPie: 'SOBRE MÍ',
      titulo: ['Sobre mí'],
      tituloSize: 82,
      tituloY: 260,
      subtitulo: 'Edgar Fernández',
      subY: 350,
      lineas: ['Artista visual figurativo y diseñador gráfico.', 'Observar, sentir y conectar. San Cristóbal, Táchira.'],
      tarjetas: tarjetaUnica('taller-12-800.webp')
    },
    {
      file: 'og-servicios.jpg',
      claro: true,
      fondo: arteRomero,
      pill: 'ENCARGOS',
      etiquetaPie: 'SERVICIOS',
      titulo: ['Servicios'],
      tituloSize: 82,
      tituloY: 250,
      subtitulo: 'Retratos por encargo y clases',
      subY: 340,
      cuerpoSize: 20,
      lineas: ['• Retratos y figura humana por encargo', '• Clases personalizadas de dibujo y pintura', '• Venta de obra original'],
      tarjetas: tarjetaUnica(arteRomero)
    },
    {
      file: 'og-contacto.jpg',
      claro: false,
      fondo: 'taller-15-800.webp',
      pill: 'CONTACTO',
      etiquetaPie: 'HABLEMOS',
      titulo: ['Hablemos'],
      tituloSize: 82,
      tituloY: 260,
      subtitulo: 'Encargos, retratos y clases',
      subY: 350,
      lineas: ['Escríbeme para conversar sobre tu idea,', 'medidas y tiempos. Te respondo personalmente.'],
      tarjetas: tarjetaUnica('taller-15-800.webp')
    },
    {
      file: 'og-faq.jpg',
      claro: true,
      fondo: arteMisterio,
      pill: 'AYUDA',
      etiquetaPie: 'PREGUNTAS FRECUENTES',
      titulo: ['Preguntas', 'frecuentes'],
      tituloSize: 66,
      tituloY: 235,
      subtitulo: 'Respuestas claras antes de empezar',
      lineas: ['Encargos, obras originales, envíos, clases y pagos.'],
      tarjetas: [],
      signo: true
    }
  ];

  for (const cfg of configs) {
    try {
      await generarUna(sharp, root, cfg, { obras, diario });
    } catch (e) {
      console.warn('No se pudo generar ' + cfg.file + ':', e && e.message ? e.message : e);
    }
  }
  console.log('Imágenes OG generales generadas:', configs.length);
}
