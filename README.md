# 可可叔叔的小屋

线上地址：**https://kkyw666.github.io/keke-house/**（手机直接打开，可加到主屏幕）
扫码：https://kkyw666.github.io/keke-house/qr.png

赛璐璐动画风的个人主页：一首歌、几格游戏、一个云盘入口。
3px 黑边 + 硬阴影 + 高饱和纯色，背景形状能被鼠标拨开、点击炸开，标题字和贴纸可拖拽回弹。

## 文件

| 文件 | 作用 |
|---|---|
| `index.html` | 首页 |
| `admin.html` | 后台：文案、音乐、游戏、封面、发布 |
| `data.js` | 线上内容（后台自动写这个文件） |
| `house.css` / `house.js` | 首页样式与逻辑 |
| `admin.css` / `admin.js` | 后台样式与逻辑 |
| `admin-pass.js` | 后台密码哈希 |
| `music/` | 上传的音频 |
| `images/` | 上传的图片 |
| `sw.js` / `manifest.webmanifest` | 离线缓存 / 加到主屏幕 |

## 后台怎么用

1. 打开 `admin.html`，密码默认 **kekehouse**。
2. 第一次：进「导入导出」→「一键发布」→ 填 GitHub token → 勾「记住」。
   - 建一个 Fine-grained token：Repository access 只选 `kkyw666/keke-house`，Permissions → Contents = **Read and write**。
   - token 只存在你这台设备的浏览器里，不会写进网页。
3. 之后改任何东西，停手约 3 秒就**自动提交到 GitHub**；也可以点右上角「立即发布」。
4. GitHub Pages 自己重建，约 1 分钟手机刷新就是新内容。

### 传音乐

「音乐」页签 → `上传音频到 music/`（≤25MB，需要 token）→ 自动填好路径。
也可以直接填在线直链。上传完会自动发布。

### 传图片

游戏封面：选本地图片，会压到 720px 存在草稿里预览；点发布时自动传进 `images/`，`data.js` 里只留路径。
音乐封面同理。也可以直接填图片网址。

### 换设备 / 手机

- 手机后台一样能用，只是 token 要在手机上再填一次（存那台手机的浏览器）。
- 换设备前先点「拉取线上最新」，免得用旧内容覆盖。

## 后台密码

- 默认 **kekehouse**；「导入导出」最下面可以改。
- 改完只在本机立即生效；要让所有设备都用新密码，把生成的哈希替换 `admin-pass.js` 的 `window.ADMIN_HASH`。
- 这是纯前端门锁，能挡随手点进来的人。真要严格，用 Cloudflare Access 或不部署 `admin.html`。

## 边界 & 提醒

- 自动发布依赖你浏览器里的 token：token 泄露 = 别人能改仓库，别在公用电脑勾「记住」。
- Pages 重建约 1 分钟；浏览器缓存最多再拖 10 分钟，强制刷新可立即看到。
- 「导出 data.js / 导入 JSON」还在，作为备份和批量恢复用，不是日常流程。
- 断网也能打开：Service Worker 用上次缓存（网络优先）。

## 键盘

- `R`：重新随机背景形状与贴纸配色
- `Esc`：退出游戏
- 播放进度条：点击跳转，聚焦后 `←` `→` 各退/进 5 秒
