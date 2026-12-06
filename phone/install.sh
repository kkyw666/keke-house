#!/data/data/com.termux/files/usr/bin/sh
# 可可叔叔的小屋 · 一键安装（Termux）
# curl -L https://kkyw666.github.io/keke-house/phone/install.sh | sh
set -e

DIR="$HOME/keke-house"
BOOT="$HOME/.termux/boot"
PORT=$(cat "$HOME/.keke-port" 2>/dev/null || echo 8090)

echo "== 1/4 找运行时（能不用 apt 就不用） =="
if command -v python >/dev/null 2>&1; then
  RUN="python -m http.server $PORT --bind 127.0.0.1"
  echo "用 python"
elif command -v python3 >/dev/null 2>&1; then
  RUN="python3 -m http.server $PORT --bind 127.0.0.1"
  echo "用 python3"
elif command -v node >/dev/null 2>&1; then
  RUN="node $DIR/phone/serve.js $DIR $PORT"
  echo "用 node"
else
  echo "没有 python 也没有 node，装 python…"
  pkg install -y python
  RUN="python -m http.server $PORT --bind 127.0.0.1"
fi

echo "== 2/4 挑端口 =="
echo "$PORT" > "$HOME/.keke-port"
echo "端口 $PORT"

echo "== 3/4 拉站点 =="
mkdir -p "$DIR"
cd "$DIR"
if command -v curl >/dev/null 2>&1; then
  curl -L --fail --retry 3 -o site.tar.gz https://api.github.com/repos/kkyw666/keke-house/tarball/main
else
  wget -O site.tar.gz https://api.github.com/repos/kkyw666/keke-house/tarball/main
fi
tar xzf site.tar.gz --strip-components=1
rm -f site.tar.gz

echo "== 4/4 开机自启 + 起服务 =="
mkdir -p "$BOOT"
cat > "$BOOT/keke-house.sh" <<EOF
#!/data/data/com.termux/files/usr/bin/sh
termux-wake-lock 2>/dev/null || true
cd $DIR
nohup $RUN > server.log 2>&1 &
EOF
chmod +x "$BOOT/keke-house.sh"

pkill -f "http.server $PORT" 2>/dev/null || true
pkill -f "serve.js $DIR" 2>/dev/null || true
termux-wake-lock 2>/dev/null || true
cd "$DIR"
nohup $RUN > server.log 2>&1 &
sleep 1

echo ""
echo "装好了： http://127.0.0.1:$PORT"
echo "更新内容： sh $DIR/phone/termux-update.sh"
echo "开机自启： $BOOT/keke-house.sh"
