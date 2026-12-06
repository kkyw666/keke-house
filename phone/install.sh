#!/data/data/com.termux/files/usr/bin/sh
# 可可叔叔的小屋 · 一键安装（Termux）
# 一条命令：curl -L https://kkyw666.github.io/keke-house/phone/install.sh | sh
# 做四件事：拉站点 / 自动挑空闲端口 / 开机自启 / 立刻起服务
set -e

DIR="$HOME/keke-house"
BOOT="$HOME/.termux/boot"

echo "== 1/4 装依赖 =="
pkg install -y python curl tar >/dev/null 2>&1 || true

echo "== 2/4 挑端口 =="
PORT=$(python - <<'PY'
import socket
for p in range(8090, 8130):
    s = socket.socket()
    try:
        s.bind(("127.0.0.1", p))
        s.close()
        print(p)
        break
    except OSError:
        s.close()
PY
)
if [ -z "$PORT" ]; then
  echo "没有空闲端口了"; exit 1
fi
echo "$PORT" > "$HOME/.keke-port"
echo "用端口 $PORT"

echo "== 3/4 拉站点 =="
mkdir -p "$DIR"
cd "$DIR"
curl -L --fail --retry 3 -o site.tar.gz https://api.github.com/repos/kkyw666/keke-house/tarball/main
tar xzf site.tar.gz --strip-components=1
rm -f site.tar.gz

echo "== 4/4 开机自启 + 起服务 =="
mkdir -p "$BOOT"
cat > "$BOOT/keke-house.sh" <<EOF
#!/data/data/com.termux/files/usr/bin/sh
termux-wake-lock 2>/dev/null || true
cd $DIR
nohup python -m http.server $PORT --bind 127.0.0.1 > server.log 2>&1 &
EOF
chmod +x "$BOOT/keke-house.sh"

pkill -f "http.server $PORT" 2>/dev/null || true
termux-wake-lock 2>/dev/null || true
cd "$DIR"
nohup python -m http.server "$PORT" --bind 127.0.0.1 > server.log 2>&1 &
sleep 1

echo ""
echo "装好了： http://127.0.0.1:$PORT"
echo "更新内容： sh $DIR/phone/termux-update.sh"
echo "开机自启： 已写入 $BOOT/keke-house.sh（需要装 Termux:Boot 才会执行）"
