// Builds public/ — the only folder Cloudflare publishes: the page, its data and the tracking history.
// Scripts, raw scan files and workflow settings stay in the repository only.
import { mkdir, copyFile, rm } from 'node:fs/promises';
const OUT = new URL('../public/', import.meta.url);
const src = p => new URL('../' + p, import.meta.url);
await rm(OUT, { recursive: true, force: true });
await mkdir(new URL('data/tracking/', OUT), { recursive: true });
for (const f of ['index.html', 'seed.json', 'fr.json', 'data/tracking/history.json']) await copyFile(src(f), new URL(f, OUT));
console.log('public/ built');
