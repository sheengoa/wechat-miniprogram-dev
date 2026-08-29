#!/usr/bin/env bash
# 套件自检：语法检查 + --help smoke，不启动 DevTools、不依赖微信环境
# 用法: bash scripts/run-checks.sh（CI 与本地共用）
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

fail=0

for f in scripts/*.js; do
  node --check "$f" || fail=1
done

for f in scripts/*.sh; do
  bash -n "$f" || fail=1
done

if command -v shellcheck >/dev/null 2>&1; then
  shellcheck -S warning scripts/*.sh || fail=1
else
  echo "shellcheck 未安装，跳过 shell 静态检查"
fi

node scripts/wechat-visual-qa.js --help >/dev/null || fail=1

# 单元测试（node:test，纯函数断言，不依赖微信环境）
node scripts/wechat-visual-qa.test.js >/dev/null || fail=1

if [ "$fail" = 0 ]; then
  echo "checks passed"
fi
exit "$fail"
