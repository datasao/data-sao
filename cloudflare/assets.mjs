import { copyFile, cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const output = '.cloudflare-public';
await rm(output, { recursive: true, force: true });
const files = {
  'datafotos/index.html': 'datafotos/index.html',
  'datafotos/assets/site.js': 'datafotos/site.js',
  'datafotos/assets/site.css': 'datafotos/site.css',
  'imagenes/logodata.png': 'imagenes/logodata.png',
  'favicon.svg': 'imagenes/icono-datasao.svg',
};
for (const name of ['worker.js', 'rawconvert-core.js', 'rawconvert-core.wasm']) {
  files['datafotos/raw/0.1.1/' + name] = 'node_modules/rawconvert-wasm/dist/' + name;
}
for (const [destination, source] of Object.entries(files)) {
  const target = join(output, destination);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(source, target);
}

if (process.env.DATAFOTOS_THUMBNAILS_DIR) {
  await cp(process.env.DATAFOTOS_THUMBNAILS_DIR, join(output, '_thumbnails'), { recursive: true });
}
