/* 小屋服务地址
   - GitHub Pages 上：Cloudflare Worker + KV
   - 手机本地 / trycloudflare 隧道上：同源 /api（由 phone/serve.js 提供，不需要梯子） */
(function(){
  var local = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(location.hostname) ||
              /\.trycloudflare\.com$/.test(location.hostname);
  window.HOUSE_API = local ? '' : 'https://keke-house-api.kekecloud4ad9.workers.dev';
})();
