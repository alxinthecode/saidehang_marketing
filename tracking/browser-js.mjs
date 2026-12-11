// Builds the JavaScript the weekly run pastes into the browser.
//   node tracking/browser-js.mjs serp    -> run on https://m.baidu.com/ (mobile) or https://www.baidu.com/ (desktop): starts the scan;
//                                          about 70 s later evaluate `window.__serp` to get the compact JSON
//   node tracking/browser-js.mjs answer  -> run on a finished AI answer page (Baidu 文心助手, Doubao, DeepSeek, Kimi, Yuanbao)
// Matching happens in the browser so only a small JSON result has to be copied back.
import { brands, seed } from './brands.mjs';

const B = brands().map(b => ({ id: b.id, r: b.res.map(r => [r.source, r.flags]), d: b.domains }));
export const KW = () => {
  const S = seed();
  return [...S.seo.kw, '赛得航', '赛得航科技', 'Cedrat Technologies'];
};

const MATCH = `const B=${JSON.stringify(B)}.map(b=>({...b,r:b.r.map(([s,f])=>new RegExp(s,f))}));
const who=t=>{const lo=t.toLowerCase();return B.map(b=>{let i=Infinity;for(const r of b.r){const m=r.exec(t);if(m&&m.index<i)i=m.index}for(const d of b.d){const j=lo.indexOf(d);if(j>=0&&j<i)i=j}return [i,b.id]}).filter(x=>x[0]<Infinity).sort((a,b)=>a[0]-b[0]).map(x=>x[1])};
const host=u=>{try{return new URL(u).hostname.replace(/^www\\./,'').toLowerCase()}catch(e){return ''}};
const owner=h=>{const b=B.find(b=>b.d.some(d=>h===d||h.endsWith('.'+d)));return b?b.id:''};`;

export function serpJS(kws = KW()) {
  return `window.__serp=null;(async()=>{${MATCH}
const KW=${JSON.stringify(kws)};const out=[];const PC=!location.host.startsWith('m.');
const clean=t=>[...new Set((t.match(/[^"{}\\[\\],:]*[\\u4e00-\\u9fff][^"{}\\[\\],:]*/g)||[]).map(x=>x.replace(/==\\*\\*|\\*\\*==|\\\\[nt]?|[\\u200b-\\u200d\\u2060\\ufeff]/g,' ').replace(/\\s+/g,' ').trim()).filter(x=>x.length>=6&&!/^https?/.test(x)))].join(' ');
for(const kw of KW){
 try{
  const res=await fetch((PC?'/s?wd=':'/s?word=')+encodeURIComponent(kw),{credentials:'include'});const h=await res.text();
  if(/wappass|seccaptcha|bioc-static|安全验证/.test(res.url+h.slice(0,3000))){out.push({kw,status:'blocked'});continue}
  const d=new DOMParser().parseFromString(h,'text/html');const items=[];const seenX=new Set();let ai=null;
  d.querySelectorAll(PC?'#content_left > div':'.c-result,[class*="ec_wise"],[data-tuiguang]').forEach(e=>{
   let L={};try{L=JSON.parse(e.getAttribute('data-log')||'{}')}catch(x){}
   const tpl=e.getAttribute('tpl')||L.ensrcid||'';const raw=(e.textContent||'').replace(/\\s+/g,' ').trim();if(!raw)return;
   if(/recommend_list|image_grid|sp_purc|relative|rs_/.test(tpl))return;
   const mu=e.getAttribute('mu')||L.mu||'';const h1=host(mu);
   const isAd=(PC?(e.hasAttribute('data-tuiguang')||/(^|\\s)ec_/.test(e.className)):!e.classList.contains('c-result'))||/(^|\\s)广告(\\s|$)/.test(raw.slice(-14));
   const isAI=/baikan|ai_|_ai|genai|wenda_gen/i.test(tpl)||/内容由AI生成/.test(raw);
   const isB2B=/b2b/.test(tpl)||/b2b\\.baidu\\.com/.test(mu);
   const t=isAd?'a':isAI?'n':isB2B?'b':'w';const text=isAI?clean(raw):raw;
   const key=t+text.slice(0,60);if(seenX.has(key))return;seenX.add(key);
   const it={o:L.order||Number(e.id)||items.length+1,t,h:h1,own:owner(h1),w:who(text)};
   if(t!=='n'&&(it.w.length||it.own))it.x=text.slice(0,80);
   items.push(it);
   if(isAI&&!ai)ai={w:who(text),x:text.slice(0,600)};
  });
  out.push({kw,status:'ok',items,ai});
 }catch(e){out.push({kw,status:'error',err:String(e).slice(0,120)})}
 await new Promise(r=>setTimeout(r,2500+Math.random()*2500));
}
window.__serp=JSON.stringify({device:PC?'pc':'mobile',at:new Date().toISOString(),serp:out});})();'started: read window.__serp in about 70 seconds'`;
}

export function answerJS() {
  return `(()=>{${MATCH}
const root=document.body;const lines=root.innerText.split('\\n').map(s=>s.trim()).filter(Boolean);
const h=lines.findIndex(l=>/\\d+\\s*篇(资料|网页|文章)|参考.{0,4}\\d+/.test(l));let i=lines.findIndex((l,k)=>k>h&&(/^1\\.?$/.test(l)||/^1\\.\\s*\\S/.test(l)));const src=[];
if(h>=0&&i>h){let n=1,last=-1,k=i;while(k<lines.length){const re=new RegExp('^'+n+'\\\\.(\\\\s*(\\\\S.*))?$');let f=-1;for(let j=k;j<Math.min(k+5,lines.length);j++){if(re.test(lines[j])){f=j;break}}if(f<0)break;const m=lines[f].match(re);if(m[2]){src.push(m[2]);k=f+1}else{src.push(lines[f+1]||'');k=f+2}last=k;n++}i=last>0?last:i;while(i<lines.length&&lines[i].length<40&&!/[，。,]/.test(lines[i]))i++}else i=h>=0?h+1:0;
let ans=lines.slice(i).join('\\n');const cut=ans.search(/内容由AI生成|本回答由AI生成|以上内容均由AI生成/);if(cut>0)ans=ans.slice(0,cut);
const order=who(ans);const sw=who(src.join(' '));
return JSON.stringify({order,self:order.includes('saidehang'),srcSelf:sw.includes('saidehang'),srcWho:sw,nSrc:src.length,chars:ans.length,x:ans.replace(/\\s+/g,' ').slice(0,250)});})()`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const w = process.argv[2];
  process.stdout.write(w === 'answer' ? answerJS() : serpJS());
}
