/* 可可叔叔的小屋 · 离线缓存
   在线时强制绕过 HTTP 缓存拿最新文件（cache: reload），
   断网时用上次缓存。这样改了代码不用等 10 分钟缓存过期。 */
var CACHE = 'keke-house-v3';

self.addEventListener('install', function(){
  self.skipWaiting();
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); }).then(function(){
      // 新版本接管时，把还开着的页面刷一次，避免旧 JS 继续跑
      return self.clients.matchAll({type: 'window'}).then(function(list){
        list.forEach(function(c){ try{ c.navigate(c.url); }catch(_){} });
      });
    })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET') return;
  var url;
  try{ url = new URL(req.url); }catch(_){ return; }
  if(url.origin !== location.origin) return;

  e.respondWith(
    fetch(req, {cache: 'reload'}).then(function(res){
      if(res && res.ok){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, copy); }).catch(function(){});
      }
      return res;
    }).catch(function(){
      return caches.match(req).then(function(hit){
        if(hit) return hit;
        if(req.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    })
  );
});
