import fs from 'node:fs';
import path from 'node:path';

const OMITIR_DIRS = new Set(['.git', 'node_modules', 'imagenes', 'app', 'contenido-app', 'panel-ga4', 'panel-contenido', 'iconos', '.github']);
const EXTS = /\.(html|css|js|json)$/i;
const EXCLUIR_FIJOS = new Set(['auditoria/huerfanos.json', 'auditoria/imagenes-rotas.json']);
const PATRON = /[A-Za-z0-9._-]+\.(?:webp|avif|jpe?g|png|gif|svg|ico)/gi;

export function crearIndiceReferencias(root, opciones = {}) {
    const excluir = new Set((opciones.excluir || []).map(x => String(x).replace(/\\/g, '/').replace(/^\.\//, '')));
    const referencias = new Set();
    const detalle = new Map();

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
            if (EXCLUIR_FIJOS.has(relPath) || excluir.has(relPath)) continue;
            let texto;
            try { texto = fs.readFileSync(path.join(dir, ent.name), 'utf8'); } catch (e) { continue; }
            const tokens = texto.match(PATRON) || [];
            for (const token of tokens) {
                referencias.add(token);
                if (!detalle.has(token)) detalle.set(token, new Set());
                detalle.get(token).add(relPath);
            }
        }
    }

    recorrer(root, '');
    return { referencias, detalle };
}
