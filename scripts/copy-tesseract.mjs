// Copies Tesseract's web worker + WASM core into /public so OCR doesn't depend on a CDN for code.
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
const out = 'public/tesseract';
mkdirSync(`${out}/core`, { recursive: true });
cpSync('node_modules/tesseract.js/dist/worker.min.js', `${out}/worker.min.js`);
for (const f of readdirSync('node_modules/tesseract.js-core')) {
  if (/^tesseract-core.*\.(js|wasm)$/.test(f)) cpSync(`node_modules/tesseract.js-core/${f}`, `${out}/core/${f}`);
}
console.log('Copied Tesseract assets to', out);
