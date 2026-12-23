import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { crearIndiceReferencias } from './referencias.mjs';
import { subirRespaldo, obtenerRespaldo, descargarArchivoRespaldo } from './respaldo.mjs';

const ROOT = process.cwd();
const WORKER = (process.env.WORKER_URL || '').replace(/\/$/, '');
const JOB = process.env.JOB_TOKEN || '';
if (!WORKER || !JOB) throw new Error('Faltan WORKER_URL o JOB_TOKEN');

const dataPath = path.join(ROOT, 'diario-datos.js');
const manifestPath = path.join(ROOT, 'auditoria', 'taller-manifest.json');
const rawDiario = fs.readFileSync(dataPath, 'utf8');
const diario = JSON.parse(rawDiario.slice(rawDiario.indexOf('{'), rawDiario.lastIndexOf('}') + 1));
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

function slugify(s) {
    return String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'entrada';
}
function slugUnico(base) {
    let slug = base;
    let n = 2;
    while (diario.posts.some(p => p.slug === slug)) slug = base + '-' + (n++);
    return slug;
}
function idFoto(p) {
    return parseInt(String(p.id).split('-')[1], 10);
}
const porId = new Map();
for (const p of manifest.photos) porId.set(idFoto(p), p);

async function descargarOriginal(key) {
    const r = await fetch(WORKER + '/api/trabajo/' + JOB + '/archivo?key=' + encodeURIComponent(key));
    if (!r.ok) throw new Error('No se pudo descargar la foto original (' + r.status + ').');
    return Buffer.from(await r.arrayBuffer());
}

async function variante(input, ancho, formato, nombre) {
    const salida = path.join(ROOT, 'imagenes', nombre);
    let pipeline = sharp(input, { animated: false }).rotate();
    if (ancho) pipeline = pipeline.resize({ width: ancho, withoutEnlargement: false });
    if (formato === 'avif') pipeline = pipeline.avif({ quality: 45, effort: 4 });
    else pipeline = pipeline.webp({ quality: 72, effort: 5, smartSubsample: true });
    const info = await pipeline.toFile(salida);
    return { file: nombre, width: info.width, height: info.height, bytes: fs.statSync(salida).size };
}

async function main() {
    const r = await fetch(WORKER + '/api/trabajo/' + JOB);
    if (!r.ok) throw new Error('No se encontró el trabajo en el Worker (' + r.status + ').');
    const j = await r.json();
    if (!j.ok || !j.manifest) throw new Error('Manifiesto inválido.');
    const manifestJob = j.manifest;
    const payload = manifestJob.payload || {};
    const campos = payload.campos || {};
    if (payload.modo === 'restaurar') {
        const respaldo = await obtenerRespaldo(WORKER, JOB);
        if (respaldo.tipo !== 'diario' || !respaldo.datos) throw new Error('Respaldo del Diario inválido.');
        const post = respaldo.datos;
        if (!post.slug) throw new Error('La entrada respaldada no tiene slug.');
        if (diario.posts.some(p => p.slug === post.slug)) throw new Error('Ya existe una entrada con el slug «' + post.slug + '».');
        const fotos = Array.isArray(respaldo.fotos) ? respaldo.fotos : [];
        const idsNuevos = new Set(fotos.map(idFoto));
        for (const p of manifest.photos) {
            if (idsNuevos.has(idFoto(p))) throw new Error('Una de las fotos de la entrada ya existe en el Diario.');
        }
        for (const nombre of (respaldo.archivos || [])) {
            if (!/^[A-Za-z0-9._-]+$/.test(nombre)) throw new Error('Archivo de respaldo inválido.');
            const buf = await descargarArchivoRespaldo(WORKER, JOB, nombre);
            fs.writeFileSync(path.join(ROOT, 'imagenes', nombre), buf);
        }
        for (const f of fotos) manifest.photos.push(f);
        if (post.obra) {
            try {
                const rawObras = fs.readFileSync(path.join(ROOT, 'obras-datos.js'), 'utf8');
                const obras = JSON.parse(rawObras.slice(rawObras.indexOf('['), rawObras.lastIndexOf(']') + 1));
                if (!obras.some(o => o.slug === post.obra)) post.obra = '';
            } catch (e) { post.obra = ''; }
        }
        const pos = Number.isInteger(respaldo.posicion) ? Math.min(Math.max(respaldo.posicion, 0), diario.posts.length) : diario.posts.length;
        diario.posts.splice(pos, 0, post);
        if (respaldo.enInicio) {
            const home = Array.isArray(diario.home) ? diario.home.filter(s => s !== post.slug) : [];
            home.push(post.slug);
            diario.home = home;
        }
        if (respaldo.destacado) {
            post.destacado = true;
            for (const p of diario.posts) if (p !== post) p.destacado = false;
        } else if (typeof post.destacado !== 'boolean') {
            post.destacado = false;
        }
        fs.writeFileSync(dataPath, 'window.DIARIO = ' + JSON.stringify(diario) + ';\n');
        fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
        execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-diario.mjs')], { cwd: ROOT, stdio: 'inherit' });
        execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-obras.mjs')], { cwd: ROOT, stdio: 'inherit' });
        console.log('Entrada restaurada:', post.slug, '· fotos:', fotos.length);
        return;
    }

    if (payload.modo === 'eliminar') {
        const post = diario.posts.find(x => x.slug === payload.slug);
        if (!post) throw new Error('No se encontró la entrada a eliminar.');
        const ids = post.fotos || [];
        const fotos = manifest.photos.filter(p => ids.includes(idFoto(p)));
        const salidas = [];
        for (const f of fotos) for (const o of f.outputs || []) salidas.push(o.file);

        // Respaldo en R2 para la papelera.
        const archivosRespaldo = [];
        for (const nombre of salidas) {
            if (fs.existsSync(path.join(ROOT, 'imagenes', nombre)) && !archivosRespaldo.includes(nombre)) archivosRespaldo.push(nombre);
        }
        await subirRespaldo({
            worker: WORKER,
            job: JOB,
            tipo: 'diario',
            slug: post.slug,
            titulo: post.titulo || post.slug,
            datos: post,
            extras: {
                fotos,
                posicion: diario.posts.indexOf(post),
                enInicio: (diario.home || []).includes(post.slug),
                destacado: !!post.destacado
            },
            archivos: archivosRespaldo,
            root: ROOT
        });
        diario.posts = diario.posts.filter(x => x.slug !== post.slug);
        diario.home = (diario.home || []).filter(s => s !== post.slug);
        for (const k of Object.keys(diario.redirecciones || {})) {
            if (diario.redirecciones[k] === post.slug) delete diario.redirecciones[k];
        }
        manifest.photos = manifest.photos.filter(p => !ids.includes(idFoto(p)));
        const pagina = path.join(ROOT, 'diario', post.slug + '.html');
        if (fs.existsSync(pagina)) fs.unlinkSync(pagina);
        const historia = path.join(ROOT, 'imagenes', 'story-diario-' + post.slug + '.jpg');
        if (fs.existsSync(historia)) fs.unlinkSync(historia);
        const og = path.join(ROOT, 'imagenes', 'og-diario-' + post.slug + '.jpg');
        if (fs.existsSync(og)) fs.unlinkSync(og);
        fs.writeFileSync(dataPath, 'window.DIARIO = ' + JSON.stringify(diario) + ';\n');
        fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
        execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-diario.mjs')], { cwd: ROOT, stdio: 'inherit' });
        execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-obras.mjs')], { cwd: ROOT, stdio: 'inherit' });
        const refs = crearIndiceReferencias(ROOT);
        let conservadas = 0;
        let eliminadas = 0;
        for (const nombre of salidas) {
            const ruta = path.join(ROOT, 'imagenes', nombre);
            if (!fs.existsSync(ruta)) continue;
            if (refs.referencias.has(nombre)) {
                conservadas++;
                continue;
            }
            fs.unlinkSync(ruta);
            eliminadas++;
        }
        console.log('Entrada eliminada:', post.slug, '· fotos eliminadas:', eliminadas, '· conservadas por estar referenciadas:', conservadas);
        return;
    }

    const esNueva = payload.modo === 'crear';
    let original = esNueva ? null : diario.posts.find(p => p.slug === payload.slug);
    if (!esNueva && !original && payload.slug && diario.redirecciones && diario.redirecciones[payload.slug]) {
        original = diario.posts.find(p => p.slug === diario.redirecciones[payload.slug]);
    }
    if (!esNueva && !original) throw new Error('No se encontró la entrada a editar.');
    let slug = esNueva ? slugUnico(slugify(campos.titulo)) : original.slug;
    if (!esNueva && /^sin-titulo(?:-\d+)?$/.test(original.slug)) {
        const nuevoSlug = slugUnico(slugify(campos.titulo));
        if (nuevoSlug !== original.slug) {
            const viejoSlug = original.slug;
            diario.redirecciones = diario.redirecciones || {};
            for (const k of Object.keys(diario.redirecciones)) {
                if (diario.redirecciones[k] === viejoSlug) diario.redirecciones[k] = nuevoSlug;
            }
            diario.redirecciones[viejoSlug] = nuevoSlug;
            diario.home = (diario.home || []).map(x => x === viejoSlug ? nuevoSlug : x);
            original.slug = nuevoSlug;
            slug = nuevoSlug;
        }
    }

    let siguienteId = manifest.photos.reduce((m, p) => Math.max(m, idFoto(p)), 0) + 1;
    const fotosPayload = Array.isArray(payload.fotos) ? payload.fotos : [];
    if (!fotosPayload.length) throw new Error('La entrada necesita al menos una foto.');
    const ids = [];

    for (const f of fotosPayload) {
        if (f && f.tipo === 'existente') {
            const id = Number(f.id);
            if (!Number.isFinite(id) || !porId.has(id)) throw new Error('Foto existente inválida.');
            const fotoExistente = porId.get(id);
            if (Object.prototype.hasOwnProperty.call(f, 'caption')) {
                const cap = String(f.caption || '').trim();
                fotoExistente.caption = cap;
            }
            ids.push(id);
        } else if (f && f.tipo === 'nueva') {
            if (!f.key || !manifestJob.keys.includes(f.key)) throw new Error('Foto nueva no permitida.');
            const buf = await descargarOriginal(f.key);
            const id = siguienteId++;
            const num = String(id).padStart(2, '0');
            const meta = await sharp(buf).metadata();
            const o400 = await variante(buf, 400, 'webp', 'taller-' + num + '-400.webp');
            const o800 = await variante(buf, 800, 'webp', 'taller-' + num + '-800.webp');
            const grande = await variante(buf, 1400, 'webp', 'taller-' + num + '-1400.webp');
            const avif = await variante(buf, 1400, 'avif', 'taller-' + num + '-1400.avif');
            const entrada = {
                id: 'taller-' + num,
                original: f.nombre || ('app-' + num + '.jpg'),
                originalFile: '',
                webSource: '',
                caption: (f.caption && String(f.caption).trim()) ? String(f.caption).trim() : '',
                work: original && original.obra ? original.obra : null,
                privacy: '',
                width: meta.width || o800.width,
                height: meta.height || o800.height,
                bytes: buf.length,
                outputs: [
                    { file: o400.file, width: o400.width, bytes: o400.bytes },
                    { file: o800.file, width: o800.width, bytes: o800.bytes },
                    { file: grande.file, width: grande.width, bytes: grande.bytes },
                    { file: avif.file, width: avif.width, bytes: avif.bytes }
                ]
            };
            manifest.photos.push(entrada);
            porId.set(id, entrada);
            ids.push(id);
        } else {
            throw new Error('Tipo de foto inválido.');
        }
    }

    const portada = Math.min(Math.max(Number(payload.portada) || 0, 0), ids.length - 1);
    const cuerpo = Array.isArray(campos.cuerpo)
        ? campos.cuerpo.map(x => String(x).trim()).filter(Boolean)
        : String(campos.cuerpo || '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);

    let post;
    if (esNueva) {
        post = {
            slug,
            titulo: campos.titulo,
            categoria: campos.categoria,
            extracto: campos.extracto,
            cuerpo,
            portada: ids[portada],
            pos: 'center center',
            fotos: ids,
            obra: '',
            destacado: campos.destacado === true
        };
        diario.posts.push(post);
        if (post.destacado) {
            for (const p of diario.posts) if (p !== post) p.destacado = false;
        }
    } else {
        post = original;
        post.titulo = campos.titulo;
        post.categoria = campos.categoria;
        post.extracto = campos.extracto;
        post.cuerpo = cuerpo;
        post.fotos = ids;
        post.portada = ids[portada];
        if (typeof campos.destacado === 'boolean') {
            post.destacado = campos.destacado;
            if (post.destacado) {
                for (const p of diario.posts) if (p !== post) p.destacado = false;
            }
        }
    }

    if (typeof campos.enInicio === 'boolean') {
        const home = Array.isArray(diario.home) ? diario.home.filter(s => s !== slug) : [];
        if (campos.enInicio) home.push(slug);
        diario.home = home;
    }

    fs.writeFileSync(dataPath, 'window.DIARIO = ' + JSON.stringify(diario) + ';\n');
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-diario.mjs')], { cwd: ROOT, stdio: 'inherit' });
    execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-obras.mjs')], { cwd: ROOT, stdio: 'inherit' });
    console.log('Entrada publicada:', slug, '· fotos:', ids.length, '· portada:', portada + 1);
}

main().catch(err => {
    console.error('ERROR:', err && err.message ? err.message : err);
    process.exit(1);
});
