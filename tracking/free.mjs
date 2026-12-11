// The free, fully automatic part of the weekly tracking (runs on GitHub every Monday, see .github/workflows/tracking.yml):
//   1. database quality figures from seed.json                  -> raw/<week>/dbq.json
//   2. competitor-site watch: new model codes / new PDFs / dead links -> raw/<week>/watch.json
//   3. international AI models (GitHub Models, free; no web search) -> raw/<week>/intl.json
// Then rebuilds the snapshots and history.json.
//   node tracking/free.mjs [--only dbq,watch,intl]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, seed, isoWeek, today, mentions, brands, hostOf } from './brands.mjs';
import { dbq, buildAll } from './build.mjs';

const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const want = k => !only.length || only.includes(k);
const date = today();
const week = isoWeek(date);
const OUT = path.join(ROOT, 'data', 'tracking', 'raw', week);
const STATE = path.join(ROOT, 'data', 'tracking', 'watch-state.json');
fs.mkdirSync(OUT, { recursive: true });
const S = seed();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

async function get(url, ms = 25000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8' }, redirect: 'follow', signal: ac.signal });
    const type = r.headers.get('content-type') || '';
    const body = /pdf|octet|zip|step/i.test(type) ? '' : await r.text();
    return { status: r.status, type, body };
  } catch (e) { return { status: 0, err: String(e.name || e).slice(0, 60) }; } finally { clearTimeout(t); }
}
async function pool(list, n, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k]); } })); return out; }

// ---------- 1. database quality
if (want('dbq')) {
  fs.writeFileSync(path.join(OUT, 'dbq.json'), JSON.stringify({ at: date, ...dbq(S) }, null, 1));
  console.log('dbq ok');
}

// ---------- 2. competitor watch + link check
if (want('watch')) {
  const PAGE_KINDS = ['spec', 'page', 'cad'];
  const pages = new Map(); // url -> company
  for (const c of S.competitors) if (!c.self && c.web && /^https?:\/\//.test(c.web) && !/[（ ]/.test(c.web)) pages.set(c.web, c.id);
  for (const p of S.products) for (const d of p.docs || []) if (p.mfr !== 'saidehang' && PAGE_KINDS.includes(d.k) && /^https?:\/\//.test(d.u) && hostOf(d.u) && !/\.(pdf|zip|step)$/i.test(d.u)) {
    const c = S.competitors.find(c => c.id === p.mfr); const h = hostOf(c?.web || '');
    if (h && hostOf(d.u).endsWith(h)) pages.set(d.u, p.mfr); // official pages only
  }
  const docs = [...new Set(S.products.flatMap(p => (p.docs || []).map(d => d.u)).filter(u => /^https?:\/\//.test(u || '')))];
  const prev = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
  const state = {}; const alerts = [];
  const codesOf = txt => [...new Set((txt.match(/\b[A-Z]{1,6}[-.]?\d{1,4}(?:[-.][A-Z0-9]{1,6}){0,3}\b/g) || []).filter(s => s.length >= 4))].sort();
  const textOf = html => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const pdfsOf = (html, base) => [...new Set((html.match(/href=["']([^"']+\.pdf)["']/gi) || []).map(m => { try { return new URL(m.replace(/^href=["']|["']$/g, ''), base).href; } catch { return null; } }).filter(Boolean))].sort();
  const pageList = [...pages.entries()];
  await pool(pageList, 6, async ([u, id]) => {
    const r = await get(u);
    if (!r.status || r.status >= 400 || !r.body) { state[u] = prev[u] ? { ...prev[u], miss: (prev[u].miss || 0) + 1 } : { miss: 1 }; return; }
    const codes = codesOf(textOf(r.body)); const pdfs = pdfsOf(r.body, u);
    state[u] = { id, codes, pdfs, seen: date };
    const p = prev[u];
    if (p && p.codes) {
      const add = codes.filter(c => !p.codes.includes(c)); const gone = p.codes.filter(c => !codes.includes(c));
      const newPdf = pdfs.filter(x => !(p.pdfs || []).includes(x));
      if (add.length) alerts.push({ id, kind: 'codes+', url: u, items: add.slice(0, 20) });
      if (gone.length) alerts.push({ id, kind: 'codes-', url: u, items: gone.slice(0, 20) });
      if (newPdf.length) alerts.push({ id, kind: 'pdf+', url: u, items: newPdf.slice(0, 10) });
    }
  });
  const res = await pool(docs, 6, async u => ({ u, r: await get(u, 20000) }));
  const dead = res.filter(x => x.r.status === 404 || x.r.status === 410).map(x => x.u);
  const unreachable = res.filter(x => !x.r.status || (x.r.status >= 400 && ![404, 410].includes(x.r.status))).length;
  fs.writeFileSync(STATE, JSON.stringify(state, null, 0));
  const first = !Object.keys(prev).length;
  fs.writeFileSync(path.join(OUT, 'watch.json'), JSON.stringify({ at: date, first, pagesWatched: pageList.length, pagesRead: Object.values(state).filter(s => s.seen === date).length, alerts, links: { checked: docs.length, dead, unreachable } }, null, 1));
  console.log(`watch: ${pageList.length} pages, ${alerts.length} alerts, ${docs.length} links, ${dead.length} dead, ${unreachable} unreachable${first ? ' (first run: no comparison yet)' : ''}`);
}

// ---------- 3. international AI models via GitHub Models (free, no web search: measures what the model itself knows)
if (want('intl')) {
  const TOKEN = process.env.GITHUB_TOKEN;
  const MODELS = (process.env.INTL_MODELS || 'openai/gpt-4.1-mini,deepseek/DeepSeek-V3-0324').split(',');
  if (!TOKEN) console.log('intl: skipped (no GITHUB_TOKEN)');
  else {
    const B = brands(); const items = [];
    for (const model of MODELS) for (const p of S.ai.prompts) {
      try {
        const r = await fetch('https://models.github.ai/inference/chat/completions', {
          method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ model, temperature: 0.3, max_tokens: 700, messages: [{ role: 'user', content: p.q }] }) });
        if (!r.ok) { items.push({ model, pid: p.id, q: p.q, err: `HTTP ${r.status}` }); if (r.status === 429) break; continue; }
        const txt = (await r.json()).choices?.[0]?.message?.content || '';
        const order = mentions(txt, B);
        items.push({ model, pid: p.id, q: p.q, order, self: order.includes('saidehang'), x: txt.replace(/\s+/g, ' ').slice(0, 300) });
      } catch (e) { items.push({ model, pid: p.id, q: p.q, err: String(e).slice(0, 80) }); }
      await new Promise(r => setTimeout(r, Number(process.env.INTL_DELAY ?? 4000)));
    }
    fs.writeFileSync(path.join(OUT, 'intl.json'), JSON.stringify({ at: date, note: 'free model service, no web search', items }, null, 1));
    console.log(`intl: ${items.filter(i => !i.err).length}/${items.length} answers`);
  }
}

buildAll();
console.log('built', week);
