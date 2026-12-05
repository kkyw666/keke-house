/* =========================================================
   可可叔叔的小屋 · 后台服务（Cloudflare Worker + KV）
   - 密码登录，签发 30 天 token
   - 站点内容存 KV：site
   - 上传文件存 KV：file:<path>，走 /api/file/<path>
   环境变量 / Secret：
     ADMIN_PASS   初始密码（存进 KV 后只用于第一次）
     TOKEN_SECRET 签发 token 的密钥
   绑定：
     HOUSE  KV namespace
   ========================================================= */

const MAX_UPLOAD = 25 * 1024 * 1024;
const MAX_SITE = 2 * 1024 * 1024;
const TOKEN_DAYS = 30;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization,Content-Type',
  'Access-Control-Max-Age': '86400'
};

function json(obj, status = 200, extra) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, CORS, extra || {})
  });
}
function bad(msg, status = 400) { return json({ ok: false, error: msg }, status); }

function b64url(bytes) {
  let s = '';
  const u = new Uint8Array(bytes);
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function hex(bytes) {
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function sha256hex(str) {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)));
}
async function pbkdf2(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256);
  return hex(bits);
}
async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)));
}

async function getPass(env) {
  return await env.HOUSE.get('pass');
}
async function verifyPassword(env, password) {
  const stored = await getPass(env);
  if (stored) {
    const [salt, hash] = stored.split(':');
    return (await pbkdf2(password, salt)) === hash;
  }
  if (!env.ADMIN_PASS) return false;
  if (password !== env.ADMIN_PASS) return false;
  // 第一次登录：把初始密码落到 KV，之后改密码不再依赖 secret
  const salt = crypto.randomUUID().replace(/-/g, '');
  await env.HOUSE.put('pass', salt + ':' + (await pbkdf2(password, salt)));
  return true;
}
async function makeToken(env) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ exp: Date.now() + TOKEN_DAYS * 86400000 })));
  return payload + '.' + (await hmac(env.TOKEN_SECRET || 'dev', payload));
}
async function checkToken(env, request) {
  const h = request.headers.get('Authorization') || '';
  const token = h.replace(/^Bearer\s+/i, '');
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  if ((await hmac(env.TOKEN_SECRET || 'dev', payload)) !== sig) return false;
  try {
    let b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0))));
    return p.exp > Date.now();
  } catch (e) { return false; }
}

const fails = new Map();
function tooMany(ip) {
  const rec = fails.get(ip);
  if (!rec) return false;
  if (Date.now() - rec.t > 10 * 60 * 1000) { fails.delete(ip); return false; }
  return rec.n >= 8;
}
function noteFail(ip) {
  const rec = fails.get(ip);
  if (rec && Date.now() - rec.t < 10 * 60 * 1000) rec.n++;
  else fails.set(ip, { n: 1, t: Date.now() });
}

function safeName(name) {
  if (!name) return null;
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,160}$/.test(name)) return null;
  if (name.includes('..')) return null;
  return name;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    try {
      /* ---------- 公开：站点内容 ---------- */
      if (path === '/api/site' && request.method === 'GET') {
        const rec = await env.HOUSE.get('site', { type: 'json' });
        return json({ ok: true, data: rec ? rec.data : null, updated: rec ? rec.updated : null });
      }

      if (path === '/api/health') return json({ ok: true, name: 'keke-house-api', now: Date.now() });

      /* ---------- 登录 ---------- */
      if (path === '/api/login' && request.method === 'POST') {
        if (tooMany(ip)) return json({ ok: false, error: '错太多次，10 分钟后再试' }, 429);
        const body = await request.json().catch(() => ({}));
        const pw = String(body.password || '');
        if (!pw) return bad('请输入密码');
        if (!(await verifyPassword(env, pw))) {
          noteFail(ip);
          await new Promise(r => setTimeout(r, 350));
          return json({ ok: false, error: '密码不对' }, 401);
        }
        fails.delete(ip);
        return json({ ok: true, token: await makeToken(env) });
      }

      /* ---------- 公开：上传的文件 ---------- */
      if (path.startsWith('/api/file/') && request.method === 'GET') {
        const name = safeName(decodeURIComponent(path.slice('/api/file/'.length)));
        if (!name) return new Response('bad name', { status: 400, headers: CORS });
        const got = await env.HOUSE.getWithMetadata('file:' + name, { type: 'arrayBuffer' });
        if (!got || !got.value) return new Response('not found', { status: 404, headers: CORS });
        const type = (got.metadata && got.metadata.type) || 'application/octet-stream';
        const buf = got.value;
        const total = buf.byteLength;
        const range = request.headers.get('Range');
        const base = {
          'Content-Type': type,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Access-Control-Allow-Origin': '*'
        };
        if (range) {
          const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
          if (m) {
            let start = m[1] ? parseInt(m[1], 10) : 0;
            let end = m[2] ? parseInt(m[2], 10) : total - 1;
            if (isNaN(start) || start < 0) start = 0;
            if (isNaN(end) || end >= total) end = total - 1;
            if (start > end) return new Response(null, { status: 416, headers: Object.assign(base, { 'Content-Range': 'bytes */' + total }) });
            const chunk = buf.slice(start, end + 1);
            return new Response(chunk, {
              status: 206,
              headers: Object.assign(base, { 'Content-Range': 'bytes ' + start + '-' + end + '/' + total, 'Content-Length': String(chunk.byteLength) })
            });
          }
        }
        return new Response(buf, { status: 200, headers: Object.assign(base, { 'Content-Length': String(total) }) });
      }

      /* ---------- 以下都要 token ---------- */
      if (path.startsWith('/api/')) {
        if (!(await checkToken(env, request))) return json({ ok: false, error: '登录已过期' }, 401);
      }

      if (path === '/api/check') return json({ ok: true });

      if (path === '/api/save' && request.method === 'POST') {
        const text = await request.text();
        if (text.length > MAX_SITE) return bad('内容太大');
        let data;
        try { data = JSON.parse(text); } catch (e) { return bad('内容不是合法 JSON'); }
        const rec = { data, updated: Date.now() };
        await env.HOUSE.put('site', JSON.stringify(rec));
        return json({ ok: true, updated: rec.updated });
      }

      if (path === '/api/upload' && request.method === 'POST') {
        const name = safeName(url.searchParams.get('name'));
        if (!name) return bad('文件名不合法');
        const len = Number(request.headers.get('Content-Length') || 0);
        if (len > MAX_UPLOAD) return bad('文件超过 25MB', 413);
        const buf = await request.arrayBuffer();
        if (buf.byteLength > MAX_UPLOAD) return bad('文件超过 25MB', 413);
        const type = request.headers.get('Content-Type') || 'application/octet-stream';
        await env.HOUSE.put('file:' + name, buf, { metadata: { type } });
        return json({ ok: true, url: '/api/file/' + name.split('/').map(encodeURIComponent).join('/'), size: buf.byteLength });
      }

      if (path === '/api/password' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const oldPw = String(body.old || '');
        const newPw = String(body.new || '');
        if (newPw.length < 4) return bad('新密码至少 4 位');
        if (!(await verifyPassword(env, oldPw))) return json({ ok: false, error: '旧密码不对' }, 401);
        const salt = crypto.randomUUID().replace(/-/g, '');
        await env.HOUSE.put('pass', salt + ':' + (await pbkdf2(newPw, salt)));
        return json({ ok: true });
      }

      return json({ ok: false, error: 'not found' }, 404);
    } catch (err) {
      return json({ ok: false, error: String((err && err.message) || err) }, 500);
    }
  }
};
