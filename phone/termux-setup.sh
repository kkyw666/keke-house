#!/data/data/com.termux/files/usr/bin/sh
# 可可叔叔的小屋 · Termux 一次性安装
# 用法：把本文件放到手机里，Termux 里执行 sh termux-setup.sh
set -e

echo "== 1/4 装依赖 =="
pkg update -y >/dev/null 2>&1 || true
pkg install -y python curl tar termux-api >/dev/null 2>&1 || pkg install -y python curl tar

DIR="$HOME/keke-house"
echo "== 2/4 下载站点到 $DIR =="
mkdir -p "$DIR"
cd "$DIR"
# github.com 的 git 在部分网络下不通，这里走 api.github.com 的 tarball
curl -L --fail --retry 3 -o site.tar.gz https://api.github.com/repos/kkyw666/keke-house/tarball/main
tar xzf site.tar.gz --strip-components=1
rm -f site.tar.gz

echo "== 3/4 起服务 =="
termux-wake-lock 2>/dev/null || true
pkill -f "http.server 8080" 2>/dev/null || true
nohup python -m http.server 8080 --bind 127.0.0.1 > "$DIR/server.log" 2>&1 &
sleep 1

echo "== 4/4 完成 =="
echo "手机浏览器打开： http://127.0.0.1:8080"
echo "更新内容：sh $DIR/phone/termux-update.sh"
echo "停止服务：pkill -f 'http.server 8080'"
