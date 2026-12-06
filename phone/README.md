# 手机本地部署（Termux + GitHub 中转）

站点跑在手机上，浏览器访问 `http://127.0.0.1:8080`，**不需要梯子、不依赖 Cloudflare Worker**。
GitHub 只负责中转：改完内容推上去，手机执行一次更新脚本即可。

## 一次性安装

1. 装 **Termux**（F-Droid 版，Google Play 版已停更）
2. 打开 Termux，粘贴（把仓库里的 `phone/termux-setup.sh` 内容贴进去也行）：

```sh
pkg update -y && pkg install -y python curl tar
mkdir -p ~/keke-house && cd ~/keke-house
curl -L -o site.tar.gz https://api.github.com/repos/kkyw666/keke-house/tarball/main
tar xzf site.tar.gz --strip-components=1 && rm site.tar.gz
termux-wake-lock
nohup python -m http.server 8080 --bind 127.0.0.1 > server.log 2>&1 &
```

3. 手机浏览器打开 `http://127.0.0.1:8080`，菜单里「添加到主屏幕」。

## 更新内容

电脑上改完（后台或直接改仓库），把改动推到 GitHub，然后 Termux 里：

```sh
sh ~/keke-house/phone/termux-update.sh
```

刷新页面就是最新内容。

## 常用命令

```sh
# 看服务有没有在跑
pgrep -f "http.server 8080"

# 停
pkill -f "http.server 8080"

# 再起（开机后或 Termux 被杀掉后）
cd ~/keke-house && nohup python -m http.server 8080 --bind 127.0.0.1 > server.log 2>&1 &
```

想让 Termux 关屏也不被杀：通知栏点 Termux 的「Acquire wakelock」，或在设置里给 Termux 关掉电池优化。

## 说明

- 本地地址下 `house.js` 会**自动关掉 Worker 请求**（`127.0.0.1` / `localhost` 判定），所以首屏不卡、不报错，内容全用仓库里的 `data.js`。
- 后台（`admin.html`）在本地打开时仍然会连 Worker 保存/上传，那一步需要梯子；只改文案可以直接改仓库 `data.js` 再更新。
- 音乐文件在仓库 `music/`，本地服务能正常放；KV 里上传的歌（`workers.dev` 链接）在无梯子时放不出来。
- 如果换了网络、手机热点重启，`127.0.0.1` 不受影响，它永远指向本机。
