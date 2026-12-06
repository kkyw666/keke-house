/* 可可叔叔的小屋 · 离线缓存
   装好后第一次联网打开，就把外壳（HTML/CSS/JS/图标）存下来：
   - 点桌面图标启动：先走网络，4 秒没响应就用缓存，绝不空屏
   - 样式和脚本：先用缓存立刻画出来，后台再更新
   - 音频等 Range 请求不经过缓存，拖动进度不受影响 */

var CACHE = 'keke-house-v12';

var SHELL = [
  './',
  './index.html',
  './house.css?v=12',
  './house.js?v=12',
  './games.js?v=12',
  './data.js?v=12',
  './api.js?v=12',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      return Promise.all(SHELL.map(function(u){
        return fetch(new Request(u, {cache: 'reload'})).then(function(r){
          if(r && r.ok) return c.put(u, r);
        }).catch(function(){});
      }));
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

function timeout(ms){
  return new Promise(function(_, reject){ setTimeout(reject, ms); });
}

function put(req, res){
  if(!res || !res.ok) return;
  var copy = res.clone();
  caches.open(CACHE).then(function(c){ c.put(req, copy); }).catch(function(){});
}

function networkFirst(req){
  return Promise.race([
    fetch(req, {cache: 'reload'}).then(function(res){
      put(req, res);
      return res;
    }),
    timeout(4000).then(function(){ throw new Error('timeout'); })
  ]).catch(function(){
    return caches.match(req).then(function(hit){
      return hit || caches.match('./index.html');
    }).then(function(hit){
      return hit || caches.match('./');
    }).then(function(hit){
      return hit || Response.error();
    });
  });
}

function staleWhileRevalidate(req){
  return caches.match(req).then(function(hit){
    var net = fetch(req, {cache: 'reload'}).then(function(res){
      put(req, res);
      return res;
    }).catch(function(){ return hit || Response.error(); });
    return hit || net;
  });
}

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET') return;
  var url;
  try{ url = new URL(req.url); }catch(_){ return; }
  if(url.origin !== location.origin) return;
  if(req.headers.get('range')) return;

  if(req.mode === 'navigate'){
    e.respondWith(networkFirst(req));
    return;
  }
  e.respondWith(staleWhileRevalidate(req));
});
