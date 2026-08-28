#!/bin/bash
# 微信开发者工具自动化会话引导（Linux/AppImage 实战版）
# 用法: wechat-devtools-session.sh <小程序项目绝对路径>
# 职责: 清理→单实例启动(关GPU)→cli open触发编译→cli auto保活→探针就绪
# 规则: 每环节设时间预算，超时进下一级(详见 references/wechat-devtools.md 兜底表)，禁止无限等待
# 环境变量可覆盖: WECHAT_DEVTOOLS_APPIMAGE / WECHAT_DEVTOOLS_CLI / AUTO_PORT
set -u
PROJ="${1:-}"
[ -z "$PROJ" ] && { echo "用法: $0 <项目绝对路径>"; exit 1; }
[ -d "$PROJ" ] || { echo "项目目录不存在: $PROJ"; exit 1; }

AUTO_PORT="${AUTO_PORT:-29431}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
AUTOMATOR_DIR="${WECHAT_AUTOMATOR_DIR:-/tmp/wechat-devtools-automator}"
BUDGET_STAGE=80   # 单阶段秒数预算
BUDGET_TOTAL=420  # 整体预算

log(){ echo "$(date +%H:%M:%S) $*"; }

# AppImage 发现：环境变量 > 常见路径 > PATH 中的 wechat-devtools
find_appimage(){
  if [ -n "${WECHAT_DEVTOOLS_APPIMAGE:-}" ]; then echo "$WECHAT_DEVTOOLS_APPIMAGE"; return 0; fi
  local candidates=(
    "$HOME/.local/bin/wechat-devtools.AppImage"
    "$HOME/.local/share/wechat-devtools/wechat-devtools.AppImage"
    "/opt/wechat-devtools/wechat-devtools.AppImage"
    "/usr/local/bin/wechat-devtools.AppImage"
  )
  for c in "${candidates[@]}"; do
    [ -f "$c" ] && { echo "$c"; return 0; }
  done
  local found
  found=$(command -v wechat-devtools 2>/dev/null) && { echo "$found"; return 0; }
  return 1
}

APPIMG=$(find_appimage) || { log "未找到微信开发者工具 AppImage，设 WECHAT_DEVTOOLS_APPIMAGE 环境变量指向它"; exit 1; }

# 自动清理或复用：检测 DevTools 是否已在运行，是则复用，否则清理后启动
cleanup(){
  st=$(cat ~/.config/wechat-devtools/Default/.ide-status 2>/dev/null)
  if [ "$st" = "On" ]; then
    log "DevTools 已在运行，复用已有会话（需要重新编译时由 cli open 触发）"
    return 0
  fi
  # 未运行：清理残留进程和陈旧端口文件
  pkill -f 'wechat[-]devtools' 2>/dev/null
  sleep 4
  pgrep -f 'wechat[-]devtools' 2>/dev/null | xargs -r kill -9 2>/dev/null
  sleep 2
  rm -f ~/.config/wechat-devtools/Default/.ide ~/.config/wechat-devtools/Default/.ide-status
}

# CLI 发现：环境变量 > AppImage 同级目录 > 常驻 squashfs-root > /tmp 提取目录
find_cli(){
  if [ -n "${WECHAT_DEVTOOLS_CLI:-}" ]; then echo "$WECHAT_DEVTOOLS_CLI"; return 0; fi
  local c
  # AppImage 解压后 cli 通常在同级 bin/
  local appimg_dir
  appimg_dir=$(dirname "$APPIMG")
  c=$(find "$appimg_dir" -maxdepth 2 -name 'wechat-devtools-cli' -type f 2>/dev/null | head -1)
  [ -n "$c" ] && { echo "$c"; return 0; }
  # 常驻 squashfs-root
  c=$(find "$HOME/.cache/wechat-devtools/squashfs-root/bin" /tmp/appimage_extracted_*/bin \
      -maxdepth 1 -name 'wechat-devtools-cli' -type f 2>/dev/null | head -1)
  [ -n "$c" ] && { echo "$c"; return 0; }
  return 1
}

# 发现 automator 路径：环境变量 > ensure 脚本输出 > 默认 /tmp
find_automator(){
  if [ -n "${AUTOMATOR_PATH:-}" ]; then echo "$AUTOMATOR_PATH"; return 0; fi
  [ -d "$AUTOMATOR_DIR/node_modules/miniprogram-automator" ] && { echo "$AUTOMATOR_DIR/node_modules/miniprogram-automator"; return 0; }
  # 用 ensure 脚本安装并获取路径
  local out
  out=$(bash "$SCRIPT_DIR/ensure-wechat-automator.sh" 2>/dev/null) && {
    echo "$out" | python3 -c "import sys,json; print(json.load(sys.stdin)['automatorDir'])" 2>/dev/null && return 0
  }
  echo "$AUTOMATOR_DIR/node_modules/miniprogram-automator"
}

# 就绪探针：connect + currentPage 应答 pages/ 才算就绪（单次 25s，外层循环控总预算）
probe_once(){
  local ap
  ap=$(find_automator)
  timeout 25 node -e "
const automator = require('$ap')
;(async () => {
  const mp = await automator.connect({ wsEndpoint: 'ws://127.0.0.1:' + process.env.AUTO_PORT })
  const p = await mp.currentPage()
  console.log('PAGE ' + (p ? p.path : 'null'))
  await mp.disconnect()
  process.exit(0)
})().catch(() => process.exit(2))
" 2>/dev/null
}

### 主流程（整体预算保护）
SECONDS_TOTAL=0
MAIN_DEADLINE=$BUDGET_TOTAL
IDE_RUNNING=0

log "检测 DevTools 状态"
st=$(cat ~/.config/wechat-devtools/Default/.ide-status 2>/dev/null)
if [ "$st" = "On" ]; then
  IDE_RUNNING=1
  log "DevTools 已在运行（端口=$(cat ~/.config/wechat-devtools/Default/.ide 2>/dev/null)），复用"
else
  log "L1 清理旧实例与陈旧端口文件"
  cleanup
  log "启动 IDE（--disable-gpu 绕开 Linux Skyline 后端故障）"
  nohup "$APPIMG" --appimage-extract-and-run --disable-gpu --disable-software-rasterizer >/tmp/wechat-devtools.log 2>&1 &
  while [ $SECONDS_TOTAL -lt $MAIN_DEADLINE ]; do
    sleep 4; SECONDS_TOTAL=$((SECONDS_TOTAL+4))
    st=$(cat ~/.config/wechat-devtools/Default/.ide-status 2>/dev/null)
    [ "$st" = "On" ] && break
  done
  [ "$st" = "On" ] || { log "L3: IDE 未就绪，清理后可重试"; exit 1; }
  log "IDE On 端口=$(cat ~/.config/wechat-devtools/Default/.ide 2>/dev/null)"
  sleep 5
fi

CLI=$(find_cli) || { log "未找到 wechat-devtools-cli，先启动一次 DevTools 或设 WECHAT_DEVTOOLS_CLI"; exit 1; }
log "CLI: $CLI"

log "cli open 触发编译（cli auto 不会编译，模拟器不渲染则自动化聋）"
timeout "$BUDGET_STAGE" bash -c "sleep infinity | '$CLI' open --project '$PROJ' >/tmp/wdt-open.log 2>&1 & sleep 35; kill %1 2>/dev/null" 2>/dev/null
grep -qE '✔ open|open$' /tmp/wdt-open.log 2>/dev/null && log "open 完成" || log "open 输出未见成功标记（继续，靠探针裁决）"

log "cli auto 挂自动化（stdin 保活，setsid 脱离调用方进程组）"
setsid bash -c "sleep infinity | exec '$CLI' auto --project '$PROJ' --auto-port '$AUTO_PORT' >/tmp/wdt-auto.log 2>&1" >/dev/null 2>&1 &
BOUND=0
for i in $(seq 1 15); do
  sleep 3; SECONDS_TOTAL=$((SECONDS_TOTAL+3))
  ss -tln 2>/dev/null | grep -q ":$AUTO_PORT " && BOUND=1 && break
done
[ "$BOUND" = 1 ] || { log "L3: 自动化端口 $AUTO_PORT 未绑定"; exit 1; }
log "自动化端口 $AUTO_PORT 已绑定"

log "探针等待模拟器就绪（总预算内循环，单次 25s）"
while [ $SECONDS_TOTAL -lt $MAIN_DEADLINE ]; do
  R=$(AUTO_PORT=$AUTO_PORT probe_once | tail -1)
  case "$R" in
    PAGE\ pages/*) log "就绪: $R"; log "SESSION READY"; exit 0 ;;
    *) sleep 3; SECONDS_TOTAL=$((SECONDS_TOTAL+28)) ;;
  esac
done
log "L3: 模拟器总预算 ${MAIN_DEADLINE}s 内未就绪——按守则排查（cli open 是否编译/项目是否黑屏/AppID 类型）"
exit 1
