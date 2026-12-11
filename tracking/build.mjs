// Turns the raw files of each week into data/tracking/snapshots/<week>.json and rebuilds data/tracking/history.json.
//   node tracking/build.mjs            -> rebuild every week found in data/tracking/raw/
// Raw files (any subset may exist for a week):
//   serp-mobile.json / serp-pc.json   output of the browser scan (tracking/browser-js.mjs serp)
//   serp-pc-manual.json               {codes:{company:{keyword:'obanm'}}, kw:[...], at} (hand-made baseline)
//   ai-<engine>.json                  {eng, at, items:[{pid,q,order,self,srcSelf,srcWho,nSrc,x}]}
//   intl.json                         {at, items:[{model,pid,q,order,self}]}
//   watch.json                        {at, alerts:[...], links:{checked,dead:[...],unreachable:n}}
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, seed } from './brands.mjs';

const DIR = path.join(ROOT, 'data', 'tracking');
const RAW = path.join(DIR, 'raw');
const SNAP = path.join(DIR, 'snapshots');
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const ORDER = 'obanm';

function serpFromScan(scan) {
  const kws = {};
  for (const k of scan.serp || []) {
    if (k.status !== 'ok') { kws[k.kw] = { status: k.status }; continue; }
    const codes = {};
    const add = (id, c) => { codes[id] = codes[id] || ''; if (!codes[id].includes(c)) codes[id] += c; };
    let ownRank = null, rank = 0;
    for (const it of k.items || []) {
      if (it.t === 'w') rank++;
      if (it.t === 'w' && it.own) { add(it.own, 'o'); if (it.own === 'saidehang' && ownRank == null) ownRank = rank; }
      for (const id of it.w || []) {
        if (it.t === 'w') { if (id !== it.own) add(id, 'm'); } else add(id, it.t);
      }
    }
    for (const id in codes) codes[id] = [...codes[id]].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).join('');
    kws[k.kw] = { status: 'ok', codes, ownRank, ai: k.ai ? { w: k.ai.w, x: k.ai.x } : null,
      top: (k.items || []).slice(0, 12).map(it => ({ o: it.o, t: it.t, h: it.h, own: it.own || undefined, x: it.x })) };
  }
  return { device: scan.device, at: scan.at, by: scan.by || 'browser', kws };
}

function serpFromManual(m) {
  const kws = {};
  for (const kw of m.kw) {
    const codes = {};
    for (const id in m.codes) if (m.codes[id][kw]) codes[id] = m.codes[id][kw];
    kws[kw] = { status: 'ok', codes, ownRank: null, ai: null, top: [] };
  }
  return { device: m.device || 'pc', at: m.at, by: 'manual', kws };
}

export function dbq(S = seed()) {
  const prods = S.products, comps = S.competitors;
  let fields = 0, sourced = 0;
  for (const p of prods) for (const k in p.specs || {}) { fields++; if ((p.specs[k] || {}).s) sourced++; }
  const PDF = ['datasheet', 'catalogue', 'test', 'manual'];
  const ok = u => /^https?:\/\//.test(u || '');
  const live = prods.filter(p => p.status !== 'dev');
  const pdf = live.filter(p => (p.docs || []).some(d => PDF.includes(d.k) && ok(d.u))).length;
  const spec = live.filter(p => !(p.docs || []).some(d => PDF.includes(d.k) && ok(d.u)) && (p.docs || []).some(d => d.k === 'spec' && ok(d.u))).length;
  const PF = ['web', 'hq', 'owner', 'founded', 'employees', 'model', 'industries', 'lines', 'channels', 'pricing'];
  let pf = 0, pfs = 0;
  for (const c of comps) for (const f of PF) { pf++; if (c[f] && (typeof c[f] !== 'object' || Object.keys(c[f]).length)) pfs++; }
  return { competitors: comps.length, products: prods.length, specFields: fields, sourcedShare: fields ? +(sourced / fields).toFixed(3) : 0,
    sources: S.sources.length, datasheet: { pdf, specOnly: spec, none: live.length - pdf - spec, of: live.length },
    profileFill: pf ? +(pfs / pf).toFixed(3) : 0 };
}

export function buildWeek(week) {
  const dir = path.join(RAW, week);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  const snap = { week, built: new Date().toISOString(), serp: {}, ai: {}, intl: null, watch: null, dbq: null, notes: [] };
  for (const f of files) {
    const j = read(path.join(dir, f));
    if (!j) { snap.notes.push(`unreadable: ${f}`); continue; }
    if (/^serp-(mobile|pc)\.json$/.test(f)) { const s = serpFromScan(j); snap.serp[s.device] = s; }
    else if (f === 'serp-pc-manual.json') { const s = serpFromManual(j); if (!snap.serp[s.device]) snap.serp[s.device] = s; }
    else if (/^ai-.+\.json$/.test(f)) snap.ai[j.eng] = { at: j.at, by: j.by || 'browser', items: j.items || [] };
    else if (f === 'intl.json') snap.intl = j;
    else if (f === 'watch.json') snap.watch = j;
    else if (f === 'dbq.json') snap.dbq = j;
    else if (f === 'notes.json') snap.notes.push(...(j.notes || []));
  }
  const dates = [...Object.values(snap.serp).map(s => s.at), ...Object.values(snap.ai).map(a => a.at), snap.intl?.at, snap.watch?.at].filter(Boolean).map(s => String(s).slice(0, 10)).sort();
  snap.date = dates[dates.length - 1] || null;
  return snap;
}

export function buildAll() {
  fs.mkdirSync(SNAP, { recursive: true });
  const weeks = fs.existsSync(RAW) ? fs.readdirSync(RAW).filter(w => /^\d{4}-W\d{2}$/.test(w)).sort() : [];
  const all = weeks.map(w => { const s = buildWeek(w); fs.writeFileSync(path.join(SNAP, w + '.json'), JSON.stringify(s, null, 1)); return s; });
  const reviews = [];
  const RV = path.join(DIR, 'reviews');
  if (fs.existsSync(RV)) for (const f of fs.readdirSync(RV).filter(f => f.endsWith('.json')).sort()) { const r = read(path.join(RV, f)); if (r) reviews.push(r); }
  const S = seed();
  const hist = { updated: new Date().toISOString(), kw: S.seo.kw, brandKw: ['赛得航', '赛得航科技', 'Cedrat Technologies'],
    prompts: S.ai.prompts, engines: S.ai.engines, weeks: all, reviews };
  fs.writeFileSync(path.join(DIR, 'history.json'), JSON.stringify(hist));
  return hist;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = buildAll();
  console.log(`history: ${h.weeks.length} week(s): ${h.weeks.map(w => w.week + ' [' + Object.keys(w.serp).join('+') + (Object.keys(w.ai).length ? ' ai:' + Object.keys(w.ai).join('+') : '') + (w.watch ? ' watch' : '') + (w.dbq ? ' dbq' : '') + ']').join(', ')}`);
}
