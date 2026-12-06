# 手机部署（Termux + cloudflared + GitHub 中转）

跟自己另外三个游戏同一套：

```
手机 Termux :8090
   ├─ 本地   http://127.0.0.1:8090
   ├─ 局域网 http://<手机内网IP>:8090
   └─ cloudflared 快速隧道  https://xxxx.trycloudflare.com
                              ↑ 每次启动会变
GitHub Pages 固定入口（只存“当前地址”）
   https://kkyw666.github.io/keke-house-link/  → 读 latest.json → 跳转
```

## 目录

```
~/keke-house/
  ├─ phone/serve.js         静态服务（Range，音乐可拖进度）
  ├─ phone/house-start      起服务 + 起隧道 + 发布地址 + ntfy 通知
  ├─ phone/house-watchdog   60 秒巡检，本地或隧道挂了就重启
  ├─ phone/publish.js       把当前隧道地址写进 keke-house-link
  └─ data/github-token.txt  发布用的 token（从 skate 那边拷过来的）
~/.termux/boot/04-house.sh  开机自启
~/.bashrc                   [auto] 小屋服务未运行，启动中…
```

## 常驻

```sh
sh ~/keke-house/phone/house-start     # 起（幂等，会先清旧进程）
tail -f ~/keke-house-cf.log           # 看隧道
tail -f ~/keke-house-watchdog.log     # 看看门狗
```

## 更新内容

```sh
sh ~/keke-house/phone/termux-update.sh
```

只覆盖站点文件并重启服务，不改隧道。

## 说明

- 隧道地址每次启动都会变，固定入口靠 `latest.json` 自动跟上；跳转页里还有一份 `FALLBACK` 兜底。
- 在 `127.0.0.1` 和 `*.trycloudflare.com` 下，`house.js` 不连 Cloudflare Worker，内容直接用仓库里的 `data.js`——不挂梯子也不会卡。
- 后台 `admin.html` 的保存/上传仍走 Worker，需要梯子；只改文案可以直接改仓库再更新。
- 仓库 `music/` 里的歌本地能放；KV 上传的歌（workers.dev 链接）无梯子时放不出来。
