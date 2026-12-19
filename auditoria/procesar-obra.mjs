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

const dataPath = path.join(ROOT, 'obras-datos.js');
const raw = fs.readFileSync(dataPath, 'utf8');
const obras = JSON.parse(raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1));

function slugify(s) {
    return String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'obra';
}

function slugUnico(base) {
    let slug = base;
    let n = 2;
    while (obras.some(o => o.slug === slug)) slug = base + '-' + (n++);
    return slug;
}

function fotosExistentes(o) {
    if (Array.isArray(o.v) && o.v.length) {
        const mini = Array.isArray(o.vm) ? o.vm : [];
        const fallback = (Array.isArray(o.s) && o.s[0] && o.s[0][0]) || o.g;
        return o.v.map((large, i) => ({ large, mini: mini[i] || fallback }));
    }
    const mini = (Array.isArray(o.s) && o.s[0] && o.s[0][0]) || o.g;
    return [{ large: o.g, mini }];
}

function archivosDe(o) {
    const set = new Set();
    if (o.g) set.add(o.g);
    (o.s || []).forEach(p => { if (p && p[0]) set.add(p[0]); });
    (o.v || []).forEach(f => { if (f) set.add(f); });
    (o.vm || []).forEach(f => { if (f) set.add(f); });
    return set;
}

async function variante(input, ancho, nombre) {
    const salida = path.join(ROOT, 'imagenes', nombre);
    const info = await sharp(input, { animated: false })
        .rotate()
        .resize({ width: ancho, withoutEnlargement: false })
        .webp({ quality: 72, effort: 5, smartSubsample: true })
        .toFile(salida);
    return { archivo: nombre, ancho: info.width, alto: info.height };
}

async function descargarOriginal(key) {
    const r = await fetch(WORKER + '/api/trabajo/' + JOB + '/archivo?key=' + encodeURIComponent(key));
    if (!r.ok) throw new Error('No se pudo descargar la foto original (' + r.status + ').');
    return Buffer.from(await r.arrayBuffer());
}

async function main() {
    const r = await fetch(WORKER + '/api/trabajo/' + JOB);
    if (!r.ok) throw new Error('No se encontró el trabajo en el Worker (' + r.status + ').');
    const j = await r.json();
    if (!j.ok || !j.manifest) throw new Error('Manifiesto inválido.');
    const manifest = j.manifest;
    const payload = manifest.payload || {};
    const campos = payload.campos || {};
    if (payload.modo === 'restaurar') {
        const respaldo = await obtenerRespaldo(WORKER, JOB);
        if (respaldo.tipo !== 'obra' || !respaldo.datos) throw new Error('Respaldo de obra inválido.');
        const obra = respaldo.datos;
        if (!obra.slug) throw new Error('La obra respaldada no tiene slug.');
        if (obras.some(x => x.slug === obra.slug)) throw new Error('Ya existe una obra con el slug «' + obra.slug + '».');
        for (const nombre of (respaldo.archivos || [])) {
            if (!/^[A-Za-z0-9._-]+$/.test(nombre)) throw new Error('Archivo de respaldo inválido.');
            const buf = await descargarArchivoRespaldo(WORKER, JOB, nombre);
            fs.writeFileSync(path.join(ROOT, 'imagenes', nombre), buf);
        }
        const pos = Number.isInteger(respaldo.posicion) ? Math.min(Math.max(respaldo.posicion, 0), obras.length) : obras.length;
        obras.splice(pos, 0, obra);
        fs.writeFileSync(dataPath, 'window.OBRAS = ' + JSON.stringify(obras) + ';\n');

        let diarioCambio = false;
        const diarioPath = path.join(ROOT, 'diario-datos.js');
        if (fs.existsSync(diarioPath)) {
            try {
                const rd = fs.readFileSync(diarioPath, 'utf8');
                const dd = JSON.parse(rd.slice(rd.indexOf('{'), rd.lastIndexOf('}') + 1));
                for (const slug of (respaldo.enlacesDiario || [])) {
                    const post = (dd.posts || []).find(p => p.slug === slug);
                    if (post && !post.obra) {
                        post.obra = obra.slug;
                        diarioCambio = true;
                    }
                }
                if (diarioCambio) fs.writeFileSync(diarioPath, 'window.DIARIO = ' + JSON.stringify(dd) + ';\n');
            } catch (e) { }
        }
        let manifestCambio = false;
        const manifestPath = path.join(ROOT, 'auditoria', 'taller-manifest.json');
        if (fs.existsSync(manifestPath)) {
            try {
                const mm = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
                for (const photo of (mm.photos || [])) {
                    const num = parseInt(String(photo.id || '').split('-')[1], 10);
                    if ((respaldo.fotosTaller || []).includes(num) && !photo.work) {
                        photo.work = obra.slug;
                        manifestCambio = true;
                    }
                }
                if (manifestCambio) fs.writeFileSync(manifestPath, JSON.stringify(mm, null, 2) + '\n');
            } catch (e) { }
        }
        if (diarioCambio) {
            execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-diario.mjs')], { cwd: ROOT, stdio: 'inherit' });
        }
        execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-obras.mjs')], { cwd: ROOT, stdio: 'inherit' });
        console.log('Obra restaurada:', obra.slug, '· enlaces Diario:', diarioCambio, '· fotos del taller:', manifestCambio);
        return;
    }

    if (payload.modo === 'eliminar') {
        const o = obras.find(x => x.slug === payload.slug);
        if (!o) throw new Error('No se encontró la obra a eliminar.');
        const viejos = archivosDe(o);

        // Respaldo en R2 para poder restaurar desde la papelera.
        const archivosRespaldo = [];
        for (const f of viejos) {
            for (const nombre of [f, f.replace(/\.webp$/i, '.avif')]) {
                const ruta = path.join(ROOT, 'imagenes', nombre);
                if (fs.existsSync(ruta) && !archivosRespaldo.includes(nombre)) archivosRespaldo.push(nombre);
            }
        }
        const enlacesDiario = [];
        const diarioPathRespaldo = path.join(ROOT, 'diario-datos.js');
        if (fs.existsSync(diarioPathRespaldo)) {
            try {
                const rd = fs.readFileSync(diarioPathRespaldo, 'utf8');
                const dd = JSON.parse(rd.slice(rd.indexOf('{'), rd.lastIndexOf('}') + 1));
                for (const post of (dd.posts || [])) if (post.obra === payload.slug) enlacesDiario.push(post.slug);
            } catch (e) { }
        }
        const fotosTaller = [];
        const manifestPathRespaldo = path.join(ROOT, 'auditoria', 'taller-manifest.json');
        if (fs.existsSync(manifestPathRespaldo)) {
            try {
                const mm = JSON.parse(fs.readFileSync(manifestPathRespaldo, 'utf8'));
                for (const photo of (mm.photos || [])) {
                    if (photo.work === payload.slug) {
                        const num = parseInt(String(photo.id || '').split('-')[1], 10);
                        if (Number.isFinite(num)) fotosTaller.push(num);
                    }
                }
            } catch (e) { }
        }
        await subirRespaldo({
            worker: WORKER,
            job: JOB,
            tipo: 'obra',
            slug: payload.slug,
            titulo: o.t || payload.slug,
            datos: o,
            extras: { posicion: obras.indexOf(o), enlacesDiario, fotosTaller },
            archivos: archivosRespaldo,
            root: ROOT
        });

        obras.splice(obras.indexOf(o), 1);
        const pagina = path.join(ROOT, 'obras', payload.slug + '.html');
        if (fs.existsSync(pagina)) fs.unlinkSync(pagina);
        const ogVieja = path.join(ROOT, 'imagenes', 'og-obra-' + payload.slug + '.jpg');
        if (fs.existsSync(ogVieja)) fs.unlinkSync(ogVieja);
        const historiaVieja = path.join(ROOT, 'imagenes', 'story-obra-' + payload.slug + '.jpg');
        if (fs.existsSync(historiaVieja)) fs.unlinkSync(historiaVieja);
        fs.writeFileSync(dataPath, 'window.OBRAS = ' + JSON.stringify(obras) + ';\n');

        // Limpiar enlaces del Diario y referencias de fotos del taller a esta obra.
        let diarioCambio = false;
        let manifestCambio = false;
        const diarioPath = path.join(ROOT, 'diario-datos.js');
        if (fs.existsSync(diarioPath)) {
            const rawDiario = fs.readFileSync(diarioPath, 'utf8');
            const diario = JSON.parse(rawDiario.slice(rawDiario.indexOf('{'), rawDiario.lastIndexOf('}') + 1));
            for (const post of diario.posts || []) {
                if (post.obra === payload.slug) {
                    post.obra = '';
                    diarioCambio = true;
                }
            }
            if (diarioCambio) {
                fs.writeFileSync(diarioPath, 'window.DIARIO = ' + JSON.stringify(diario) + ';\n');
            }
        }
        const manifestPath = path.join(ROOT, 'auditoria', 'taller-manifest.json');
        if (fs.existsSync(manifestPath)) {
            const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
            for (const photo of m.photos || []) {
                if (photo.work === payload.slug) {
                    photo.work = null;
                    manifestCambio = true;
                }
            }
            if (manifestCambio) {
                fs.writeFileSync(manifestPath, JSON.stringify(m, null, 2) + '\n');
            }
        }
        if (diarioCambio || manifestCambio) {
            execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-diario.mjs')], { cwd: ROOT, stdio: 'inherit' });
        }
        execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-obras.mjs')], { cwd: ROOT, stdio: 'inherit' });
        const refs = crearIndiceReferencias(ROOT);
        const usados = new Set();
        for (const x of obras) for (const f of archivosDe(x)) usados.add(f);
        let conservadas = 0;
        for (const f of viejos) {
            if (usados.has(f)) continue;
            for (const nombre of [f, f.replace(/\.webp$/i, '.avif')]) {
                if (refs.referencias.has(nombre)) {
                    conservadas++;
                    continue;
                }
                const ruta = path.join(ROOT, 'imagenes', nombre);
                if (fs.existsSync(ruta)) fs.unlinkSync(ruta);
            }
        }
        console.log('Obra eliminada:', payload.slug, '· enlaces limpiados en Diario:', diarioCambio, '· fotos del taller:', manifestCambio, '· imágenes conservadas por referencia:', conservadas);
        return;
    }

    const esNueva = payload.modo === 'crear';
    const original = esNueva ? null : obras.find(o => o.slug === payload.slug);
    if (!esNueva && !original) throw new Error('No se encontró la obra a editar.');

    const cambiosFotos = esNueva || payload.cambiosFotos !== false;

    // Cambio solo de textos: se conservan exactamente las imágenes actuales.
    if (!cambiosFotos) {
        original.t = campos.t;
        original.te = campos.te;
        original.m = campos.m || '';
        original.c = campos.c || original.c;
        if (typeof campos.cl === 'string' && campos.cl.trim()) original.cl = campos.cl.trim();
        if (typeof campos.alt === 'string' && campos.alt.trim()) original.alt = campos.alt.trim();
        fs.writeFileSync(dataPath, 'window.OBRAS = ' + JSON.stringify(obras) + ';\n');
        execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-obras.mjs')], { cwd: ROOT, stdio: 'inherit' });
        console.log('Obra actualizada (solo textos):', original.slug);
        return;
    }

    const slug = esNueva ? slugUnico(slugify(campos.t)) : original.slug;
    const fotosPayload = Array.isArray(payload.fotos) ? payload.fotos : [];
    const existentes = original ? fotosExistentes(original) : [];
    const entradas = [];

    for (const f of fotosPayload) {
        if (f && f.tipo === 'existente') {
            const e = existentes[Number(f.indice)];
            if (!e) throw new Error('Índice de foto existente inválido.');
            entradas.push({ tipo: 'existente', large: e.large, mini: e.mini });
        } else if (f && f.tipo === 'nueva') {
            if (!f.key || !manifest.keys.includes(f.key)) throw new Error('Foto nueva no permitida.');
            const buf = await descargarOriginal(f.key);
            entradas.push({ tipo: 'nueva', key: f.key, nombre: f.nombre || 'foto', buf });
        } else {
            throw new Error('Tipo de foto inválido.');
        }
    }
    if (!entradas.length) throw new Error('La obra necesita al menos una foto.');

    const prefijo = slug + '-app-' + JOB.slice(0, 8);
    const largos = [];
    const minis = [];

    for (let i = 0; i < entradas.length; i++) {
        const e = entradas[i];
        if (e.tipo === 'existente') {
            largos.push(e.large);
            minis.push(e.mini);
        } else {
            const v400 = await variante(e.buf, 400, prefijo + '-' + i + '-400.webp');
            const v1400 = await variante(e.buf, 1400, prefijo + '-' + i + '-1400.webp');
            e.nuevo400 = v400.archivo;
            e.nuevo1400 = v1400.archivo;
            largos.push(v1400.archivo);
            minis.push(v400.archivo);
        }
    }

    const portada = Math.min(Math.max(Number(payload.portada) || 0, 0), entradas.length - 1);
    const cover = entradas[portada];
    const coverInput = cover.tipo === 'existente' ? path.join(ROOT, 'imagenes', cover.large) : cover.buf;
    if (cover.tipo === 'existente' && !fs.existsSync(coverInput)) throw new Error('No se encontró la imagen de portada actual.');
    const c400 = await variante(coverInput, 400, prefijo + '-cover-400.webp');
    const c800 = await variante(coverInput, 800, prefijo + '-cover-800.webp');
    const coverLarge = cover.tipo === 'existente' ? cover.large : cover.nuevo1400;

    const nuevo = {
        t: campos.t,
        te: campos.te,
        m: campos.m || '',
        c: campos.c || 'oleo',
        cl: (campos.cl && String(campos.cl).trim()) ? String(campos.cl).trim() : '',
        g: coverLarge,
        s: [[c400.archivo, '400'], [c800.archivo, '800']],
        w: c800.ancho,
        h: c800.alto,
        v: largos,
        vm: minis,
        alt: (campos.alt && campos.alt.trim()) ? campos.alt.trim() : (campos.t + ' — ' + campos.te),
        slug
    };

    const viejos = original ? archivosDe(original) : new Set();
    if (esNueva) obras.push(nuevo);
    else obras[obras.indexOf(original)] = nuevo;

    fs.writeFileSync(dataPath, 'window.OBRAS = ' + JSON.stringify(obras) + ';\n');
    execFileSync(process.execPath, [path.join(ROOT, 'auditoria', 'generar-obras.mjs')], { cwd: ROOT, stdio: 'inherit' });

    // Limpiar imágenes antiguas solo si ya no están referenciadas en ninguna página.
    if (original) {
        const refs = crearIndiceReferencias(ROOT);
        const usados = new Set();
        for (const x of obras) for (const f of archivosDe(x)) usados.add(f);
        for (const f of viejos) {
            if (usados.has(f)) continue;
            for (const nombre of [f, f.replace(/\.webp$/i, '.avif')]) {
                if (refs.referencias.has(nombre)) continue;
                const p = path.join(ROOT, 'imagenes', nombre);
                if (fs.existsSync(p)) fs.unlinkSync(p);
            }
        }
    }
    console.log('Obra publicada:', slug, '· fotos:', largos.length, '· portada:', portada + 1);
}

main().catch(err => {
    console.error('ERROR:', err && err.message ? err.message : err);
    process.exit(1);
});
