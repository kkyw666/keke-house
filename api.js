/* 小屋服务地址
   - 手机直连（IPv6 的 *.kekepart.top:8090）/ 本地 / trycloudflare：同源 /api
   - GitHub Pages 上：只做静态展示，不调接口 */
(function(){
  var h = location.hostname;
  var local = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(h) ||
              /\.trycloudflare\.com$/.test(h) ||
              /\.kekepart\.top$/.test(h) ||
              /^\d+\.\d+\.\d+\.\d+$/.test(h) ||
              h === '::1';
  window.HOUSE_API = local ? '' : 'https://keke-house-api.kekecloud4ad9.workers.dev';
})();
