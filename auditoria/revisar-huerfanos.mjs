import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const LIMPIAR = process.argv.includes('--limpiar');
const omitirDirs = new Set(['.git', 'node_modules', 'imagenes', 'app', 'contenido-app', 'panel-ga4', 'panel-contenido', 'iconos']);
const extensionesTexto = /\.(html|css|js|json|mjs)$/i;
const referencias = new Set();

function recorrer(dir) {
    for (const nombre of fs.readdirSync(dir)) {
        if (omitirDirs.has(nombre)) continue;
        const ruta = path.join(dir, nombre);
        const st = fs.statSync(ruta);
        if (st.isDirectory()) {
            recorrer(ruta);
            continue;
        }
        if (!extensionesTexto.test(nombre)) continue;
        if (nombre === 'huerfanos.json') continue;
        try {
            const texto = fs.readFileSync(ruta, 'utf8');
            for (const m of texto.matchAll(/[A-Za-z0-9._-]+\.(?:webp|avif)/gi)) referencias.add(m[0]);
            for (const m of texto.matchAll(/(?:imagenes\/)([A-Za-z0-9._-]+)/g)) referencias.add(m[1]);
        } catch (e) { }
    }
}

recorrer(ROOT);
const carpeta = path.join(ROOT, 'imagenes');
const archivos = fs.readdirSync(carpeta).filter(f => /\.(webp|avif)$/i.test(f)).sort();
const huerfanos = archivos.filter(f => !referencias.has(f));

console.log(`Imágenes webp/avif revisadas: ${archivos.length}`);
console.log(`Imágenes huérfanas: ${huerfanos.length}`);
for (const f of huerfanos) console.log('  ' + f);

const reporte = {
    actualizado: new Date().toISOString(),
    total: archivos.length,
    huerfanos,
    limpiado: LIMPIAR
};
fs.mkdirSync(path.join(ROOT, 'auditoria'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'auditoria', 'huerfanos.json'), JSON.stringify(reporte, null, 2) + '\n');

if (LIMPIAR && huerfanos.length) {
    for (const f of huerfanos) fs.unlinkSync(path.join(carpeta, f));
    console.log(`Eliminadas ${huerfanos.length} imágenes huérfanas.`);
}
