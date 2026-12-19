import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const DIR = path.join(ROOT, 'imagenes');
const MIN_BYTES = 50 * 1024;
const archivos = fs.readdirSync(DIR).filter(f => /\.(webp|avif)$/i.test(f)).sort();
const candidatos = archivos.filter(f => fs.statSync(path.join(DIR, f)).size >= MIN_BYTES);
let antes = 0;
let despues = 0;
let procesadas = 0;
const cambios = [];
const mapa = new Map();

for (const f of archivos) {
    const ruta = path.join(DIR, f);
    const st = fs.statSync(ruta);
    antes += st.size;
    if (st.size < MIN_BYTES) {
        despues += st.size;
        continue;
    }
    const ext = path.extname(f).toLowerCase();
    const tmp = path.join(DIR, '.opt-tmp-' + process.pid + '-' + f);
    try {
        const img = sharp(ruta, { animated: false });
        if (ext === '.webp') await img.webp({ quality: 72, effort: 5, smartSubsample: true }).toFile(tmp);
        else await img.avif({ quality: 45 }).toFile(tmp);
        const nuevo = fs.statSync(tmp).size;
        if (nuevo < Math.floor(st.size * 0.95)) {
            fs.renameSync(tmp, ruta);
            cambios.push({ archivo: f, antes: st.size, despues: nuevo });
            mapa.set(f, nuevo);
            despues += nuevo;
        } else {
            try { fs.unlinkSync(tmp); } catch (e) { }
            despues += st.size;
        }
    } catch (e) {
        try { fs.unlinkSync(tmp); } catch (_) { }
        despues += st.size;
        console.warn('No se pudo optimizar', f, e && e.message ? e.message : e);
    }
    procesadas++;
    if (procesadas % 25 === 0) {
        console.log('Optimizadas', procesadas, '/', candidatos.length);
    }
}

const manifestPath = path.join(ROOT, 'auditoria', 'taller-manifest.json');
try {
    if (fs.existsSync(manifestPath) && mapa.size) {
        const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        let tocado = false;
        for (const photo of (m.photos || [])) {
            for (const out of (photo.outputs || [])) {
                if (mapa.has(out.file)) {
                    out.bytes = mapa.get(out.file);
                    tocado = true;
                }
            }
        }
        if (tocado) fs.writeFileSync(manifestPath, JSON.stringify(m, null, 2) + '\n');
    }
} catch (e) {
    console.warn('No se pudo actualizar el manifest:', e && e.message ? e.message : e);
}

const ahorro = antes - despues;
const reporte = {
    actualizado: new Date().toISOString(),
    antesBytes: antes,
    despuesBytes: despues,
    ahorroBytes: ahorro,
    ahorroPorcentaje: antes ? Math.round((ahorro / antes) * 1000) / 10 : 0,
    cambios
};
fs.writeFileSync(path.join(ROOT, 'auditoria', 'optimizar-imagenes.json'), JSON.stringify(reporte, null, 2) + '\n');
console.log('Optimización terminada: antes', (antes / 1048576).toFixed(1) + ' MB · después', (despues / 1048576).toFixed(1) + ' MB · ahorro', reporte.ahorroPorcentaje + '% · archivos', cambios.length);
