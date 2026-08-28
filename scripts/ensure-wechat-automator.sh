#!/usr/bin/env bash
set -euo pipefail

AUTOMATOR_DIR="${WECHAT_AUTOMATOR_DIR:-/tmp/wechat-devtools-automator}"
VERSION="${MINIPROGRAM_AUTOMATOR_VERSION:-0.12.1}"

mkdir -p "$AUTOMATOR_DIR"
cd "$AUTOMATOR_DIR"

if [ ! -f package.json ]; then
  npm init -y >/dev/null
fi

if [ ! -d node_modules/miniprogram-automator ]; then
  # npm 输出走 stderr：stdout 只保留最后的 JSON，供 session.sh 的 find_automator 解析
  npm install "miniprogram-automator@$VERSION" --ignore-scripts --no-audit --no-fund 1>&2
fi

node -e "require('miniprogram-automator'); console.log(JSON.stringify({ok:true, automatorDir: process.cwd()}))"
