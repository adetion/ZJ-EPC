#!/bin/bash
# 中建数智平台 · 本地启动脚本
cd "$(dirname "$0")"
PORT="${1:-8899}"
echo "================================================================"
echo "  中建数智平台 · 全程数字化运营平台"
echo "  访问地址： http://127.0.0.1:${PORT}/index.html"
echo "  演示账号： admin    演示密码： 123456"
echo "  按 Ctrl+C 停止服务"
echo "================================================================"
if command -v open >/dev/null 2>&1; then sleep 1 && open "http://127.0.0.1:${PORT}/index.html" >/dev/null 2>&1 & fi
python3 -m http.server "${PORT}"
