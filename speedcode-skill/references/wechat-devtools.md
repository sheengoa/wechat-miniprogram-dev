# WeChat Adapter

This adapter uses WeChat DevTools CLI, service port, and `miniprogram-automator`.

## Preconditions

- WeChat DevTools can open the project.
- `设置 -> 安全设置 -> 服务端口` is enabled.
- Node.js and npm are available.

## CLI Discovery

For Linux AppImage builds, start DevTools if needed and locate the CLI:

```bash
nohup /home/ao/.local/bin/wechat-devtools.AppImage --appimage-extract-and-run >/tmp/wechat-devtools.log 2>&1 &
find /tmp/appimage_extracted_* -maxdepth 2 -path '*/bin/wechat-devtools-cli' -type f 2>/dev/null | head -1
```

Check service port files:

```bash
cat ~/.config/wechat-devtools/Default/.ide 2>/dev/null
cat ~/.config/wechat-devtools/Default/.ide-status 2>/dev/null
```

If automation cannot connect, enable the service port or close stale DevTools instances.

## Commands

```bash
./speedcode-skill/scripts/ensure-wechat-automator.sh
node ./speedcode-skill/scripts/wechat-visual-qa.js \
  --project /path/to/wechat-project \
  --route /pages/index/index \
  --out-dir /tmp/wechat-vqa
```

Use `--config` for app-specific selectors and flows. Use `--eval-file` only when a page needs seeded local state.

## Failure Modes

- CLI missing: start DevTools, then retry discovery.
- Service port closed: enable it in DevTools security settings.
- Route fails: confirm the route starts with `/pages/...` and exists in `app.json`.
- Empty state: increase `--wait`, seed state, or run the prerequisite flow first.
- Inspector stalls after a screenshot: check `selectorInspectionError` or
  `pageDataError` in `summary.json`. Use `--no-selector-inspection --no-page-data`
  for screenshot-only runs, or adjust `--inspection-timeout`.
- Screenshot looks wrong: fix the UI and rerun the same command; do not reason from code alone.

---

# Linux 自动化故障手册（2026-08-28 实战沉淀，每个模块都有时间预算与多级兜底）

> 铁律：**任何一步都不允许无限等待**。每个模块定义时间预算；超时即判定失败并进入下一级兜底；兜底耗尽必须显式报告，绝不能静默卡住（一次关闭卡住七八分钟在正常流程中绝对不允许）。

## 模块化流程与多级兜底

### M1 进程清理（预算 ≤15s）
- L1：`pkill -f` 模式匹配 + sleep 5；L2：对残留 pid 逐个 `kill -9` + sleep 2；L3：记录残留 pid 报告。
- 坑：pkill 模式不要出现在自己命令行里（会自杀）——把清理逻辑写进脚本文件执行，或用 `[-]` 方括号模式。

### M2 IDE 启动（预算 ≤160s，4s×40 轮询）
- 启动前**必须** `rm -f ~/.config/wechat-devtools/Default/.ide .ide-status`：陈旧端口文件会让新实例去连死端口，永久 wedge（表现为 cli 报 "IDE may already started... wait IDE port timeout"）。
- 确认只跑**一个实例**：多实例会互相抢 IDE server 端口和自动化端口。
- Linux AppImage 黑屏/模拟器起不来 → 加 `--disable-gpu --disable-software-rasterizer` 软件渲染。

### M3 触发编译（预算 ≤40s）——**关键缺失环节**
- `cli auto` 打开项目**不会触发编译**：模拟器不渲染，自动化 WS 能连但所有命令挂起（"听而不应"）。
- 正确顺序：**`cli open --project X`（打开即编译）→ `cli auto --project X --auto-port 29431`（挂自动化）→ connect**。
- 判定编译完成的唯一可靠方式：探针循环 connect → `currentPage()` 返回页面路径（每轮 timeout 25s，最多 30 轮）。

### M4 自动化会话（预算 ≤75s 绑定）
- `cli auto` 进程退出会**拆掉自动化会话**——必须保活：`sleep infinity | cli auto ...`（stdin EOF 会让它自退）。
- "Port 29431 is in use" → 有旧会话占口：按 `ss -tlnp` 找 pid kill 后重绑。
- launch 失败/协议可疑时，兜底改用 `automator.connect({wsEndpoint})` 直连。

### M5 已知一次性配置坑（新项目必查）
- `project.config.json` 的 `libVersion` **禁止写 "latest"**：automator checkVersion 拿到 undefined 直接崩。写具体版本（如 3.12.1）。
- `setting.compileHotReLoad: true` 必开：否则改代码不进模拟器（默认 false），驱动会验证到旧构建。
- AppID 类型必须为**小程序**：若误注册成**小游戏**，IDE 强制游戏模式（编译 game.json、模拟器走 skyline、黑屏、`renderer:webview` 也无效）——只能重新注册小程序类型账号。

### M6 驱动/断言（单步各 ≤5s）
- `mp.reLaunch/navigateTo/redirectTo` 返回的就是 Page；不要对 Page 调 `mp.currentPage()`。
- **断言前必须做存储隔离**：`mp.evaluate(() => wx.clearStorageSync())` + 重新播种，否则跨运行状态累积导致假失败。
- `mp.screenshot` 截的是页面视口，**不含原生导航栏**区域，检查导航相关视觉需人工补看。
- WXSS 不要用 `inset` 简写（旧内核可能不支持，遮罩/热区扩展会静默失效）——显式写 top/left/right/bottom。

### M7 关闭与退出（预算 close/disconnect 各 ≤5s；进程退出 ≤15s）——**最不稳定环节**
- L1：`miniProgram.close()` 带 5s 超时；失败 → L2：`disconnect()` 带 5s 超时；失败 → L3：按 pid 杀自动化进程，再按模式杀 IDE（TERM → 5s → KILL）。
- 每次杀完**必须验证端口释放**（`ss -tln | grep <port>`），不释放就升级处理，绝不默认"已关闭"。
- 会话结束后必须清理后台 keep-alive 进程（`sleep infinity | cli auto` 的管道链），防孤儿会话。

## 推荐的一键验证脚本骨架

重启会话（触发编译）→ 等 IDE On → `cli open` → `cli auto` 保活 → 探针等 `currentPage` → 跑驱动 → 分级关闭。完整可运行示例见 drink-ordering-fresh 项目验证脚本（/tmp/auto-verify.sh + /tmp/vqa-drive.js 模式：清理→启动→open→auto→探针→隔离→驱动→分级关闭）。
