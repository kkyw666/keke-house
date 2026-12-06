'use strict';
/* 把当前隧道地址推到 GitHub Pages（keke-house-link），固定入口用。
 * 用法: node bin/publish.js https://xxx.trycloudflare.com
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const TOKEN_FILE = path.join(ROOT, 'data', 'github-token.txt');
const REPO = 'kkyw666/keke-house-link';
const BRANCH = 'gh-pages';

const base = String(process.argv[2] || '').split('?')[0].replace(/\/+$/, '');
if (!/^https:\/\//.test(base)) { console.error('bad url: ' + base); process.exit(1); }

let token = '';
try { token = fs.readFileSync(TOKEN_FILE, 'utf8').trim(); } catch (e) {
  console.error('no token at ' + TOKEN_FILE); process.exit(1);
}

const api = 'https://api.github.com/repos/' + REPO + '/contents/';
const H = {
  Authorization: 'token ' + token,
  'User-Agent': 'keke-house-phone',
  Accept: 'application/vnd.github+json'
};

async function getFile(name) {
  const r = await fetch(api + name + '?ref=' + BRANCH, { headers: H });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('GET ' + name + ' ' + r.status);
  const j = await r.json();
  return { sha: j.sha, text: Buffer.from(j.content, 'base64').toString('utf8') };
}

async function putFile(name, text, message) {
  const cur = await getFile(name);
  if (cur && cur.text === text) { console.log(name + ' 无变化'); return false; }
  const body = {
    message,
    content: Buffer.from(text, 'utf8').toString('base64'),
    branch: BRANCH
  };
  if (cur && cur.sha) body.sha = cur.sha;
  const p = await fetch(api + name, {
    method: 'PUT',
    headers: Object.assign({ 'Content-Type': 'application/json' }, H),
    body: JSON.stringify(body)
  });
  if (!p.ok) throw new Error('PUT ' + name + ' ' + p.status + ' ' + (await p.text()).slice(0, 200));
  console.log('已更新 ' + name);
  return true;
}

(async () => {
  const latest = {
    url: base + '/',
    base,
    updated: new Date().toISOString(),
    by: 'phone'
  };
  await putFile('latest.json', JSON.stringify(latest, null, 2) + '\n', 'link: ' + base);
  try {
    const idx = await getFile('index.html');
    if (idx && idx.text) {
      const next = idx.text.replace(/var FALLBACK = '[^']*';/, "var FALLBACK = '" + base + "/';");
      if (next !== idx.text) await putFile('index.html', next, 'fallback: ' + base);
    }
  } catch (e) {
    console.error('index.html 跳过: ' + e.message);
  }
  console.log('published ' + base);
})().catch(e => { console.error('publish failed: ' + e.message); process.exit(1); });
