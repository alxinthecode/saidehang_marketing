// Brand matching for the weekly tracking: which company does a search result or AI answer mention?
// Names come from seed.json; EXTRA adds domains and spellings seen in Baidu results.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const seed = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'seed.json'), 'utf8'));
export { ROOT };

const EXTRA = {
  saidehang: { n: ['赛得航', 'Saidehang', 'Cedrat'], d: ['saidehang.com', 'cedrat-technologies.cn', 'cedrat-technologies.com', 'cedrat-tec.com'] },
  coremorrow: { n: ['芯明天', 'CoreMorrow'], d: ['coremorrow.com'] },
  dhwisdom: { n: ['巅慧', 'DH Wisdom', 'dhwisdom'], d: ['dhwisdom.com'] },
  yinguan: { n: ['隐冠', 'YiNGUAN'], d: ['ygbdt.com', 'ygpiezo.com'] },
  ruikongxin: { n: ['瑞控信', 'Raycon'], d: ['raycon-tech.cn'] },
  sanying: { n: ['三英精控'], d: ['symc-tec.com'] },
  maikai: { n: ['麦锴', 'MEXpert'], d: ['mexpert.cn'] },
  dimi: { n: ['迪米电陶', '迪米'], d: ['dm-pzt.cn'] },
  nadong: { n: ['纳动纳米', 'NanoMotions'], d: ['nanomotions.com'] },
  natsu: { n: ['纳兹'], d: ['nano-stage.com'] },
  xunlai: { n: ['迅来'], d: ['fastscan.cn'] },
  xuankong: { n: ['炫控纬度', '炫控'], d: ['xuankongweidu.com'] },
  maiwei: { n: ['迈微信', 'Micsense'], d: ['micsense.com'] },
  aigtek: { n: ['安泰电子', 'Aigtek'], d: ['aigtek.com'] },
  hans: { n: ['大族激光', "Han's Laser"], d: ['hanslaser.com'] },
  tongmao: { n: ['同茂'], d: ['sztmmotor.com'] },
  simit: { n: ['上海微系统所', '微系统与信息技术研究所'], d: ['sim.cas.cn'] },
  ioe: { n: ['中科院光电所', '光电技术研究所'], d: ['ioe.cas.cn'] },
  ciomp: { n: ['长春光机所', '长光所', 'CIOMP'], d: ['ciomp.cas.cn'] },
  caep: { n: ['中物院', '应用电子学研究所'], d: ['caep.ac.cn'] },
  pant: { n: ['攀特'], d: ['pantpiezo.com'] },
  sinogalvo: { n: ['Sino-Galvo'], d: ['sino-galvo.com'] },
  optotune: { n: ['Optotune'], d: ['optotune.com'] },
  aimate: { n: ['艾玛特'], d: [] },
  pi: { n: ['普爱纳米', 'Physik Instrumente'], d: ['pi-china.cn', 'physikinstrumente.com', 'pi.ws'] },
  jena: { n: ['piezosystem jena', 'piezosystem'], d: ['piezosystem.com'] },
  oulan: { n: ['欧兰光视'], d: [] },
  newport: { n: ['Newport'], d: ['newport.com'] },
};
// "PI" alone is too short for a plain substring test.
const SPECIAL = { pi: [/(?<![A-Za-z])PI(?![A-Za-z])/], pant: [/(?<![A-Za-z])PANT(?![A-Za-z])/] };

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function brands() {
  const S = seed();
  return S.competitors.map(c => {
    const x = EXTRA[c.id] || { n: [], d: [] };
    const names = [...new Set([...(x.n || []), c.short?.zh, c.short?.en].filter(v => v && v.length >= 2 && v !== 'PI' && v !== 'PANT'))];
    let d = [...(x.d || [])];
    try { if (c.web && /^https?:/.test(c.web)) d.push(new URL(c.web.split(/[（ ]/)[0]).hostname.replace(/^www\./, '')); } catch {}
    d = [...new Set(d)];
    const res = [...names.map(n => new RegExp(esc(n), /[A-Za-z]/.test(n) ? 'i' : '')), ...(SPECIAL[c.id] || [])];
    return { id: c.id, self: !!c.self, cls: c.cls, res, domains: d };
  });
}

export const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
export const domainMatch = (host, list) => !!host && list.some(d => host === d || host.endsWith('.' + d));

// Companies mentioned in a text, ordered by first appearance.
export function mentions(text, B = brands()) {
  const hits = [];
  for (const b of B) {
    let first = Infinity;
    for (const r of b.res) { const m = r.exec(text); if (m && m.index < first) first = m.index; }
    for (const d of b.domains) { const i = text.toLowerCase().indexOf(d); if (i >= 0 && i < first) first = i; }
    if (first < Infinity) hits.push([first, b.id]);
  }
  return hits.sort((a, b) => a[0] - b[0]).map(h => h[1]);
}

// ISO week key, e.g. 2026-W51, for a YYYY-MM-DD date.
export function isoWeek(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z');
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const y = d.getUTCFullYear();
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const w = 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Shanghai' });
