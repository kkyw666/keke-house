#!/data/data/com.termux/files/usr/bin/sh
# 可可叔叔的小屋 · 拉取最新内容（GitHub 当中转）
# 用法：Termux 里执行 sh ~/keke-house/phone/termux-update.sh
set -e

DIR="$HOME/keke-house"
TMP="$DIR/.update"
mkdir -p "$TMP"
cd "$TMP"

echo "== 下载最新版 =="
curl -L --fail --retry 3 -o site.tar.gz https://api.github.com/repos/kkyw666/keke-house/tarball/main
rm -rf pkg && mkdir pkg
tar xzf site.tar.gz -C pkg --strip-components=1
rm -f site.tar.gz

echo "== 覆盖站点文件（保留 server.log） =="
cd "$DIR"
for f in index.html house.css house.js games.js data.js api.js manifest.webmanifest sw.js admin.html admin.css admin.js README.md covers icons music; do
  if [ -e "$TMP/pkg/$f" ]; then
    rm -rf "$DIR/$f"
    cp -R "$TMP/pkg/$f" "$DIR/$f"
  fi
done
rm -rf "$TMP"

echo "== 重启服务 =="
pkill -f "http.server 8080" 2>/dev/null || true
nohup python -m http.server 8080 --bind 127.0.0.1 > "$DIR/server.log" 2>&1 &
sleep 1
echo "已更新，刷新页面即可： http://127.0.0.1:8080"
