# 手机本地部署（Termux + GitHub 中转）

站点跑在手机上，浏览器访问 `http://127.0.0.1:<端口>`，**不需要梯子、不依赖 Cloudflare Worker**。
GitHub 只当中转：改完内容推上去，手机执行一次更新脚本即可。

## 一条命令装好

Termux 里执行（端口自动挑空闲的 8080–8119，避开你其他项目）：

```sh
curl -L https://kkyw666.github.io/keke-house/phone/install.sh | sh
```

它会：

1. 装 `python / curl / tar`
2. 挑一个没被占用的端口，写进 `~/.keke-port`
3. 把站点拉到 `~/keke-house`
4. 写开机自启脚本 `~/.termux/boot/keke-house.sh`
5. 立刻起服务，并打印 `http://127.0.0.1:<端口>`

**开机自启要装 [Termux:Boot](https://f-droid.org/packages/com.termux.boot/) 并先打开它一次**，否则 `~/.termux/boot/` 不会执行。

## 更新内容

```sh
sh ~/keke-house/phone/termux-update.sh
```

## 常用命令

```sh
# 当前端口
cat ~/.keke-port

# 服务在不在
pgrep -f "http.server"

# 停
pkill -f "http.server $(cat ~/.keke-port)"

# 手动起
cd ~/keke-house && nohup python -m http.server $(cat ~/.keke-port) --bind 127.0.0.1 > server.log 2>&1 &
```

## 说明

- 本地地址下 `house.js` 会**自动关掉 Worker 请求**，也不注册 Service Worker，所以首屏不卡、改文件刷新立刻生效。
- 后台 `admin.html` 在本地打开时保存/上传仍走 Worker，需要梯子；只改文案可以直接改仓库 `data.js` 再跑更新脚本。
- 音乐文件在仓库 `music/`，本地服务能正常放；KV 里上传的歌（`workers.dev` 链接）无梯子时放不出来。
- `127.0.0.1` 永远指向本机，换 WiFi / 热点都不影响。
