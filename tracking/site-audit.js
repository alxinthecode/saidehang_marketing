// Run on a company's homepage (in a normal browser, after it has loaded). Returns compact JSON; see tracking/README.md.
window.__aud=null;(async()=>{
const KW=['快反镜','快速反射镜','偏摆镜','偏转镜','压电','促动器','致动器','纳米定位','位移台','控制器','驱动器','放大器'];
const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
const get=async u=>{try{const r=await fetch(u,{credentials:'omit'});return r.ok?await r.text():''}catch(e){return ''}};
const raw=await get(location.href);
const rawText=raw.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|\s+/g,' ');
const cjk=t=>(t.match(/[一-鿿]/g)||[]).length;
const title=document.title.trim(),desc=(q('meta[name="description"]')?.content||'').trim();
const h1=qa('h1').map(e=>e.innerText.trim()).filter(Boolean);
const kwIn=t=>KW.filter(k=>t.includes(k));
const robots=await get('/robots.txt');
let sm=(robots.match(/sitemap:\s*(\S+)/i)||[])[1]||'/sitemap.xml';let smx=await get(sm),locs=0,idx=0;
if(/<sitemapindex/i.test(smx)){const subs=[...smx.matchAll(/<loc>\s*([^<]+)/g)].map(m=>m[1].trim().replace(/&amp;/g,'&')).slice(0,15);idx=subs.length;for(const s of subs){const x=await get(s);locs+=(x.match(/<url[\s>]/g)||[]).length}}else locs=(smx.match(/<url[\s>]/g)||[]).length;
const hosts=[...new Set(performance.getEntriesByType('resource').map(r=>{try{return new URL(r.name).hostname}catch(e){return ''}}))];
const blocked=hosts.filter(h=>/google|gstatic|youtube|facebook|twitter|recaptcha|cloudflareinsights|jsdelivr/.test(h));
const imgs=qa('img'),alt=imgs.filter(i=>(i.getAttribute('alt')||'').trim()).length;
const links=[...new Set(qa('a[href]').map(a=>a.href).filter(h=>{try{return new URL(h).hostname===location.hostname}catch(e){return false}}).map(h=>h.split('#')[0]))];
const nav=performance.getEntriesByType('navigation')[0]||{};
const bytes=performance.getEntriesByType('resource').reduce((n,r)=>n+(r.transferSize||0),0)+(nav.transferSize||0);
window.__aud=JSON.stringify({url:location.href,https:location.protocol==='https:',title,tlen:title.length,titleKw:kwIn(title),desc:desc.length,descKw:kwIn(desc),h1:h1.slice(0,3).map(s=>s.slice(0,40)),h1Kw:kwIn(h1.join(' ')),
 rawCjk:cjk(rawText),renderCjk:cjk(document.body.innerText),bodyKw:kwIn(document.body.innerText),viewport:!!q('meta[name="viewport"]'),canonical:!!q('link[rel="canonical"]'),
 hreflang:qa('link[rel="alternate"][hreflang]').length,ld:qa('script[type="application/ld+json"]').length,robots:!!robots,robotsBlocksAll:/^\s*disallow:\s*\/\s*$/im.test(robots)&&!/allow:/i.test(robots),
 sitemap:sm,sitemapIndex:idx,sitemapUrls:locs,imgs:imgs.length,alt,internalLinks:links.length,blockedHosts:blocked,
 icp:(document.body.innerText.match(/[一-鿿]ICP[备证]\s*\d+号(-\d+)?/)||[''])[0],baiduTongji:hosts.some(h=>h==='hm.baidu.com'),
 loadMs:Math.round(nav.loadEventEnd||0),kb:Math.round(bytes/1024)})})();'started'
