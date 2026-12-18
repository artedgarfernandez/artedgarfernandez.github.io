import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OMITIR_DIRS = new Set(['.git', 'node_modules', 'imagenes', 'app', 'contenido-app', 'panel-ga4', 'panel-contenido', 'iconos', '.github']);
const EXTS = /\.(html|css|js|json)$/i;
const EXCLUIR = new Set(['auditoria/huerfanos.json', 'auditoria/imagenes-rotas.json']);
const IMAGEN = /\.(webp|avif|jpe?g|png|gif|svg|ico)$/i;
const detalle = new Map();

function registrar(nombre, origen) {
    if (!nombre || !IMAGEN.test(nombre)) return;
    if (!detalle.has(nombre)) detalle.set(nombre, new Set());
    detalle.get(nombre).add(origen);
}

function archivoDeUrl(valor) {
    let v = String(valor || '').trim();
    if (!v || /^data:/i.test(v)) return null;
    v = v.split(/[?#]/)[0];
    if (/^https?:\/\//i.test(v)) {
        try { v = new URL(v).pathname; } catch (e) { return null; }
    }
    v = v.replace(/\\/g, '/');
    if (!IMAGEN.test(v)) return null;
    const nombre = v.split('/').pop();
    return nombre || null;
}

function procesarHtml(texto, origen) {
    texto = texto.replace(/<!--[\s\S]*?-->/g, '');
    for (const m of texto.matchAll(/<(?:img|source|video|audio|input|link|script)\b[^>]*>/gi)) {
        const tag = m[0];
        for (const a of tag.matchAll(/\b(?:src|href|poster)="([^"]+)"/gi)) {
            if (/\.(webp|avif|jpe?g|png|gif|svg|ico)(?:[?#]|$)/i.test(a[1])) registrar(archivoDeUrl(a[1]), origen);
        }
        for (const a of tag.matchAll(/\bsrcset="([^"]+)"/gi)) {
            for (const parte of a[1].split(',')) {
                const url = parte.trim().split(/\s+/)[0];
                if (/\.(webp|avif|jpe?g|png|gif|svg|ico)(?:[?#]|$)/i.test(url)) registrar(archivoDeUrl(url), origen);
            }
        }
    }
    for (const m of texto.matchAll(/<meta\b[^>]*(?:og:image|twitter:image)[^>]*content="([^"]+)"/gi)) {
        registrar(archivoDeUrl(m[1]), origen);
    }
    for (const m of texto.matchAll(/url\((['"]?)([^'")]+)\1\)/gi)) {
        if (IMAGEN.test(m[2].split(/[?#]/)[0])) registrar(archivoDeUrl(m[2]), origen);
    }
    for (const m of texto.matchAll(/"image"\s*:\s*"([^"]+)"/gi)) {
        if (IMAGEN.test(m[1].split(/[?#]/)[0])) registrar(archivoDeUrl(m[1]), origen);
    }
}

function procesarCss(texto, origen) {
    texto = texto.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of texto.matchAll(/url\((['"]?)([^'")]+)\1\)/gi)) {
        if (IMAGEN.test(m[2].split(/[?#]/)[0])) registrar(archivoDeUrl(m[2]), origen);
    }
}

function procesarJs(texto, origen) {
    texto = texto.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(linea => !/^\s*\/\//.test(linea)).join('\n');
    for (const m of texto.matchAll(/imagenes\/[A-Za-z0-9._-]+\.(?:webp|avif|jpe?g|png|gif|svg|ico)/gi)) {
        registrar(archivoDeUrl(m[0]), origen);
    }
}

function procesarJson(texto, origen, relPath) {
    try {
        const obj = JSON.parse(texto);
        if (relPath === 'auditoria/taller-manifest.json') {
            for (const p of obj.photos || []) {
                for (const o of p.outputs || []) registrar(o.file, origen);
            }
            return;
        }
    } catch (e) { }
    for (const m of texto.matchAll(/imagenes\/[A-Za-z0-9._-]+\.(?:webp|avif|jpe?g|png|gif|svg|ico)/gi)) {
        registrar(archivoDeUrl(m[0]), origen);
    }
}

function recorrer(dir, rel) {
    let entradas;
    try { entradas = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const ent of entradas) {
        if (ent.isDirectory()) {
            if (OMITIR_DIRS.has(ent.name)) continue;
            recorrer(path.join(dir, ent.name), rel ? rel + '/' + ent.name : ent.name);
            continue;
        }
        if (!EXTS.test(ent.name)) continue;
        const relPath = rel ? rel + '/' + ent.name : ent.name;
        if (EXCLUIR.has(relPath)) continue;
        let texto;
        try { texto = fs.readFileSync(path.join(dir, ent.name), 'utf8'); } catch (e) { continue; }
        if (/\.html$/i.test(ent.name)) procesarHtml(texto, relPath);
        else if (/\.css$/i.test(ent.name)) procesarCss(texto, relPath);
        else if (/\.js$/i.test(ent.name)) procesarJs(texto, relPath);
        else if (/\.json$/i.test(ent.name)) procesarJson(texto, relPath, relPath);
    }
}

recorrer(ROOT, '');
const faltantes = [];
for (const [archivo, lugares] of detalle) {
    const existe = fs.existsSync(path.join(ROOT, 'imagenes', archivo))
        || fs.existsSync(path.join(ROOT, archivo))
        || fs.existsSync(path.join(ROOT, 'fonts', archivo));
    if (!existe) faltantes.push({ archivo, referenciadoEn: [...lugares].slice(0, 10) });
}

faltantes.sort((a, b) => a.archivo.localeCompare(b.archivo));
console.log('Referencias de imagen revisadas:', detalle.size);
console.log('Imágenes rotas:', faltantes.length);
for (const f of faltantes) {
    console.log('  ' + f.archivo + ' -> ' + f.referenciadoEn.join(', '));
}

const reporte = {
    actualizado: new Date().toISOString(),
    totalReferencias: detalle.size,
    rotas: faltantes
};
fs.mkdirSync(path.join(ROOT, 'auditoria'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'auditoria', 'imagenes-rotas.json'), JSON.stringify(reporte, null, 2) + '\n');

if (faltantes.length) process.exitCode = 1;
