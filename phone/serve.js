/* 手机本地服务：静态站点 + 本地后台 API（不用 Worker / 不用梯子）
   node phone/serve.js . 8090 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(process.argv[2] || '.');
const port = parseInt(process.argv[3] || '8090', 10);
const DATA_FILE = path.join(root, 'data.js');
const PASS_FILE = path.join(root, 'data', 'admin-pass.txt');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.sh': 'text/plain; charset=utf-8'
};

/* ---------- 密码 / token ---------- */
function readPass() {
  try { return fs.readFileSync(PASS_FILE, 'utf8').trim(); } catch (e) { return ''; }
}
function ensurePass() {
  let p = readPass();
  if (!p) {
    p = 'kkywandpart';
    fs.mkdirSync(path.dirname(PASS_FILE), { recursive: true });
    fs.writeFileSync(PASS_FILE, p + '\n', { mode: 0o600 });
  }
  return p;
}
const DAY = 86400000;

/* 无状态 token：过期时间 + 密码签名，重启服务或断电都不掉登录 */
function sign(exp) {
  return crypto.createHmac('sha256', ensurePass()).update('keke-house|' + exp).digest('hex');
}
function issueToken() {
  const exp = Date.now() + 30 * DAY;
  return exp + '.' + sign(exp);
}
function checkToken(req) {
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
  if (!m) return false;
  const parts = m[1].split('.');
  const exp = Number(parts[0]);
  const sig = parts[1] || '';
  if (!exp || exp < Date.now() || !sig) return false;
  const want = sign(exp);
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(want, 'hex');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

/* ---------- data.js 读写 ---------- */
const PREFIX = /^\s*window\.SITE_DATA\s*=\s*/;
function readData() {
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  const text = raw.replace(PREFIX, '').replace(/;\s*$/, '');
  return JSON.parse(text);
}
function writeData(obj) {
  fs.writeFileSync(DATA_FILE, 'window.SITE_DATA = ' + JSON.stringify(obj, null, 2) + ';\n', 'utf8');
}

/* ---------- 同步到 GitHub 仓库 ---------- */
const TOKEN_FILE = path.join(root, 'data', 'github-token.txt');
const REPO = 'kkyw666/keke-house';
const BRANCH = 'main';

function readToken() {
  try { return fs.readFileSync(TOKEN_FILE, 'utf8').trim(); } catch (e) { return ''; }
}

async function ghPut(repoPath, buf, message) {
  const token = readToken();
  if (!token) throw new Error('没有 github token');
  const enc = repoPath.split('/').map(encodeURIComponent).join('/');
  const api = 'https://api.github.com/repos/' + REPO + '/contents/' + enc;
  const H = {
    Authorization: 'token ' + token,
    'User-Agent': 'keke-house-phone',
    Accept: 'application/vnd.github+json'
  };
  const cur = await fetch(api + '?ref=' + BRANCH, { headers: H });
  let sha = '';
  if (cur.ok) {
    const j = await cur.json();
    sha = j.sha;
    if (Buffer.from(j.content, 'base64').equals(buf)) return 'unchanged';
  }
  else if (cur.status !== 404) { throw new Error('GET ' + cur.status); }
  const body = { message: message, content: buf.toString('base64'), branch: BRANCH };
  if (sha) body.sha = sha;
  const p = await fetch(api, {
    method: 'PUT',
    headers: Object.assign({ 'Content-Type': 'application/json' }, H),
    body: JSON.stringify(body)
  });
  if (!p.ok) throw new Error('PUT ' + p.status + ' ' + (await p.text()).slice(0, 120));
  return true;
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise(function(_, reject){ setTimeout(function(){ reject(new Error('同步超时')); }, ms); })
  ]);
}

/* 编辑时每 1.2 秒都会保存一次，这里合并成一次提交：停手 15 秒后再推仓库 */
let dataSyncTimer = null;
function scheduleDataSync() {
  if (dataSyncTimer) clearTimeout(dataSyncTimer);
  dataSyncTimer = setTimeout(function(){
    dataSyncTimer = null;
    try {
      ghPut('data.js', fs.readFileSync(DATA_FILE), 'admin: 更新内容')
        .then(function(r){ console.log('sync data.js: ' + r); })
        .catch(function(e){ console.log('sync data.js failed: ' + e.message); });
    } catch (e) {
      console.log('sync data.js failed: ' + e.message);
    }
  }, 15000);
}

/* ---------- 工具 ---------- */
function json(res, code, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': body.length, 'cache-control': 'no-store' });
  res.end(body);
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/* ---------- API ---------- */
async function handleApi(req, res, url) {
  const p = url.pathname;

  if (p === '/api/site' && req.method === 'GET') {
    try { return json(res, 200, { ok: true, data: readData() }); }
    catch (e) { return json(res, 500, { ok: false, error: 'data.js 读不出来' }); }
  }

  if (p === '/api/login' && req.method === 'POST') {
    const body = await readBody(req, 1 << 20).catch(() => Buffer.alloc(0));
    let pw = '';
    try { pw = String(JSON.parse(body.toString('utf8')).password || ''); } catch (e) { /* 空 */ }
    if (pw && pw === ensurePass()) return json(res, 200, { ok: true, token: issueToken() });
    return json(res, 401, { ok: false, error: '密码不对' });
  }

  if (p === '/api/check' && req.method === 'GET') {
    return checkToken(req) ? json(res, 200, { ok: true }) : json(res, 401, { ok: false, error: '登录已过期' });
  }

  /* 以下都要 token */
  if (p.startsWith('/api/') && !checkToken(req)) {
    return json(res, 401, { ok: false, error: '登录已过期' });
  }

  if (p === '/api/save' && req.method === 'POST') {
    const body = await readBody(req, 4 << 20).catch(() => null);
    if (!body) return json(res, 413, { ok: false, error: '内容太大' });
    let obj;
    try { obj = JSON.parse(body.toString('utf8')); } catch (e) { return json(res, 400, { ok: false, error: '内容不是合法 JSON' }); }
    try { writeData(obj); } catch (e) { return json(res, 500, { ok: false, error: '写入失败：' + e.message }); }
    try { fs.writeFileSync(path.join(root, 'data', '.last-local-save'), String(Date.now())); } catch (e) { /* 标记失败不影响保存 */ }
    scheduleDataSync();
    return json(res, 200, { ok: true, updated: Date.now(), sync: 'queued' });
  }

  if (p === '/api/upload' && req.method === 'POST') {
    const name = String(url.searchParams.get('name') || '');
    if (!/^(images|covers|music|icons)\/[A-Za-z0-9._\-\/]+$/.test(name) || name.includes('..')) {
      return json(res, 400, { ok: false, error: '文件名不合法' });
    }
    const body = await readBody(req, 26 << 20).catch(() => null);
    if (!body) return json(res, 413, { ok: false, error: '文件超过 25MB' });
    const target = path.join(root, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, body);
    let sync = 'skipped';
    try {
      await withTimeout(ghPut(name, body, 'upload: ' + name), 25000);
      sync = 'ok';
    } catch (e) {
      sync = 'failed: ' + e.message;
    }
    /* 同步成功就用 Pages 的绝对地址（两边都能取到），失败就留相对地址 */
    const publicUrl = sync === 'ok' ? 'https://kkyw666.github.io/keke-house/' + name : name;
    return json(res, 200, { ok: true, url: publicUrl, local: name, size: body.length, sync: sync });
  }

  if (p === '/api/password' && req.method === 'POST') {
    const body = await readBody(req, 1 << 20).catch(() => Buffer.alloc(0));
    let old = '', next = '';
    try { const j = JSON.parse(body.toString('utf8')); old = String(j.old || ''); next = String(j.new || ''); } catch (e) { /* 空 */ }
    if (next.length < 4) return json(res, 400, { ok: false, error: '新密码至少 4 位' });
    if (old !== readPass()) return json(res, 401, { ok: false, error: '旧密码不对' });
    fs.writeFileSync(PASS_FILE, next + '\n', { mode: 0o600 });
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { ok: false, error: '没有这个接口' });
}

/* ---------- 游戏反代（IPv6 直连时按主机名分流） ---------- */
/* house.kekepart.top:8090 -> 本服务；lucky/skate/ski:8090 -> 各自端口 */
const GAME_HOSTS = { lucky: 8737, skate: 8790, ski: 8738 };

function gamePortForHost(hostHeader) {
  const name = String(hostHeader || '').split(':')[0].toLowerCase();
  return GAME_HOSTS[name.split('.')[0]] || 0;
}

function proxyTo(req, res, targetPort) {
  const headers = Object.assign({}, req.headers, { host: '127.0.0.1:' + targetPort });
  delete headers['accept-encoding'];
  const up = http.request({
    host: '127.0.0.1', port: targetPort, path: req.url, method: req.method, headers: headers
  }, function (ur) {
    res.writeHead(ur.statusCode || 502, ur.headers);
    ur.pipe(res);
  });
  up.on('error', function () {
    try {
      res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('game offline');
    } catch (e) { /* ignore */ }
  });
  req.pipe(up);
}

function proxyUpgrade(req, socket, head, targetPort) {
  const headers = Object.assign({}, req.headers, { host: '127.0.0.1:' + targetPort });
  const up = http.request({
    host: '127.0.0.1', port: targetPort, path: req.url, method: req.method, headers: headers
  });
  function writeHead(status, message, h) {
    const lines = ['HTTP/1.1 ' + status + ' ' + message];
    Object.keys(h || {}).forEach(function (k) { lines.push(k + ': ' + h[k]); });
    socket.write(lines.join('\r\n') + '\r\n\r\n');
  }
  up.on('upgrade', function (pres, psock, phead) {
    writeHead(101, 'Switching Protocols', pres.headers);
    if (phead && phead.length) socket.write(phead);
    psock.pipe(socket);
    socket.pipe(psock);
    psock.on('error', function () { socket.destroy(); });
    socket.on('error', function () { psock.destroy(); });
  });
  up.on('response', function (pres) {
    writeHead(pres.statusCode || 502, pres.statusMessage || 'Bad Gateway', pres.headers);
    pres.pipe(socket);
  });
  up.on('error', function () {
    try { socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n'); } catch (e) { /* ignore */ }
  });
  up.end();
}

/* ---------- 静态文件 ---------- */
function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(root, rel);
  if (!file.startsWith(root)) { res.writeHead(403); return res.end('forbidden'); }

  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('not found');
    }
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
      let start = m[1] ? parseInt(m[1], 10) : 0;
      let end = m[2] ? parseInt(m[2], 10) : st.size - 1;
      if (start >= st.size) {
        res.writeHead(416, { 'content-range': 'bytes */' + st.size });
        return res.end();
      }
      end = Math.min(end, st.size - 1);
      res.writeHead(206, {
        'content-type': type,
        'content-range': 'bytes ' + start + '-' + end + '/' + st.size,
        'accept-ranges': 'bytes',
        'content-length': end - start + 1
      });
      fs.createReadStream(file, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { 'content-type': type, 'content-length': st.size, 'accept-ranges': 'bytes' });
      fs.createReadStream(file).pipe(res);
    }
  });
}

const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url || '/', 'http://127.0.0.1'); } catch (e) { res.writeHead(400); return res.end('bad url'); }

  const gamePort = gamePortForHost(req.headers.host);
  if (gamePort) { proxyTo(req, res, gamePort); return; }

  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch((e) => {
      try { json(res, 500, { ok: false, error: e.message }); } catch (_) { /* ignore */ }
    });
    return;
  }
  serveStatic(req, res, url);
});

/* WebSocket（滑板乐园 / 滑雪 / 摇奖机联机）也要透传 */
server.on('upgrade', (req, socket, head) => {
  const gamePort = gamePortForHost(req.headers.host);
  if (!gamePort) { socket.destroy(); return; }
  proxyUpgrade(req, socket, head, gamePort);
});

/* 不写 host → Node 自动双栈（:: 同时收 IPv4/IPv6），IPv6 直连与隧道回源都能用 */
server.listen(port, () => {
  ensurePass();
  const v6 = Object.values(require('os').networkInterfaces()).flat()
    .filter((i) => i.family === 'IPv6' || i.family === 6)
    .map((i) => i.address)
    .filter((a) => a && a !== '::1' && !/^fe80/i.test(a));
  console.log('serving ' + root + ' on http://127.0.0.1:' + port + ' (+ /api)');
  if (v6.length) console.log('ipv6: http://[' + v6[0] + ']:' + port + '/');
});
