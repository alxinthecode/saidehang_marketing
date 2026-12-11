// Passcode gate for the Cloudflare copy of the site. Set the passcode in Cloudflare:
// Worker → Settings → Variables and Secrets → add secret PASSCODE. Changing it signs everyone out.
const COOKIE = 'ci_pass';
const DAYS = 30;

async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('saidehang-ci|' + text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function same(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function cookie(req, name) { const m = (req.headers.get('Cookie') || '').match(new RegExp('(?:^|; )' + name + '=([^;]+)')); return m ? m[1] : ''; }

function page(msg = '', status = 200) {
  return new Response(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>赛得航竞争情报 · 登录</title><meta name="robots" content="noindex">
<style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:light-dark(#f1f7ea,#0c1614);color:light-dark(#0f1f1c,#e6eee9)}
form{width:min(340px,calc(100vw - 40px));padding:28px;border-radius:12px;background:light-dark(#fff,#111e1b);box-shadow:0 2px 16px rgba(0,0,0,.12)}
h1{font-size:20px;margin:0 0 4px}p{margin:0 0 16px;font-size:14px;opacity:.75}input,button{width:100%;box-sizing:border-box;font:inherit;padding:10px 12px;border-radius:8px}
input{border:1px solid light-dark(#d6e0dc,#24332f);background:transparent;color:inherit;margin-bottom:12px}button{border:0;background:#00463c;color:#fff;cursor:pointer}.err{color:#d9452f;font-size:14px;margin:-4px 0 10px}</style></head>
<body><form method="post" action="/__login"><h1>赛得航竞争情报</h1><p>请输入访问密码 · Enter the passcode · Saisissez le code</p>
${msg ? `<div class="err">${msg}</div>` : ''}<input type="password" name="passcode" autocomplete="current-password" autofocus required aria-label="Passcode">
<button type="submit">进入 · Enter</button></form></body></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!env.PASSCODE) return new Response('Passcode not set: add the secret PASSCODE in Cloudflare (Settings → Variables and Secrets).', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    const token = await sha(env.PASSCODE);
    if (url.pathname === '/__login' && req.method === 'POST') {
      const form = await req.formData().catch(() => null);
      const given = String(form?.get('passcode') || '');
      if (given && same(await sha(given), token)) {
        return new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': `${COOKIE}=${token}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store' } });
      }
      return page('密码不正确 · Wrong passcode', 401);
    }
    if (url.pathname === '/__logout') return new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
    if (!same(cookie(req, COOKIE), token)) return page('', 401);
    const res = await env.ASSETS.fetch(req);
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', 'private, no-store');
    out.headers.set('X-Robots-Tag', 'noindex');
    return out;
  },
};
