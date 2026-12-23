function hashSlug(slug) {
  let h = 2166136261;
  const s = String(slug || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function temaPara(slug) {
  return (hashSlug(slug) % 2 === 0) ? 'claro' : 'oscuro';
}

export function partirTexto(texto, maxChars, maxLineas) {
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

function escXml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export async function generarHistoria(opts) {
  const { sharp, coverPath, outPath, titulo, etiqueta, meta, tipo, slug } = opts;
  const tema = temaPara(slug);
  const claro = tema === 'claro';

  const fondo = claro
    ? await sharp(coverPath)
        .rotate()
        .resize({ width: 1080, height: 1920, fit: 'cover' })
        .blur(44)
        .modulate({ brightness: 1.25, saturation: 0.78 })
        .toBuffer()
    : await sharp(coverPath)
        .rotate()
        .resize({ width: 1080, height: 1920, fit: 'cover' })
        .blur(32)
        .modulate({ brightness: 0.42, saturation: 1.12 })
        .jpeg({ quality: 82 })
        .toBuffer();

  const arte = await sharp(coverPath)
    .rotate()
    .resize({ width: 800, height: 840, fit: 'inside', withoutEnlargement: false })
    .jpeg({ quality: 90 })
    .toBuffer();
  const metaArte = await sharp(arte).metadata();
  const ancho = metaArte.width || 700;
  const alto = metaArte.height || 840;
  const left = Math.round((1080 - ancho) / 2);
  const top = Math.round(220 + (840 - alto) / 2);

  const mascara = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + ancho + '" height="' + alto + '">' +
    '<rect width="' + ancho + '" height="' + alto + '" rx="26" fill="#fff"/></svg>'
  );
  const arteRedondeado = await sharp(arte)
    .composite([{ input: mascara, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const lineas = partirTexto(titulo, 22, 3);
  const tituloSize = lineas.length >= 3 ? 54 : 60;
  const lineHeight = Math.round(tituloSize * 1.14);
  const tituloY = 1250;
  const etiquetaY = 1180;
  const tspans = lineas.map(function (linea, i) {
    return '<tspan x="90" dy="' + (i === 0 ? 0 : lineHeight) + '">' + escXml(linea) + '</tspan>';
  }).join('');
  const finTitulo = tituloY + (lineas.length - 1) * lineHeight;

  const colores = claro ? {
    tinta: '#111111',
    suave: '#5a5a5a',
    acento: '#004d91',
    marco: '#111111',
    marcoOp: '0.24',
    linea: '#111111',
    lineaOp: '0.18',
    pillOp: '0.42'
  } : {
    tinta: '#f4f4f4',
    suave: '#cfcfcf',
    acento: '#9ec6ea',
    marco: '#ffffff',
    marcoOp: '0.24',
    linea: '#ffffff',
    lineaOp: '0.18',
    pillOp: '0.30'
  };

  const velo = claro
    ? '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">' +
      '<defs><linearGradient id="tinte" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#fbfaf7" stop-opacity="0.96"/>' +
      '<stop offset="0.42" stop-color="#f2f0ea" stop-opacity="0.84"/>' +
      '<stop offset="0.72" stop-color="#f6f5f1" stop-opacity="0.92"/>' +
      '<stop offset="1" stop-color="#f8f7f3" stop-opacity="0.98"/>' +
      '</linearGradient></defs>' +
      '<rect width="1080" height="1920" fill="url(#tinte)"/></svg>'
    : '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">' +
      '<defs><linearGradient id="velo" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#050505" stop-opacity="0.90"/>' +
      '<stop offset="0.34" stop-color="#050505" stop-opacity="0.28"/>' +
      '<stop offset="0.68" stop-color="#050505" stop-opacity="0.62"/>' +
      '<stop offset="1" stop-color="#050505" stop-opacity="0.98"/>' +
      '</linearGradient></defs>' +
      '<rect width="1080" height="1920" fill="url(#velo)"/></svg>';

  const sombra = claro
    ? '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">' +
      '<rect x="' + (left + 12) + '" y="' + (top + 20) + '" width="' + ancho + '" height="' + alto + '" rx="26" fill="#111111" opacity="0.13"/></svg>'
    : null;

  const etiquetaTexto = String(etiqueta || '').toUpperCase();
  const pillTexto = tipo === 'diario' ? 'DIARIO DE TALLER' : 'OBRA ORIGINAL';
  const pillAncho = tipo === 'diario' ? 236 : 204;
  const pillX = 990 - pillAncho;
  const pillCentro = pillX + pillAncho / 2;
  const metaLineas = tipo === 'diario' ? partirTexto(meta || '', 46, 2) : (meta ? [String(meta)] : []);
  const metaY = finTitulo + 46;
  const metaSize = tipo === 'diario' ? 23 : 24;
  const metaSvg = metaLineas.map(function (linea, i) {
    return '<tspan x="90" dy="' + (i === 0 ? 0 : 31) + '">' + escXml(linea) + '</tspan>';
  }).join('');

  const ruta = slug
    ? (tipo === 'diario' ? 'artedgarfernandez.github.io/diario/' : 'artedgarfernandez.github.io/obras/') + slug
    : 'artedgarfernandez.github.io';
  const rutaSize = ruta.length > 44 ? 15 : (ruta.length > 36 ? 16 : 18);
  const texto = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">' +
    '<line x1="90" y1="146" x2="140" y2="146" stroke="' + colores.acento + '" stroke-width="3" stroke-linecap="round"/>' +
    '<text x="156" y="154" fill="' + colores.tinta + '" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="700" letter-spacing="4">EDGAR FERNÁNDEZ</text>' +
    '<rect x="' + pillX + '" y="124" width="' + pillAncho + '" height="42" rx="21" fill="' + colores.acento + '"/>' +
    '<text x="' + pillCentro + '" y="151" text-anchor="middle" fill="' + (claro ? '#ffffff' : '#0b0b0b') + '" font-family="Arial, Helvetica, sans-serif" font-size="14" font-weight="700" letter-spacing="2.5">' + pillTexto + '</text>' +
    '<rect x="' + (left - 14) + '" y="' + (top - 14) + '" width="' + (ancho + 28) + '" height="' + (alto + 28) + '" rx="38" fill="none" stroke="' + colores.marco + '" stroke-opacity="0.10" stroke-width="1"/>' +
    '<rect x="' + (left - 4) + '" y="' + (top - 4) + '" width="' + (ancho + 8) + '" height="' + (alto + 8) + '" rx="30" fill="none" stroke="' + colores.marco + '" stroke-opacity="' + colores.marcoOp + '" stroke-width="2"/>' +
    '<text x="90" y="' + etiquetaY + '" fill="' + colores.acento + '" font-family="Arial, Helvetica, sans-serif" font-size="21" font-weight="700" letter-spacing="3">' + escXml(etiquetaTexto) + '</text>' +
    '<text x="90" y="' + tituloY + '" fill="' + colores.tinta + '" font-family="Arial, Helvetica, sans-serif" font-size="' + tituloSize + '" font-weight="700">' + tspans + '</text>' +
    (metaSvg ? '<text x="90" y="' + metaY + '" fill="' + colores.suave + '" font-family="Arial, Helvetica, sans-serif" font-size="' + metaSize + '">' + metaSvg + '</text>' : '') +
    '<line x1="90" y1="1578" x2="990" y2="1578" stroke="' + colores.linea + '" stroke-opacity="' + colores.lineaOp + '" stroke-width="1"/>' +
    '<text x="90" y="1624" fill="' + colores.acento + '" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" letter-spacing="2.4">' + (tipo === 'diario' ? 'VER ARTÍCULO COMPLETO' : 'VER FICHA DE LA OBRA') + '</text>' +
    '<text x="90" y="1662" fill="' + colores.suave + '" font-family="Arial, Helvetica, sans-serif" font-size="' + rutaSize + '" letter-spacing="0.3">' + escXml(ruta) + '</text>' +
    '<circle cx="950" cy="1628" r="29" fill="none" stroke="' + colores.acento + '" stroke-opacity="0.55" stroke-width="1.6"/>' +
    '<path d="M940 1638 L960 1618 M944 1618 H960 V1634" fill="none" stroke="' + colores.acento + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  const capas = [{ input: Buffer.from(velo) }];
  if (sombra) capas.push({ input: Buffer.from(sombra) });
  capas.push({ input: arteRedondeado, left: left, top: top });
  capas.push({ input: Buffer.from(texto) });

  await sharp(fondo)
    .composite(capas)
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(outPath);

  return tema;
}
