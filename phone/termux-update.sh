#!/data/data/com.termux/files/usr/bin/sh
# 可可叔叔的小屋 · 拉取最新内容（GitHub 当中转）
# 用法：sh ~/keke-house/phone/termux-update.sh
set -e

DIR="$HOME/keke-house"
PORT=$(cat "$HOME/.keke-port" 2>/dev/null || echo 8090)
TMP="$DIR/.update"

echo "== 下载最新版 =="
mkdir -p "$TMP"
cd "$TMP"
curl -L --fail --retry 3 -o site.tar.gz https://api.github.com/repos/kkyw666/keke-house/tarball/main
rm -rf pkg && mkdir pkg
tar xzf site.tar.gz -C pkg --strip-components=1
rm -f site.tar.gz

echo "== 覆盖站点文件 =="
cd "$DIR"
for f in index.html house.css house.js games.js data.js api.js manifest.webmanifest sw.js admin.html admin.css admin.js README.md covers icons music phone; do
  if [ -e "$TMP/pkg/$f" ]; then
    rm -rf "$DIR/$f"
    cp -R "$TMP/pkg/$f" "$DIR/$f"
  fi
done
rm -rf "$TMP"

echo "== 重启服务（端口 $PORT） =="
pkill -f "http.server $PORT" 2>/dev/null || true
pkill -f "serve.js $DIR" 2>/dev/null || true
if command -v python >/dev/null 2>&1; then
  nohup python -m http.server "$PORT" --bind 127.0.0.1 > "$DIR/server.log" 2>&1 &
elif command -v python3 >/dev/null 2>&1; then
  nohup python3 -m http.server "$PORT" --bind 127.0.0.1 > "$DIR/server.log" 2>&1 &
else
  nohup node "$DIR/phone/serve.js" "$DIR" "$PORT" > "$DIR/server.log" 2>&1 &
fi

echo "== 重启看门狗 =="
pkill -f house-watchdog 2>/dev/null || true
sleep 1
nohup sh "$DIR/phone/house-watchdog" >/dev/null 2>&1 &

sleep 1
echo "已更新： http://127.0.0.1:$PORT"
