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
OPEN_BUDGET=35   # cli open 单次窗口秒数（前台 timeout，成功即提前返回）
BUDGET_TOTAL=420  # 整体预算（全阶段累计，超限进 L3，不再只约束启动循环）
OPEN_RETRY=2      # cli open 最大尝试次数
PROBE_RETRY=5     # 探针最大尝试次数

log(){ echo "$(date +%H:%M:%S) $*"; }

# 强杀：pkill SIGTERM → 等 3s → kill -9。用 timeout 包裹防止卡死
# pattern 经环境变量传入 bash -c（env 不在进程 cmdline 里），避免 pkill -f 匹配到自身命令行自杀、L2 兜底失效
kill_force(){
  local pat="$1"
  VQA_KILL_PATTERN="$pat" timeout 10 bash -c 'pkill -f "$VQA_KILL_PATTERN" 2>/dev/null; sleep 3; pgrep -f "$VQA_KILL_PATTERN" 2>/dev/null | xargs -r kill -9 2>/dev/null' 2>/dev/null
  sleep 1
}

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

# 清理所有残留 DevTools 实例（不信任 .ide-status，旧实例可能登录过期或端口冲突）
cleanup(){
  # 用精确 pattern 避免杀自身（脚本路径含 wechat-devtools-session）
  pkill -9 -f 'wechat[-]devtools[.]AppImage' 2>/dev/null
  pkill -9 -f 'wechat[-]devtools[.]cli' 2>/dev/null
  sleep 2
  rm -f ~/.config/wechat-devtools/Default/.ide ~/.config/wechat-devtools/Default/.ide-status
}

# CLI 发现：环境变量 > AppImage 同级目录 > 常驻 squashfs-root > /tmp 提取目录
find_cli(){
  if [ -n "${WECHAT_DEVTOOLS_CLI:-}" ]; then echo "$WECHAT_DEVTOOLS_CLI"; return 0; fi
  local c
  local appimg_dir
  appimg_dir=$(dirname "$APPIMG")
  c=$(find "$appimg_dir" -maxdepth 2 -name 'wechat-devtools-cli' -type f 2>/dev/null | head -1)
  [ -n "$c" ] && { echo "$c"; return 0; }
  c=$(find "$HOME/.cache/wechat-devtools/squashfs-root/bin" /tmp/appimage_extracted_*/bin \
      -maxdepth 1 -name 'wechat-devtools-cli' -type f 2>/dev/null | head -1)
  [ -n "$c" ] && { echo "$c"; return 0; }
  return 1
}

# 发现 automator 路径：环境变量 > ensure 脚本输出 > 默认 /tmp
find_automator(){
  if [ -n "${AUTOMATOR_PATH:-}" ]; then echo "$AUTOMATOR_PATH"; return 0; fi
  [ -d "$AUTOMATOR_DIR/node_modules/miniprogram-automator" ] && { echo "$AUTOMATOR_DIR/node_modules/miniprogram-automator"; return 0; }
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

# L2: 探针失败时尝试 reLaunch 首页触发导航
probe_with_relaunch(){
  local ap
  ap=$(find_automator)
  timeout 30 node -e "
const automator = require('$ap')
;(async () => {
  const mp = await automator.connect({ wsEndpoint: 'ws://127.0.0.1:' + process.env.AUTO_PORT })
  let p = await mp.currentPage()
  if (!p || !p.path.startsWith('pages/')) {
    try { await mp.reLaunch('/pages/index/index'); } catch(e) {}
    await new Promise(r => setTimeout(r, 3000))
    p = await mp.currentPage()
  }
  console.log('PAGE ' + (p ? p.path : 'null'))
  await mp.disconnect()
  process.exit(0)
})().catch(() => process.exit(2))
" 2>/dev/null
}

### 主流程（整体预算保护）
SECONDS_TOTAL=0
MAIN_DEADLINE=$BUDGET_TOTAL

# 检测 DevTools 是否已在运行，已运行则复用，否则清理后启动
# 复用前验证端口确实在监听：陈旧的 On 文件会让后续 cli 全部打到死端口（M2 坑）
st=$(cat ~/.config/wechat-devtools/Default/.ide-status 2>/dev/null)
IDE_PORT=$(cat ~/.config/wechat-devtools/Default/.ide 2>/dev/null)
if [ "$st" = "On" ] && [ -n "$IDE_PORT" ] && ss -tln 2>/dev/null | grep -q ":$IDE_PORT "; then
  log "DevTools 已在运行（端口=$IDE_PORT，端口监听已验证），复用"
else
  log "清理残留并启动 IDE"
  cleanup
  log "启动 IDE（--disable-gpu 绕开 Linux Skyline 后端故障）"
  nohup "$APPIMG" --appimage-extract-and-run --disable-gpu --disable-software-rasterizer >/tmp/wechat-devtools.log 2>&1 &
  while [ $SECONDS_TOTAL -lt $MAIN_DEADLINE ]; do
    sleep 4; SECONDS_TOTAL=$((SECONDS_TOTAL+4))
    st=$(cat ~/.config/wechat-devtools/Default/.ide-status 2>/dev/null)
    [ "$st" = "On" ] && break
  done
  if [ "$st" != "On" ]; then
    log "L2: IDE 未就绪，尝试加 --no-sandbox 重启"
    kill_force 'wechat[-]devtools[.]AppImage'
    nohup "$APPIMG" --appimage-extract-and-run --disable-gpu --no-sandbox >/tmp/wechat-devtools.log 2>&1 &
    # L2 窗口仍为 60s（15 轮×4s），但不再清零总预算计数
    for i in $(seq 1 15); do
      [ $SECONDS_TOTAL -lt $MAIN_DEADLINE ] || break
      sleep 4; SECONDS_TOTAL=$((SECONDS_TOTAL+4))
      st=$(cat ~/.config/wechat-devtools/Default/.ide-status 2>/dev/null)
      [ "$st" = "On" ] && break
    done
    [ "$st" = "On" ] || { log "L3: IDE 启动失败（两次尝试），检查日志 /tmp/wechat-devtools.log"; exit 1; }
  fi
  log "IDE On 端口=$(cat ~/.config/wechat-devtools/Default/.ide 2>/dev/null)"
  sleep 5
fi

CLI=$(find_cli) || { log "未找到 wechat-devtools-cli，先启动一次 DevTools 或设 WECHAT_DEVTOOLS_CLI"; exit 1; }
log "CLI: $CLI"

# L1: cli open 触发编译，失败重试一次。前台跑（成功即提前返回）：退出码 0 判成功，
# 不再只依赖 CLI 输出标记（版本变化会导致 grep 失效）；探针始终是最终裁决
log "cli open 触发编译（cli auto 不会编译，模拟器不渲染则自动化聋）"
OPEN_OK=0
for attempt in $(seq 1 $OPEN_RETRY); do
  [ $SECONDS_TOTAL -lt $MAIN_DEADLINE ] || { log "L3: 总预算 ${MAIN_DEADLINE}s 耗尽，跳过 open 重试，靠探针裁决"; break; }
  timeout "$OPEN_BUDGET" "$CLI" open --project "$PROJ" >/tmp/wdt-open.log 2>&1
  open_rc=$?
  SECONDS_TOTAL=$((SECONDS_TOTAL+OPEN_BUDGET+1))
  if [ "$open_rc" = 0 ] || grep -qE '✔ open|open$' /tmp/wdt-open.log 2>/dev/null; then
    log "open 完成（第 ${attempt} 次，rc=${open_rc}）"
    OPEN_OK=1; break
  fi
  if grep -q '需要重新登录' /tmp/wdt-open.log 2>/dev/null; then
    log "L3: DevTools 需要重新登录（code 10），请在 GUI 中登录后重试"
    exit 1
  fi
  log "open 未见成功标记（第 ${attempt}/${OPEN_RETRY} 次，rc=${open_rc}），重试"
  sleep 3; SECONDS_TOTAL=$((SECONDS_TOTAL+3))
done
[ "$OPEN_OK" = 0 ] && log "L2: cli open 多次未见成功标记，靠探针裁决"

# 重新读取 IDE 端口（cli open 可能启动了新实例导致端口变化）
IDE_PORT=$(cat ~/.config/wechat-devtools/Default/.ide 2>/dev/null)
log "当前 IDE 端口: $IDE_PORT"

# L1: cli auto 挂自动化，端口未绑定时杀残留重试
log "cli auto 挂自动化（stdin 保活，setsid 脱离调用方进程组）"
# 先杀残留 auto 进程，避免端口冲突
kill_force 'wechat-devtools-cli.*auto'
# 清除旧 auto log，避免误报上次的登录错误
rm -f /tmp/wdt-auto.log
BOUND=0
for attempt in 1 2; do
  [ $SECONDS_TOTAL -lt $MAIN_DEADLINE ] || { log "L3: 总预算 ${MAIN_DEADLINE}s 耗尽"; exit 1; }
  setsid bash -c "sleep infinity | exec '$CLI' auto --project '$PROJ' --auto-port '$AUTO_PORT' >/tmp/wdt-auto.log 2>&1" >/dev/null 2>&1 &
  for i in $(seq 1 20); do
    sleep 3; SECONDS_TOTAL=$((SECONDS_TOTAL+3))
    # ss 检测 + node 探针双重验证
    if ss -tln 2>/dev/null | grep -q ":$AUTO_PORT "; then
      if AUTO_PORT=$AUTO_PORT timeout 10 node -e "
const a=require('$(find_automator)');a.connect({wsEndpoint:'ws://127.0.0.1:'+process.env.AUTO_PORT}).then(m=>{m.disconnect();process.exit(0)}).catch(()=>process.exit(1))
" 2>/dev/null; then
        BOUND=1; break
      fi
    fi
  done
  [ "$BOUND" = 1 ] && break
  log "L2: 自动化端口未绑定（第 ${attempt}/2 次），杀残留重试"
  kill_force 'wechat-devtools-cli.*auto'
done
[ "$BOUND" = 1 ] || { log "L3: 自动化端口 $AUTO_PORT 未绑定（两次尝试），检查 /tmp/wdt-auto.log"; exit 1; }
log "自动化端口 $AUTO_PORT 已绑定且可连接"

# 探针等待模拟器就绪：先常规探针，失败后 reLaunch 首页触发导航
log "探针等待模拟器就绪（总预算内循环）"
PROBE_OK=0
for i in $(seq 1 $PROBE_RETRY); do
  [ $SECONDS_TOTAL -lt $MAIN_DEADLINE ] || break
  R=$(AUTO_PORT=$AUTO_PORT probe_once | tail -1)
  case "$R" in
    PAGE\ pages/*) log "就绪: $R"; PROBE_OK=1; break ;;
    *)
      if [ $i -eq 3 ]; then
        log "L2: 探针第 ${i} 次失败，尝试 reLaunch 首页触发导航"
        R=$(AUTO_PORT=$AUTO_PORT probe_with_relaunch | tail -1)
        case "$R" in
          PAGE\ pages/*) log "就绪(reLaunch): $R"; PROBE_OK=1; break ;;
        esac
      fi
      sleep 3; SECONDS_TOTAL=$((SECONDS_TOTAL+28))
      ;;
  esac
done
if [ "$PROBE_OK" = 1 ]; then
  log "SESSION READY"
  exit 0
fi
log "L3: 模拟器总预算 ${MAIN_DEADLINE}s 内未就绪——按守则排查（cli open 是否编译/项目是否黑屏/AppID 类型）"
exit 1
