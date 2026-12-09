/* 手机 IPv6 动态地址 → Cloudflare AAAA 记录
   手机拿的是运营商下发的前缀，会变；变一次就同步四个名字。
   node phone/v6-ddns.js            单次同步
   node phone/v6-ddns.js --loop     每 5 分钟检查（house-start 里常驻） */
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TOKEN_FILE = path.join(ROOT, 'data', 'cf-token.txt');
const STATE_FILE = path.join(ROOT, 'data', '.last-v6');
const ZONE_ID = 'dfb0ff7bfe2b8a376fbbea896e666c24';
const NAMES = ['house', 'www', 'lucky', 'skate', 'ski'];

function token() {
  try { return fs.readFileSync(TOKEN_FILE, 'utf8').trim(); } catch (e) { return ''; }
}

function currentV6() {
  const list = [];
  const ifs = os.networkInterfaces();
  Object.keys(ifs).forEach(function (name) {
    (ifs[name] || []).forEach(function (i) {
      if ((i.family === 'IPv6' || i.family === 6) && !i.internal) {
        const a = i.address || '';
        if (a && a !== '::1' && !/^fe80/i.test(a) && !/^fd/i.test(a)) list.push(a);
      }
    });
  });
  /* 优先非临时地址（EUI-64 那种稳定后缀），临时地址会轮换 */
  return list.find((a) => !a.includes(':%')) || list[0] || '';
}

async function cf(method, p, body) {
  const r = await fetch('https://api.cloudflare.com/client/v4' + p, {
    method: method,
    headers: {
      Authorization: 'Bearer ' + token(),
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const j = await r.json().catch(function () { return {}; });
  if (!r.ok || !j.success) throw new Error(method + ' ' + p + ' -> ' + r.status + ' ' + JSON.stringify(j.errors || j).slice(0, 160));
  return j.result;
}

async function syncOnce(force) {
  const tok = token();
  if (!tok) { console.log('v6-ddns: 没有 data/cf-token.txt，跳过'); return; }
  const ip = currentV6();
  if (!ip) { console.log('v6-ddns: 本机没有全局 IPv6，跳过'); return; }

  let last = '';
  try { last = fs.readFileSync(STATE_FILE, 'utf8').trim(); } catch (e) { /* 首次 */ }
  if (!force && last === ip) { return; }

  for (const name of NAMES) {
    const fqdn = name + '.kekepart.top';
    let recs = [];
    try { recs = await cf('GET', '/zones/' + ZONE_ID + '/dns_records?name=' + fqdn); }
    catch (e) { console.log('v6-ddns: 查 ' + fqdn + ' 失败 ' + e.message); continue; }

    /* CNAME / A 都要拆掉，否则浏览器会优先走被掐的 IPv4 */
    for (const r of recs) {
      if (r.type === 'CNAME' || r.type === 'A') {
        try {
          await cf('DELETE', '/zones/' + ZONE_ID + '/dns_records/' + r.id);
          console.log('v6-ddns: 删除 ' + fqdn + ' ' + r.type + ' ' + r.content);
        } catch (e) { console.log('v6-ddns: 删除 ' + fqdn + ' ' + r.type + ' 失败 ' + e.message); }
      }
    }

    const aaaa = recs.find((r) => r.type === 'AAAA');
    const body = { type: 'AAAA', name: fqdn, content: ip, ttl: 60, proxied: false };
    try {
      if (aaaa) {
        if (aaaa.content !== ip) {
          await cf('PUT', '/zones/' + ZONE_ID + '/dns_records/' + aaaa.id, body);
          console.log('v6-ddns: 更新 ' + fqdn + ' -> ' + ip);
        }
      } else {
        await cf('POST', '/zones/' + ZONE_ID + '/dns_records', body);
        console.log('v6-ddns: 新建 ' + fqdn + ' -> ' + ip);
      }
    } catch (e) { console.log('v6-ddns: 写 ' + fqdn + ' 失败 ' + e.message); }
  }

  try { fs.writeFileSync(STATE_FILE, ip + '\n'); } catch (e) { /* ignore */ }
  console.log('v6-ddns: 当前 IPv6 = ' + ip);
}

async function main() {
  if (process.argv.includes('--loop')) {
    await syncOnce(true).catch((e) => console.log('v6-ddns: ' + e.message));
    setInterval(function () {
      syncOnce(false).catch((e) => console.log('v6-ddns: ' + e.message));
    }, 300000);
    console.log('v6-ddns: 每 5 分钟检查一次');
  } else {
    await syncOnce(true).catch((e) => { console.log('v6-ddns: ' + e.message); process.exitCode = 1; });
  }
}

main();
