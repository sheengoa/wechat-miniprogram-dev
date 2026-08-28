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
./scripts/ensure-wechat-automator.sh
node ./scripts/wechat-visual-qa.js \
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

---

# 自动化会话守则（Linux/AppImage 实战沉淀，2026-08 A 验证）

以下为真实项目验证中踩坑后的稳定链路。每一环节都有时间预算，超时进下一级，**禁止无限等待**。

## 稳定链路（全自动验证的前提）

> **一键脚本：`scripts/wechat-devtools-session.sh <项目路径>`** 实现下述 1-5 步（含多级超时与环境变量覆盖），就绪后输出 `SESSION READY` 再跑项目自己的验证驱动。

1. **清理**：杀干净所有 DevTools 进程 + `rm -f ~/.config/wechat-devtools/Default/.ide ~/.config/wechat-devtools/Default/.ide-status`（强杀残留的陈旧端口文件会让新实例去"连接已存在实例"，等一个死端口直到超时）
2. **单实例启动**：`nohup <AppImage> --appimage-extract-and-run --disable-gpu --disable-software-rasterizer &`（Linux 下 Skyline 模拟器后端常起不来 → 黑屏，关 GPU 绕开）
3. **触发编译**：`cli open --project <path>`——**注意 `cli auto` 不会触发编译**，模拟器不渲染时自动化的表现是"WS 连接成功但一切命令挂起"
4. **挂自动化（保活）**：`sleep infinity | nohup cli auto --project <path> --auto-port 29431 &`——`cli auto` 退出后自动化会话随即失效；stdin 供活可延长，但会话仍可能数分钟后变聋，**每轮验证前先探针**
5. **就绪探针**：connect → `currentPage()` 应答 `pages/...` 才算就绪；"连接成功但命令超时" = 模拟器未渲染，回到第 3 步
6. **跑驱动**：驱动开头必须清 storage + 重新播种演示数据（测试隔离，防历史状态污染断言）

## 已踩坑速查表

| 症状 | 根因 | 处置 |
|---|---|---|
| checkVersion 崩溃（cmpVersion split undefined） | project.config.json `libVersion: "latest"` | 写具体版本号（如 3.12.1） |
| 新实例启动后 IDE 永远不就绪（wait IDE port timeout） | 强杀后残留 `.ide` / `.ide-status` | 启动前 rm 这两个文件 |
| IDE server 与自动化端口分散在不同实例 | 多实例并存 | 启动前确认单实例，全杀再起 |
| 反复"编译 game.json 未找到" + 模拟器黑屏 | AppID 是**小游戏**类型（IDE 无视 compileType） | mp.weixin.qq.com 确认账号类型；小游戏 AppID 不能当小程序用，需重注册 |
| 模拟器启动失败 skyline-client-server connect 111 | Linux AppImage 的 Skyline 后端起不来 | 启动加 `--disable-gpu --disable-software-rasterizer`；app.json 加 `"renderer": "webview"` |
| 改代码不进模拟器 | 新项目默认无热重载 | setting 加 `compileHotReLoad: true`；改完用 `cli open` 重开会话 |
| connect 成功但所有命令超时 | 模拟器未编译/未渲染（不是连接问题） | `cli open` 触发编译，探针通过后再跑驱动 |
| 自动化会话几分钟后变聋 | 会话生命周期不稳定 | 每轮验证前探针；聋了重走 3-5 步 |
| pkill 误杀自己的 shell | `-f` 模式匹配到调用者自身命令行 | 杀进程逻辑放进脚本文件执行；或模式用 `[-]` 方括号写法 |
| AppImage 无法启动（FUSE 错误） | Linux 缺少 FUSE 库或 AppImage 权限不足 | `chmod +x` AppImage；安装 `libfuse2`；或用 `--appimage-extract-and-run` |
| 端口 29431 被占用 | 其他程序或僵尸进程占了端口 | `ss -tlnp \| grep 29431` 找 pid → kill → 重试；或换端口 `AUTO_PORT=29432` |
| Node.js 版本不兼容 | automator 需要 Node >= 14 | `node -v` 检查；升级 Node.js |
| npm install 失败（automator 安装） | 网络问题或 npm 缓存损坏 | `npm cache clean --force` → 重试；或手动 `cd /tmp/wechat-devtools-automator && npm install miniprogram-automator` |
| 截图全白/全黑 | 模拟器未渲染完成就截图 | 增加 `--wait` 时间；确认探针已返回页面路径再截图 |
| CLI 报 "IDE may already started" | 陈旧 .ide 文件指向已死进程 | 启动前 `rm -f ~/.config/wechat-devtools/Default/.ide .ide-status` |

## 关闭与超时兜底（硬性要求）

实际观测：DevTools 的关闭/退出可能卡住数分钟。**每个环节必须设时间预算，超时进下一级策略**，并在汇报中声明走了哪级兜底：

| 环节 | L1 优雅 | L2 降级 | L3 强制 | 时间预算 |
|---|---|---|---|---|
| 自动化关闭 | `mp.close()` | `mp.disconnect()`（只断连不关 IDE） | 不管它，下次重开 | 5s |
| 会话探测 | connect + currentPage | 跳过本轮驱动并声明 | 重走启动链路 | 单次 20-25s，总预算 90s |
| IDE 进程退出 | 精确模式 pkill | `kill -9` 按 pid | rm 端口文件后重启 | 5s + 3s |
| 驱动整体 | 正常跑完 | 输出已完成项 + 失败清单 | 非零退出码 | 单次 ≤ 5min |

- 所有探针/等待循环必须带**总预算 deadline**，禁止无限 until；
- `nohup` + 管道保活的进程要脱离调用方进程组（setsid/disown），避免拖住执行器；
- L2/L3 兜底触发时，验证报告必须如实声明。

## 驱动脚本要点

- `mp.reLaunch / navigateTo / switchTab` **返回值就是 Page 对象**，不要再套一层 `mp.currentPage()`
- WXSS 兼容性：`inset` 简写在模拟器内核可能不支持（表现为遮罩不可见、热区扩展失效）→ 显式写 `top/right/bottom/left`
- `mp.screenshot({ path })` 截的是模拟器视口（不含 IDE 外壳）
- 断言前清 storage 播种；断言金额/状态时不得假设上轮残留
