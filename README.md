# 可可叔叔的小屋

线上地址：**https://kkyw666.github.io/keke-house/**（手机直接打开，可加到主屏幕）
后台：**https://kkyw666.github.io/keke-house/admin.html** · 初始密码 kekehouse（已在面板改过，以你设置的为准）

赛璐璐动画风的个人主页：歌单、游戏库、云盘入口。
3px 黑边 + 硬阴影 + 高饱和纯色，背景形状能被鼠标拨开、点击炸开，标题字和贴纸可拖拽回弹。

## 架构

```
GitHub Pages（静态页面）
        │  GET /api/site
        ▼
Cloudflare Worker  keke-house-api  ──  KV（内容 JSON + 上传文件）
        ▲
        │  密码登录 → token；保存 / 上传
        │
后台 admin.html（电脑、手机都能进）
```

- 页面本身在 Pages；内容、音乐、图片都在 Worker 的 KV 里。
- 后台改完自动存到服务，刷新首页就是新的，不用导出、不用 git push、不用 token。
- 文件走 `/api/file/...`，支持 Range（音乐能拖进度）。
- Worker 源码在 `worker/`，`wrangler.toml` 绑定了 KV；`api.js` 里是服务地址。

## 后台怎么用

1. 打开 `admin.html`，输密码（初始 `kekehouse`，现在以你改的为准）。
2. 改文案 / 加歌 / 加游戏 / 传封面，停手约 1 秒自动保存到线上。
3. 手机打开同一个后台，登录一次即可（token 存那台手机 30 天）。

### 传音乐

「音乐」页签 →「上传音频」，≤25MB，传完自动填地址并保存。

### 传图片

游戏封面选本地图，自动压到 720px JPEG 再上传；音乐封面也可以填图片地址。

### 改密码

「导入导出」→「后台密码」→ 当前密码 + 新密码。服务端立即生效，所有设备下次登录用新密码。

### 换设备

先点「拉取线上最新」，避免用本地旧草稿覆盖。

## 本地开发 / 部署

```bash
# Worker（需要 wrangler 登录 Cloudflare）
cd worker
wrangler deploy
# 首次：创建 KV、设置初始密码
wrangler kv namespace create HOUSE     # 把 id 填进 wrangler.toml
wrangler secret put ADMIN_PASS         # 初始密码
wrangler secret put TOKEN_SECRET       # 随便一串长随机
```

页面：`git push` 到 GitHub，Pages 自动发布。

> 忘了后台密码：KV 里删掉 `pass` 这条，再用 `ADMIN_PASS` 重新登录并设新密码。

## 边界

- KV 免费额度：1GB 存储、每天 10 万读 / 1 千写；个人站够用。单文件 ≤25MB。
- 密码登录有 8 次/10 分钟 的失败锁定。
- 页面能离线打开（Service Worker 缓存），但后台保存和上传需要联网。
- 「导出备份 data.js / 导入 JSON」还在，只作备份。

## 键盘

- `R`：重新随机背景形状与贴纸配色
- `Esc`：退出游戏
- 播放进度条：点击跳转，聚焦后 `←` `→` 各退/进 5 秒
