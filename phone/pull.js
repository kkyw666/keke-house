/* 从 GitHub 仓库把 data.js 拉到手机（反向同步）
   规则：手机刚保存过（60 秒内）就跳过，避免把自己刚改的内容盖回去。
   用法：node phone/pull.js  [--force] */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const DATA_FILE = path.join(root, 'data.js');
const TOKEN_FILE = path.join(root, 'data', 'github-token.txt');
const MARK_FILE = path.join(root, 'data', '.last-local-save');
const REPO = 'kkyw666/keke-house';
const BRANCH = 'main';

function readToken() {
  try { return fs.readFileSync(TOKEN_FILE, 'utf8').trim(); } catch (e) { return ''; }
}

(async function(){
  const force = process.argv.includes('--force');

  if (!force) {
    try {
      const t = parseInt(fs.readFileSync(MARK_FILE, 'utf8'), 10);
      if (t && Date.now() - t < 60000) {
        console.log('刚在本机保存过，跳过');
        return;
      }
    } catch (e) { /* 没有标记 */ }
  }

  const token = readToken();
  if (!token) { console.log('没有 token，跳过'); return; }

  const api = 'https://api.github.com/repos/' + REPO + '/contents/data.js?ref=' + BRANCH;
  const r = await fetch(api, {
    headers: {
      Authorization: 'token ' + token,
      'User-Agent': 'keke-house-phone',
      Accept: 'application/vnd.github+json'
    }
  });
  if (!r.ok) { console.log('拉取失败 ' + r.status); return; }

  const j = await r.json();
  const remote = Buffer.from(j.content, 'base64');
  let local = Buffer.alloc(0);
  try { local = fs.readFileSync(DATA_FILE); } catch (e) { /* 没有本地文件 */ }

  if (local.equals(remote)) { console.log('已经是最新'); return; }

  /* 简单校验：必须是 window.SITE_DATA = {...}; */
  const text = remote.toString('utf8');
  if (!/^\s*window\.SITE_DATA\s*=\s*\{/.test(text)) {
    console.log('远端内容不像 data.js，放弃');
    return;
  }
  fs.writeFileSync(DATA_FILE, remote);
  console.log('已从仓库更新 data.js（' + remote.length + ' 字节）');
})().catch(function(e){ console.log('pull 出错: ' + e.message); });
