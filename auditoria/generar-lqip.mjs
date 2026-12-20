import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const DIR = path.join(ROOT, 'imagenes');
const archivos = fs.readdirSync(DIR)
  .filter(f => /\.webp$/i.test(f) && !/^story-/i.test(f))
  .sort();
const mapa = {};
let omitidas = 0;

for (const f of archivos) {
  try {
    const buf = await sharp(path.join(DIR, f))
      .resize({ width: 12, withoutEnlargement: true })
      .blur(1)
      .webp({ quality: 35, effort: 4 })
      .toBuffer();
    mapa[f] = 'data:image/webp;base64,' + buf.toString('base64');
  } catch (e) {
    omitidas++;
    console.warn('LQIP omitida:', f, e && e.message ? e.message : e);
  }
}

const salida = '/* Miniaturas difuminadas para la carga progresiva de imagenes */\n' +
  'window.LQIP = ' + JSON.stringify(mapa) + ';\n';
fs.writeFileSync(path.join(ROOT, 'lqip.js'), salida);
console.log('LQIP actualizado:', Object.keys(mapa).length, 'imagenes', omitidas ? '(' + omitidas + ' omitidas)' : '');
