/* 只拉“代码”到手机（不走大 tarball，几秒完成）
   跳过 music/ covers/ icons/ worker/ tools/，只同步 html/css/js/sh/md。
   用法：node phone/sync.js [--force]   （--force 时连 data.js 也强制覆盖） */
const fs = require('fs');
const path = require('path');

const SHARE = path.resolve(__dirname, '..');
const root = SHARE;
const TOKEN_FILE = path.join(root, 'data', 'github-token.txt');
const MARK_FILE = path.join(root, 'data', '.last-local-save');
const REPO = 'kkyw666/keke-house';
const BRANCH = 'main';

const SKIP_PREFIX = ['music/', 'covers/', 'icons/', 'worker/', 'tools/', 'link-site/', '.git'];
const KEEP_EXT = ['.html', '.css', '.js', '.json', '.webmanifest', '.sh', '.md', '.txt'];
/* 没有扩展名的脚本也要同步 */
const KEEP_FILES = ['phone/house-start', 'phone/house-watchdog'];

function readToken() {
  try { return fs.readFileSync(TOKEN_FILE, 'utf8').trim(); } catch (e) { return ''; }
}

const H = { 'User-Agent': 'keke-house-phone', Accept: 'application/vnd.github+json' };

(async function(){
  const force = process.argv.includes('--force');
  const token = readToken();
  if (!token) { console.log('没有 token'); return; }
  H.Authorization = 'token ' + token;

  /* 手机刚保存过 60 秒内不动 data.js，避免覆盖自己 */
  let recentSave = false;
  try {
    const t = parseInt(fs.readFileSync(MARK_FILE, 'utf8'), 10);
    recentSave = !!(t && Date.now() - t < 60000);
  } catch (e) { /* 无标记 */ }

  const tr = await fetch('https://api.github.com/repos/' + REPO + '/git/trees/' + BRANCH + '?recursive=1', { headers: H });
  if (!tr.ok) { console.log('拿目录失败 ' + tr.status); return; }
  const tree = (await tr.json()).tree || [];

  let written = 0, same = 0, failed = 0;
  for (const item of tree) {
    if (item.type !== 'blob') continue;
    const p = item.path;
    if (SKIP_PREFIX.some(function(s){ return p.startsWith(s); })) continue;
    if (!KEEP_EXT.some(function(e){ return p.endsWith(e); }) && KEEP_FILES.indexOf(p) < 0) continue;
    if (p === 'data.js' && recentSave && !force) continue;

    const br = await fetch('https://api.github.com/repos/' + REPO + '/git/blobs/' + item.sha, { headers: H });
    if (!br.ok) { failed++; continue; }
    const b64 = (await br.json()).content || '';
    const buf = Buffer.from(b64, 'base64');

    const target = path.join(root, p);
    let cur = null;
    try { cur = fs.readFileSync(target); } catch (e) { /* 新文件 */ }
    if (cur && cur.equals(buf)) { same++; continue; }

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, buf);
    written++;
    console.log('更新 ' + p);
  }
  console.log('完成：写入 ' + written + '，未变 ' + same + '，失败 ' + failed);
})().catch(function(e){ console.log('sync 出错: ' + e.message); });
