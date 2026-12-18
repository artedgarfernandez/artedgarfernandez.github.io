import fs from 'node:fs';
import path from 'node:path';
import { crearIndiceReferencias } from './referencias.mjs';

const ROOT = process.cwd();
const { detalle } = crearIndiceReferencias(ROOT);
const faltantes = [];

for (const [archivo, lugares] of detalle) {
    const existe = fs.existsSync(path.join(ROOT, 'imagenes', archivo))
        || fs.existsSync(path.join(ROOT, archivo))
        || fs.existsSync(path.join(ROOT, 'fonts', archivo));
    if (!existe) {
        faltantes.push({ archivo, referenciadoEn: [...lugares].slice(0, 10) });
    }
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
