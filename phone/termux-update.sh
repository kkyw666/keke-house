#!/data/data/com.termux/files/usr/bin/sh
# 把仓库里的“代码”同步到手机（几秒），然后重启服务
# 用法：sh ~/keke-house/phone/termux-update.sh
set -e

DIR="$HOME/keke-house"
PORT=$(cat "$HOME/.keke-port" 2>/dev/null || echo 8090)

echo "== 同步代码（只拉 html/css/js，跳过音乐图片） =="
cd "$DIR"
node phone/sync.js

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
