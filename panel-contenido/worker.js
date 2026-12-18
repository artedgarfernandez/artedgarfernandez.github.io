// Worker contenido v0.5
const WORKER_VERSION = 'v0.5';
const PAPELERA_DIAS = 30;
const OWNER = 'artedgarfernandez';
const REPO = 'artedgarfernandez.github.io';

const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
};

function json(obj, status = 200) {
    return new Response(JSON.stringify(obj), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS }
    });
}

async function validarToken(request) {
    const auth = request.headers.get('Authorization') || '';
    const token = auth.replace(/^Bearer\s+/i, '').trim();
    if (!token) return { ok: false, error: 'Falta el token de GitHub.' };
    try {
        const r = await fetch('https://api.github.com/user', {
            headers: {
                Authorization: 'Bearer ' + token,
                Accept: 'application/vnd.github+json',
                'User-Agent': 'panel-contenido'
            }
        });
        if (!r.ok) return { ok: false, error: 'Token de GitHub inválido o caducado.' };
        const u = await r.json();
        if (u.login !== OWNER) return { ok: false, error: 'Este token no pertenece a la cuenta del portafolio.' };
        return { ok: true, token };
    } catch (e) {
        return { ok: false, error: 'No se pudo verificar el token con GitHub.' };
    }
}

async function subir(request, env) {
    const auth = await validarToken(request);
    if (!auth.ok) return json({ ok: false, error: auth.error }, 401);

    const ct = request.headers.get('Content-Type') || '';
    if (!ct.includes('multipart/form-data')) return json({ ok: false, error: 'Formato de subida inválido.' }, 400);

    let form;
    try { form = await request.formData(); } catch (e) { return json({ ok: false, error: 'No se pudo leer el archivo.' }, 400); }
    const file = form.get('archivo');
    if (!file || typeof file.arrayBuffer !== 'function') return json({ ok: false, error: 'Falta el archivo.' }, 400);
    if (file.size > 25 * 1024 * 1024) return json({ ok: false, error: 'La foto supera 25 MB.' }, 413);

    const type = (file.type || '').toLowerCase();
    if (!/^image\/(jpeg|jpg|png|webp|heic|heif)$/.test(type)) {
        return json({ ok: false, error: 'Formato no soportado. Usa JPG, PNG, WebP o HEIC.' }, 415);
    }
    const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : type.includes('heic') ? 'heic' : type.includes('heif') ? 'heif' : 'jpg';
    const key = 'originales/' + crypto.randomUUID() + '.' + ext;
    const buf = await file.arrayBuffer();
    await env.ORIGINALES.put(key, buf, { httpMetadata: { contentType: type } });
    return json({ ok: true, key, nombre: file.name || ('foto.' + ext) });
}

async function publicar(request, env) {
    const auth = await validarToken(request);
    if (!auth.ok) return json({ ok: false, error: auth.error }, 401);

    let body;
    try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'Datos inválidos.' }, 400); }
    if (!body || !['crear', 'editar', 'eliminar'].includes(body.modo)) return json({ ok: false, error: 'Modo de publicación inválido.' }, 400);
    const esEliminar = body.modo === 'eliminar';
    const campos = body.campos || {};
    if (esEliminar && !body.slug) return json({ ok: false, error: 'Falta el slug de la obra a eliminar.' }, 400);
    if (!esEliminar && (!campos.t || !campos.te)) return json({ ok: false, error: 'Título y técnica son obligatorios.' }, 400);
    if (body.modo === 'editar' && !body.slug) return json({ ok: false, error: 'Falta el slug de la obra.' }, 400);
    const fotos = esEliminar ? [] : (Array.isArray(body.fotos) ? body.fotos : []);
    if (!esEliminar && !fotos.length) return json({ ok: false, error: 'La obra necesita al menos una foto.' }, 400);

    const keys = [];
    for (const f of fotos) {
        if (f && f.tipo === 'nueva' && f.key) {
            if (!/^originales\/[A-Za-z0-9.-]+$/.test(f.key)) return json({ ok: false, error: 'Referencia de foto inválida.' }, 400);
            keys.push(f.key);
        }
    }
    for (const key of keys) {
        const head = await env.ORIGINALES.head(key);
        if (!head) return json({ ok: false, error: 'Una de las fotos ya no está disponible. Vuelve a subirla.' }, 400);
    }

    const jobToken = crypto.randomUUID();
    const manifest = {
        jobToken,
        payload: body,
        keys,
        createdAt: new Date().toISOString(),
        estado: 'procesando'
    };
    await env.ORIGINALES.put('trabajos/' + jobToken + '.json', JSON.stringify(manifest), {
        httpMetadata: { contentType: 'application/json' }
    });

    let r;
    try {
        r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/dispatches`, {
            method: 'POST',
            headers: {
                Authorization: 'Bearer ' + auth.token,
                Accept: 'application/vnd.github+json',
                'Content-Type': 'application/json',
                'User-Agent': 'panel-contenido'
            },
            body: JSON.stringify({ event_type: 'publicar-obra', client_payload: { jobToken } })
        });
    } catch (e) {
        return json({ ok: false, error: 'No se pudo contactar con GitHub.' }, 502);
    }
    if (!r.ok) {
        let msg = '';
        try { const j = await r.json(); msg = j.message || ''; } catch (e) { }
        return json({ ok: false, error: 'GitHub rechazó la publicación (' + r.status + ')' + (msg ? ': ' + msg : '.') }, 502);
    }
    return json({ ok: true, jobToken });
}

function nombreArchivoSeguro(nombre) {
    return typeof nombre === 'string' && /^[A-Za-z0-9._-]+$/.test(nombre) && !nombre.startsWith('.');
}

function tipoContenidoArchivo(nombre) {
    const n = String(nombre || '').toLowerCase();
    if (n.endsWith('.webp')) return 'image/webp';
    if (n.endsWith('.avif')) return 'image/avif';
    if (n.endsWith('.png')) return 'image/png';
    if (n.endsWith('.jpg') || n.endsWith('.jpeg')) return 'image/jpeg';
    if (n.endsWith('.json')) return 'application/json';
    return 'application/octet-stream';
}

async function borrarRespaldo(env, id, record) {
    if (!env.ORIGINALES || !id) return;
    if (record && Array.isArray(record.archivos)) {
        for (const nombre of record.archivos) {
            if (nombreArchivoSeguro(nombre)) await env.ORIGINALES.delete('papelera/' + id + '/' + nombre);
        }
    }
    await env.ORIGINALES.delete('papelera/' + id + '.json');
}

async function listarPapelera(request, env) {
    const auth = await validarToken(request);
    if (!auth.ok) return json({ ok: false, error: auth.error }, 401);
    const objetos = await listarObjetos(env, 'papelera/');
    const items = [];
    for (const objeto of objetos) {
        if (!/^papelera\/[a-f0-9-]{36}\.json$/i.test(objeto.key)) continue;
        try {
            const guardado = await env.ORIGINALES.get(objeto.key);
            if (!guardado) continue;
            const r = JSON.parse(await guardado.text());
            if (!r || !r.id) continue;
            if (r.expira && Date.parse(r.expira) < Date.now()) continue;
            items.push({
                id: r.id,
                tipo: r.tipo,
                slug: r.slug,
                titulo: r.titulo || r.slug,
                eliminado: r.eliminado || '',
                expira: r.expira || '',
                archivos: Array.isArray(r.archivos) ? r.archivos.length : 0
            });
        } catch (e) { }
    }
    items.sort((a, b) => String(b.eliminado).localeCompare(String(a.eliminado)));
    return json({ ok: true, items, dias: PAPELERA_DIAS });
}

async function accionPapelera(request, url, env) {
    const auth = await validarToken(request);
    if (!auth.ok) return json({ ok: false, error: auth.error }, 401);
    const parts = url.pathname.split('/').filter(Boolean);
    const id = parts[2] || '';
    if (!/^[a-f0-9-]{36}$/i.test(id)) return json({ ok: false, error: 'Respaldo no encontrado.' }, 404);
    const recordObj = await env.ORIGINALES.get('papelera/' + id + '.json');
    if (!recordObj) return json({ ok: false, error: 'Respaldo no encontrado.' }, 404);
    let record = null;
    try { record = JSON.parse(await recordObj.text()); } catch (e) { return json({ ok: false, error: 'Respaldo inválido.' }, 500); }
    if (!record) return json({ ok: false, error: 'Respaldo inválido.' }, 500);

    if (request.method === 'DELETE' && parts.length === 3) {
        await borrarRespaldo(env, id, record);
        return json({ ok: true });
    }

    if (request.method === 'POST' && parts[3] === 'restaurar' && parts.length === 4) {
        if (record.expira && Date.parse(record.expira) < Date.now()) {
            return json({ ok: false, error: 'El respaldo expiró y ya no se puede restaurar.' }, 410);
        }
        const jobToken = crypto.randomUUID();
        const eventType = record.tipo === 'diario' ? 'publicar-diario' : 'publicar-obra';
        const manifest = {
            jobToken,
            payload: { modo: 'restaurar', respaldoId: id },
            keys: [],
            createdAt: new Date().toISOString(),
            estado: 'procesando',
            respaldoId: id,
            consumirRespaldo: true
        };
        await env.ORIGINALES.put('trabajos/' + jobToken + '.json', JSON.stringify(manifest), { httpMetadata: { contentType: 'application/json' } });
        let r;
        try {
            r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/dispatches`, {
                method: 'POST',
                headers: {
                    Authorization: 'Bearer ' + auth.token,
                    Accept: 'application/vnd.github+json',
                    'Content-Type': 'application/json',
                    'User-Agent': 'panel-contenido'
                },
                body: JSON.stringify({ event_type: eventType, client_payload: { jobToken } })
            });
        } catch (e) {
            await env.ORIGINALES.delete('trabajos/' + jobToken + '.json');
            return json({ ok: false, error: 'No se pudo contactar con GitHub.' }, 502);
        }
        if (!r.ok) {
            await env.ORIGINALES.delete('trabajos/' + jobToken + '.json');
            let msg = '';
            try { const j = await r.json(); msg = j.message || ''; } catch (e) { }
            return json({ ok: false, error: 'GitHub rechazó la restauración (' + r.status + ')' + (msg ? ': ' + msg : '.') }, 502);
        }
        return json({ ok: true, jobToken, tipo: record.tipo, slug: record.slug });
    }

    return json({ ok: false, error: 'No encontrado.' }, 404);
}

async function trabajo(request, url, env) {
    const parts = url.pathname.split('/').filter(Boolean);
    const token = parts[2];
    if (!token || !/^[a-f0-9-]{36}$/i.test(token)) return json({ ok: false, error: 'Trabajo no encontrado.' }, 404);
    const manifestKey = 'trabajos/' + token + '.json';

    if (parts[3] === 'fallo' && request.method === 'POST') {
        const obj = await env.ORIGINALES.get(manifestKey);
        if (obj) {
            let m = null;
            try { m = JSON.parse(await obj.text()); } catch (e) { }
            if (m) {
                let body = null;
                try { body = await request.json(); } catch (e) { }
                m.estado = 'error';
                m.error = (body && body.error) ? String(body.error) : 'No se pudo procesar la publicación.';
                await env.ORIGINALES.put(manifestKey, JSON.stringify(m), { httpMetadata: { contentType: 'application/json' } });
            }
        }
        return json({ ok: true });
    }

    if (parts[3] === 'limpiar' && request.method === 'POST') {
        const obj = await env.ORIGINALES.get(manifestKey);
        if (obj) {
            let m = null;
            try { m = JSON.parse(await obj.text()); } catch (e) { }
            if (m && Array.isArray(m.keys)) {
                for (const key of m.keys) await env.ORIGINALES.delete(key);
            }
            if (m && m.consumirRespaldo && m.respaldoId) {
                try {
                    const rec = await env.ORIGINALES.get('papelera/' + m.respaldoId + '.json');
                    let record = null;
                    if (rec) record = JSON.parse(await rec.text());
                    await borrarRespaldo(env, m.respaldoId, record);
                } catch (e) { }
            }
            await env.ORIGINALES.delete(manifestKey);
        }
        return json({ ok: true });
    }

    const obj = await env.ORIGINALES.get(manifestKey);
    if (!obj) return json({ ok: false, error: 'Trabajo no encontrado.' }, 404);
    const raw = await obj.text();
    let manifest;
    try { manifest = JSON.parse(raw); } catch (e) { return json({ ok: false, error: 'Trabajo inválido.' }, 500); }

    if (parts[3] === 'respaldo' && parts.length === 4 && request.method === 'POST') {
        let body = null;
        try { body = await request.json(); } catch (e) { }
        if (!body || (body.tipo !== 'obra' && body.tipo !== 'diario') || !body.slug || !body.datos) {
            return json({ ok: false, error: 'Respaldo inválido.' }, 400);
        }
        const archivos = Array.isArray(body.archivos) ? body.archivos.filter(nombreArchivoSeguro) : [];
        const id = crypto.randomUUID();
        const ahora = Date.now();
        const record = {
            id,
            tipo: body.tipo,
            slug: String(body.slug),
            titulo: String(body.titulo || body.slug),
            datos: body.datos,
            archivos,
            posicion: Number.isInteger(body.posicion) ? body.posicion : undefined,
            enlacesDiario: Array.isArray(body.enlacesDiario) ? body.enlacesDiario : undefined,
            fotosTaller: Array.isArray(body.fotosTaller) ? body.fotosTaller : undefined,
            fotos: Array.isArray(body.fotos) ? body.fotos : undefined,
            enInicio: body.enInicio === true,
            destacado: body.destacado === true,
            eliminado: new Date(ahora).toISOString(),
            expira: new Date(ahora + PAPELERA_DIAS * 24 * 60 * 60 * 1000).toISOString()
        };
        await env.ORIGINALES.put('papelera/' + id + '.json', JSON.stringify(record), { httpMetadata: { contentType: 'application/json' } });
        manifest.respaldoId = id;
        await env.ORIGINALES.put(manifestKey, JSON.stringify(manifest), { httpMetadata: { contentType: 'application/json' } });
        return json({ ok: true, id, expira: record.expira });
    }

    if (parts[3] === 'respaldo' && parts[4] === 'archivo' && parts.length === 5) {
        const name = url.searchParams.get('name') || '';
        if (!nombreArchivoSeguro(name)) return json({ ok: false, error: 'Archivo inválido.' }, 400);
        if (!manifest.respaldoId) return json({ ok: false, error: 'Respaldo no disponible.' }, 404);
        const recObj = await env.ORIGINALES.get('papelera/' + manifest.respaldoId + '.json');
        if (!recObj) return json({ ok: false, error: 'Respaldo no encontrado.' }, 404);
        let record = null;
        try { record = JSON.parse(await recObj.text()); } catch (e) { }
        if (!record || !Array.isArray(record.archivos) || !record.archivos.includes(name)) {
            return json({ ok: false, error: 'Archivo no permitido.' }, 403);
        }
        const key = 'papelera/' + manifest.respaldoId + '/' + name;
        if (request.method === 'GET') {
            const file = await env.ORIGINALES.get(key);
            if (!file) return json({ ok: false, error: 'Archivo no encontrado.' }, 404);
            return new Response(file.body, {
                headers: {
                    'Content-Type': (file.httpMetadata && file.httpMetadata.contentType) || tipoContenidoArchivo(name),
                    'Cache-Control': 'no-store'
                }
            });
        }
        if (request.method === 'PUT' || request.method === 'POST') {
            const buf = await request.arrayBuffer();
            if (buf.byteLength > 30 * 1024 * 1024) return json({ ok: false, error: 'Archivo demasiado grande.' }, 413);
            await env.ORIGINALES.put(key, buf, { httpMetadata: { contentType: request.headers.get('Content-Type') || tipoContenidoArchivo(name) } });
            return json({ ok: true });
        }
        return json({ ok: false, error: 'Método no permitido.' }, 405);
    }

    if (parts[3] === 'respaldo' && parts.length === 4 && request.method === 'GET') {
        if (!manifest.respaldoId) return json({ ok: false, error: 'Respaldo no disponible.' }, 404);
        const recObj = await env.ORIGINALES.get('papelera/' + manifest.respaldoId + '.json');
        if (!recObj) return json({ ok: false, error: 'Respaldo no encontrado.' }, 404);
        let respaldo = null;
        try { respaldo = JSON.parse(await recObj.text()); } catch (e) { }
        if (!respaldo) return json({ ok: false, error: 'Respaldo inválido.' }, 500);
        return json({ ok: true, respaldo });
    }

    if (parts[3] === 'archivo' && parts.length === 4) {
        const key = url.searchParams.get('key') || '';
        if (!manifest.keys.includes(key)) return json({ ok: false, error: 'Archivo no permitido.' }, 403);
        const file = await env.ORIGINALES.get(key);
        if (!file) return json({ ok: false, error: 'Archivo no encontrado.' }, 404);
        return new Response(file.body, {
            headers: {
                'Content-Type': (file.httpMetadata && file.httpMetadata.contentType) || 'application/octet-stream',
                'Cache-Control': 'no-store'
            }
        });
    }

    if (parts.length === 3) return json({ ok: true, manifest });
    return json({ ok: false, error: 'No encontrado.' }, 404);
}

async function publicarDiario(request, env) {
    const auth = await validarToken(request);
    if (!auth.ok) return json({ ok: false, error: auth.error }, 401);

    let body;
    try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'Datos inválidos.' }, 400); }
    if (!body || !['crear', 'editar', 'eliminar'].includes(body.modo)) return json({ ok: false, error: 'Modo de publicación inválido.' }, 400);
    const esEliminar = body.modo === 'eliminar';
    if ((esEliminar || body.modo === 'editar') && !body.slug) return json({ ok: false, error: 'Falta el slug de la entrada.' }, 400);
    const campos = body.campos || {};
    if (!esEliminar && (!campos.titulo || !campos.categoria || !campos.extracto)) {
        return json({ ok: false, error: 'Título, categoría y extracto son obligatorios.' }, 400);
    }
    const fotos = esEliminar ? [] : (Array.isArray(body.fotos) ? body.fotos : []);
    if (!esEliminar && !fotos.length) return json({ ok: false, error: 'La entrada necesita al menos una foto.' }, 400);

    const keys = [];
    for (const f of fotos) {
        if (f && f.tipo === 'nueva' && f.key) {
            if (!/^originales\/[A-Za-z0-9.-]+$/.test(f.key)) return json({ ok: false, error: 'Referencia de foto inválida.' }, 400);
            keys.push(f.key);
        }
    }
    for (const key of keys) {
        const head = await env.ORIGINALES.head(key);
        if (!head) return json({ ok: false, error: 'Una foto ya no está disponible. Vuelve a subirla.' }, 400);
    }
    const jobToken = crypto.randomUUID();
    const manifest = { jobToken, payload: body, keys, createdAt: new Date().toISOString(), estado: 'procesando' };
    await env.ORIGINALES.put('trabajos/' + jobToken + '.json', JSON.stringify(manifest), { httpMetadata: { contentType: 'application/json' } });
    let r;
    try {
        r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/dispatches`, {
            method: 'POST',
            headers: {
                Authorization: 'Bearer ' + auth.token,
                Accept: 'application/vnd.github+json',
                'Content-Type': 'application/json',
                'User-Agent': 'panel-contenido'
            },
            body: JSON.stringify({ event_type: 'publicar-diario', client_payload: { jobToken } })
        });
    } catch (e) {
        return json({ ok: false, error: 'No se pudo contactar con GitHub.' }, 502);
    }
    if (!r.ok) {
        let msg = '';
        try { const j = await r.json(); msg = j.message || ''; } catch (e) { }
        return json({ ok: false, error: 'GitHub rechazó la publicación (' + r.status + ')' + (msg ? ': ' + msg : '.') }, 502);
    }
    return json({ ok: true, jobToken });
}

const VEINTICUATRO_HORAS = 24 * 60 * 60 * 1000;
const SEIS_HORAS = 6 * 60 * 60 * 1000;

async function listarObjetos(env, prefix) {
    const objetos = [];
    let cursor;
    do {
        const r = await env.ORIGINALES.list({ prefix, cursor, limit: 1000 });
        objetos.push(...(r.objects || []));
        cursor = r.truncated ? r.cursor : undefined;
    } while (cursor);
    return objetos;
}

async function limpiarTrabajosAntiguos(env) {
    if (!env.ORIGINALES) return;
    const ahora = Date.now();
    const clavesVivas = new Set();
    const manifiestos = await listarObjetos(env, 'trabajos/');
    for (const objeto of manifiestos) {
        let manifiesto = null;
        try {
            const guardado = await env.ORIGINALES.get(objeto.key);
            if (guardado) manifiesto = JSON.parse(await guardado.text());
        } catch (e) { }
        if (!manifiesto) {
            await env.ORIGINALES.delete(objeto.key);
            continue;
        }
        const creado = Date.parse(manifiesto.createdAt || '') || (objeto.uploaded ? objeto.uploaded.getTime() : 0);
        const edad = ahora - creado;
        const limite = manifiesto.estado === 'error' ? SEIS_HORAS : VEINTICUATRO_HORAS;
        if (edad > limite) {
            for (const key of (manifiesto.keys || [])) await env.ORIGINALES.delete(key);
            await env.ORIGINALES.delete(objeto.key);
        } else {
            for (const key of (manifiesto.keys || [])) clavesVivas.add(key);
        }
    }
    const originales = await listarObjetos(env, 'originales/');
    for (const objeto of originales) {
        if (clavesVivas.has(objeto.key)) continue;
        const subido = objeto.uploaded ? objeto.uploaded.getTime() : 0;
        if (ahora - subido > VEINTICUATRO_HORAS) {
            await env.ORIGINALES.delete(objeto.key);
        }
    }
    const papelera = await listarObjetos(env, 'papelera/');
    const registros = new Map();
    for (const objeto of papelera) {
        if (!/^papelera\/[a-f0-9-]{36}\.json$/i.test(objeto.key)) continue;
        try {
            const guardado = await env.ORIGINALES.get(objeto.key);
            if (!guardado) continue;
            const rec = JSON.parse(await guardado.text());
            if (rec && rec.id) registros.set(rec.id, rec);
        } catch (e) { }
    }
    for (const [id, rec] of registros) {
        const expira = Date.parse(rec.expira || '');
        if (isFinite(expira) && expira < ahora) {
            await borrarRespaldo(env, id, rec);
        }
    }
}

async function saludWorker(env) {
    const out = {
        ok: true,
        servicio: 'panel-contenido',
        version: WORKER_VERSION,
        tiempo: new Date().toISOString(),
        r2: { ok: false },
        limpieza: { cron: '0 4 * * *', ultima: null }
    };
    if (!env.ORIGINALES) {
        out.ok = false;
        out.r2 = { ok: false, error: 'Falta el binding ORIGINALES.' };
        return out;
    }
    try {
        const t0 = Date.now();
        await env.ORIGINALES.list({ limit: 1 });
        out.r2 = { ok: true, ms: Date.now() - t0 };
    } catch (e) {
        out.ok = false;
        out.r2 = { ok: false, error: String(e && e.message ? e.message : e) };
    }
    try {
        const guardado = await env.ORIGINALES.get('salud/limpieza.json');
        if (guardado) out.limpieza.ultima = JSON.parse(await guardado.text());
    } catch (e) {
        out.limpieza.error = String(e && e.message ? e.message : e);
    }
    return out;
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
        try {
            if (url.pathname === '/api/health' || url.pathname === '/api/salud') {
                const res = await saludWorker(env);
                return json(res, res.ok ? 200 : 503);
            }
            if (url.pathname === '/api/subir' && request.method === 'POST') return await subir(request, env);
            if (url.pathname === '/api/publicar-obra' && request.method === 'POST') return await publicar(request, env);
            if (url.pathname === '/api/publicar-diario' && request.method === 'POST') return await publicarDiario(request, env);
            if (url.pathname === '/api/papelera' && request.method === 'GET') return await listarPapelera(request, env);
            if (url.pathname.startsWith('/api/papelera/')) return await accionPapelera(request, url, env);
            if (url.pathname.startsWith('/api/trabajo/')) return await trabajo(request, url, env);
            return json({ ok: false, error: 'No encontrado.' }, 404);
        } catch (e) {
            return json({ ok: false, error: String(e && e.message ? e.message : e) }, 500);
        }
    },

    async scheduled(event, env, ctx) {
        ctx.waitUntil((async () => {
            const inicio = Date.now();
            let ok = true;
            let error = '';
            try {
                await limpiarTrabajosAntiguos(env);
            } catch (e) {
                ok = false;
                error = String(e && e.message ? e.message : e);
            }
            try {
                if (env.ORIGINALES) {
                    await env.ORIGINALES.put('salud/limpieza.json', JSON.stringify({
                        ejecutada: new Date().toISOString(),
                        cron: event && event.cron ? event.cron : '',
                        ok,
                        error: error || undefined,
                        duracionMs: Date.now() - inicio
                    }), { httpMetadata: { contentType: 'application/json' } });
                }
            } catch (e) { }
        })());
    }
};
