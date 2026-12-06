/* 打包单文件离线版：把 CSS / JS / 内容 / 封面全部内联进一个 HTML。
   用法：node tools/build-offline.js
   产物：keke-house-offline.html（手机存下来，双击就能看，不需要网络） */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const b64 = (p, type) => 'data:' + type + ';base64,' + fs.readFileSync(path.join(root, p)).toString('base64');

let html = read('index.html');

/* 1. 样式内联 */
const css = read('house.css');
html = html.replace(/<link rel="stylesheet" href="house\.css\?v=\d+">/, '<style>\n' + css + '\n</style>');

/* 2. 清单 / 图标：离线文件用不上，换成内联图标 */
html = html.replace(/<link rel="manifest"[^>]*>\n?/, '');
html = html.replace(/<link rel="apple-touch-icon"[^>]*>/, '<link rel="apple-touch-icon" href="' + b64('icons/icon-180.png', 'image/png') + '">');

/* 3. 脚本内联：data.js -> api.js(关掉服务) -> games.js -> house.js */
let data = read('data.js');

/* 封面内联成 data URI */
data = data.split('covers/bfcm-skate.jpg').join(b64('covers/bfcm-skate.jpg', 'image/jpeg'));
data = data.split('covers/lucky-draw.jpg').join(b64('covers/lucky-draw.jpg', 'image/jpeg'));

/* 离线版不放歌：音频没法塞进单文件，避免点了没声音 */
data = data.replace(/"music":\s*\[[\s\S]*?\],\s*"games"/, '"music": [],\n  "games"');

const api = 'window.HOUSE_API = ""; /* 离线版不连服务 */';
const games = read('games.js');
const house = read('house.js');

html = html.replace(/<script src="data\.js\?v=\d+"><\/script>/, '<script>\n' + data + '\n</script>');
html = html.replace(/<script src="api\.js\?v=\d+"><\/script>/, '<script>\n' + api + '\n</script>');
html = html.replace(/<script src="games\.js\?v=\d+"><\/script>/, '<script>\n' + games + '\n</script>');
html = html.replace(/<script src="house\.js\?v=\d+"><\/script>/, '<script>\n' + house + '\n</script>');

/* 4. 标题里标一下离线版 */
html = html.replace('<title>可可叔叔的小屋</title>', '<title>可可叔叔的小屋 · 离线版</title>');

const out = path.join(root, 'keke-house-offline.html');
fs.writeFileSync(out, html, 'utf8');
console.log('written', out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
