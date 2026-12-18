import fs from 'node:fs';
import path from 'node:path';

function tipoMime(nombre) {
    const n = String(nombre || '').toLowerCase();
    if (n.endsWith('.webp')) return 'image/webp';
    if (n.endsWith('.avif')) return 'image/avif';
    if (n.endsWith('.png')) return 'image/png';
    if (n.endsWith('.jpg') || n.endsWith('.jpeg')) return 'image/jpeg';
    return 'application/octet-stream';
}

export async function subirRespaldo({ worker, job, tipo, slug, titulo, datos, extras, archivos, root }) {
    const lista = [...new Set((archivos || []).filter(n => n && fs.existsSync(path.join(root, 'imagenes', n))))];
    const body = Object.assign({ tipo, slug, titulo, datos, archivos: lista }, extras || {});
    const r = await fetch(worker + '/api/trabajo/' + job + '/respaldo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    if (!r.ok) throw new Error('No se pudo crear el respaldo (' + r.status + ').');
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'No se pudo crear el respaldo.');
    for (const nombre of lista) {
        const ruta = path.join(root, 'imagenes', nombre);
        const buf = fs.readFileSync(ruta);
        const up = await fetch(worker + '/api/trabajo/' + job + '/respaldo/archivo?name=' + encodeURIComponent(nombre), {
            method: 'PUT',
            headers: { 'Content-Type': tipoMime(nombre) },
            body: buf
        });
        if (!up.ok) throw new Error('No se pudo respaldar ' + nombre + ' (' + up.status + ').');
        let uj = null;
        try { uj = await up.json(); } catch (e) { }
        if (uj && uj.ok === false) throw new Error(uj.error || ('No se pudo respaldar ' + nombre));
    }
    console.log('Respaldo guardado:', tipo, slug, '· archivos:', lista.length, '· id:', j.id);
    return j.id;
}

export async function obtenerRespaldo(worker, job) {
    const r = await fetch(worker + '/api/trabajo/' + job + '/respaldo');
    if (!r.ok) throw new Error('No se pudo leer el respaldo (' + r.status + ').');
    const j = await r.json();
    if (!j.ok || !j.respaldo) throw new Error(j.error || 'Respaldo no disponible.');
    return j.respaldo;
}

export async function descargarArchivoRespaldo(worker, job, nombre) {
    const r = await fetch(worker + '/api/trabajo/' + job + '/respaldo/archivo?name=' + encodeURIComponent(nombre));
    if (!r.ok) throw new Error('No se pudo descargar ' + nombre + ' (' + r.status + ').');
    return Buffer.from(await r.arrayBuffer());
}
