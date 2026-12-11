// Builds public/ — the only folder Cloudflare publishes: the page, its data and the tracking history.
// Scripts, raw scan files and workflow settings stay in the repository only.
import { mkdir, copyFile, rm, readFile, writeFile } from 'node:fs/promises';
const OUT = new URL('../public/', import.meta.url);
const src = p => new URL('../' + p, import.meta.url);
await rm(OUT, { recursive: true, force: true });
await mkdir(new URL('data/tracking/', OUT), { recursive: true });
// index.html is written as page content (the Claude host adds the document shell); add the shell here so
// browsers read it as UTF-8 and lay it out for phones.
const page = (await readFile(src('index.html'), 'utf8')).replace(/<meta name="claude:[^>]*>\s*/g, '');
const shell = /^\s*<!doctype/i.test(page) ? page : '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>body{margin:0}</style></head><body>' + page + '</body></html>';
await writeFile(new URL('index.html', OUT), shell);
for (const f of ['seed.json', 'fr.json', 'data/tracking/history.json']) await copyFile(src(f), new URL(f, OUT));
console.log('public/ built');
