# 微信开发者工具自动化（Linux/AppImage 实战沉淀）

> 平台边界：本文与 `scripts/` 的自动化链路基于 Linux AppImage 版微信开发者工具沉淀。macOS/Windows 的 CLI 路径与配置目录不同，未经验证。AppImage/CLI/automator 路径与自动化端口均可用环境变量覆盖：`WECHAT_DEVTOOLS_APPIMAGE`、`WECHAT_DEVTOOLS_CLI`、`WECHAT_AUTOMATOR_DIR`、`AUTO_PORT`。

铁律：**任何一步都不允许无限等待**。每个环节定义时间预算；超时即判定失败并进入下一级兜底；兜底耗尽必须显式报告，绝不能静默卡住（一次关闭卡住七八分钟在正常流程中绝对不允许）。

## 前提条件

- 微信开发者工具可打开项目；`设置 → 安全设置 → 服务端口` 已开启（这是用户点击项，agent 不代点）。
- Node.js ≥ 14 与 npm 可用。
- automator 就绪：`bash scripts/ensure-wechat-automator.sh`（安装到 `/tmp/wechat-devtools-automator`，无需全局安装）。

## 端口与 CLI 发现

- IDE 状态与端口：`cat ~/.config/wechat-devtools/Default/.ide-status`（`On` = 运行中）与 `.ide`（端口号）。
- 启动 IDE 前**必须** `rm -f ~/.config/wechat-devtools/Default/.ide .ide-status`：强杀后残留的陈旧端口文件会让新实例去"连接已存在实例"，等一个死端口直到超时（表现为 CLI 报 "IDE may already started... wait IDE port timeout"）。session 脚本与 `wechat-visual-qa.js` 的自动启动分支都已内置此步骤。
- CLI 发现优先级：`WECHAT_DEVTOOLS_CLI` > AppImage 同级目录 > `~/.cache/wechat-devtools/squashfs-root/bin` > `/tmp/appimage_extracted_*/bin`。
- 端口已开仍连不上 → 关闭残留 DevTools 实例后重试。
- 确认只跑**一个实例**：多实例会互相抢 IDE server 端口和自动化端口。
- `wechat-visual-qa.js` 复用已有自动化会话前，会核对 `/tmp/wdt-session-last-project`（session.sh 打开工程成功后记录）与 `--project` 是否一致：自动化端口本身不区分工程，连错工程时探针照样就绪，交互断言却打在另一个编译上。

## 稳定链路（一键脚本已实现）

**一键脚本：`bash scripts/wechat-devtools-session.sh <项目路径>`** 实现下述 1-5 步（含多级超时与环境变量覆盖），输出 `SESSION READY` 后再跑 `scripts/wechat-visual-qa.js`。整体预算 420s（`MAIN_DEADLINE`）。

1. **清理**（≤15s）：杀干净所有 DevTools 进程 + `rm -f .ide .ide-status`。pkill 模式用 `[x]` 方括号写法或经环境变量传入，避免匹配到自身命令行自杀（M1 坑）。AppImage `--appimage-extract-and-run` 的子进程名会被改为 `exe`，pkill 匹配不到会留孤儿占端口（自动化连上旧编译、探针照样就绪），所以按 IDE 端口与自动化端口补杀持有者并验证释放；复用运行中的 IDE 前先核对上次打开的工程路径，不一致必须清理重启（`cli open` 不保证切换工程重编译）。
2. **单实例启动**（≤160s，4s×40 轮询；L2 加 `--no-sandbox` 重启再试 60s）：`nohup <AppImage> --appimage-extract-and-run --disable-gpu --disable-software-rasterizer &`——Linux 下 Skyline 模拟器后端常起不来 → 黑屏，关 GPU 绕开。
3. **触发编译**（≤80s×2 次重试）：`cli open --project <path>`——**`cli auto` 不会触发编译**，模拟器不渲染时自动化的表现是"WS 连接成功但一切命令挂起"（听而不应）。CLI 报"需要重新登录"（code 10）→ 立即失败退出，提示用户在 GUI 登录，不浪费重试预算。open 后重读 `.ide`（cli open 可能拉起新实例导致端口变化）。
4. **挂自动化（保活）**（≤60s×2 次）：`setsid bash -c "sleep infinity | cli auto --project <path> --auto-port <port>"`——`cli auto` 进程退出会拆掉自动化会话，stdin 供活保会话；`ss -tln` + node connect 双重验证端口绑定。"Port in use" → 杀残留 auto 进程后重绑。
5. **就绪探针**（单次 25s×5 轮；L2 第 3 轮起尝试 reLaunch 首页触发导航）：connect → `currentPage()` 应答 `pages/...` 才算就绪；"连接成功但命令超时" = 模拟器未渲染，回到第 3 步。
6. **跑驱动**：每轮验证前先探针（会话数分钟后可能变聋）；断言前 `mp.evaluate(() => wx.clearStorageSync())` 清 storage + 重新播种演示数据，防历史状态污染断言。

## 驱动要点（wechat-visual-qa.js）

- `mp.reLaunch/navigateTo/redirectTo/switchTab` **返回值就是 Page 对象**，不要再套一层 `mp.currentPage()`。
- `mp.screenshot({ path })` 截的是模拟器视口（不含 IDE 外壳，也不含原生导航栏），检查导航相关视觉需人工补看。
- Selector/page-data 检查默认 3000ms 超时；脚本先探测旧版 Page Inspector，不可用时自动降级 `wx.createSelectorQuery`（此时拿不到文本，只有 box），并在 summary.json 标注 `selectorInspectionMode`。
- WXSS 兼容性：`inset` 简写在模拟器内核可能不支持（表现为遮罩不可见、热区扩展失效）→ 显式写 `top/right/bottom/left`。
- 直跑 `wechat-visual-qa.js`（不经 session.sh）时：连接/启动后先就绪探针，未就绪自动补 `cli open` 触发编译再探针（3 轮），仍失败则报错并指向 session.sh；检测到登录过期（code 10）直接报错不重试。
- 断言金额/状态时不得假设上轮残留；清 storage 播种后再断言。

## 一次性配置坑（新项目必查）

| 症状 | 根因 | 处置 |
|---|---|---|
| checkVersion 崩溃（cmpVersion split undefined） | `project.config.json` `libVersion: "latest"` | 写具体版本号（如 3.12.1）；④ 阶段有自动检查命令 |
| 反复"编译 game.json 未找到" + 模拟器黑屏 | AppID 是**小游戏**类型（IDE 无视 compileType） | mp.weixin.qq.com 确认账号类型；小游戏 AppID 不能当小程序用，需重注册 |
| 模拟器启动失败 skyline-client-server connect 111 | Linux AppImage 的 Skyline 后端起不来 | 启动加 `--disable-gpu --disable-software-rasterizer`；app.json 加 `"renderer": "webview"` |
| 改代码不进模拟器 | 新项目默认无热重载 | `setting.compileHotReLoad: true`；改完用 `cli open` 重开会话 |

## 运行期故障速查表

| 症状 | 根因 | 处置 |
|---|---|---|
| CLI 找不到 | DevTools 未启动过 | 先启动一次 DevTools，或设 `WECHAT_DEVTOOLS_CLI` |
| CLI 报 "IDE may already started" / IDE 永远不就绪 | 陈旧 `.ide` 文件指向已死进程 | 启动前 `rm -f .ide .ide-status` |
| 服务端口未开 | 安全设置未开启 | 指引用户在 `设置→安全设置→服务端口` 开启 |
| connect 成功但所有命令超时 | 模拟器未编译/未渲染（不是连接问题） | `cli open` 触发编译，探针通过后再跑驱动 |
| 自动化会话几分钟后变聋 | 会话生命周期不稳定 | 每轮验证前探针；聋了重走稳定链路 3-5 步 |
| 自动化端口被占用 | 其他程序或僵尸进程占口 | `ss -tlnp \| grep <port>` 找 pid → kill → 重绑；或 `AUTO_PORT=29432` 换端口 |
| CLI 报需要重新登录（code 10） | DevTools 登录过期 | 用户在 GUI 中重新登录后重试；脚本快速失败，不重试 |
| 路由失败 | 路由不以 `/pages/...` 开头或不在 `app.json` | 核对路由与页面注册 |
| 截图全白/全黑 | 模拟器未渲染完成就截图 | 增加 `--wait`；确认探针已返回页面路径再截图 |
| Inspector 卡住（summary.json 里 selectorInspectionError/pageDataError） | 旧版 Page Inspector 的无响应 RPC | `--no-selector-inspection --no-page-data` 截图专跑，或调 `--inspection-timeout` |
| currentPage/截图/evaluate 正常，但 page.$、page.$$ 一律超时（全量重启 IDE 也无效） | 元素查询 RPC 通道故障（环境级，非项目问题；已观测跨多个全新实例复现） | 交互与选择器验证走「元素通道故障的补偿验证」；截图、导航、evaluate、`wx.createSelectorQuery` 仍可用，不要反复重启浪费时间 |
| 脚本以一句不透明的 "Uncaught [object Object]" 崩栈退出 | 模拟器侧未捕获异常经自动化通道弹回，automator 转成无上下文的 Error | 脚本已订阅 exception/console.error 事件把真实异常打到日志并附处置提示；先修页面异常再重跑 |
| AppImage 无法启动（FUSE 错误） | 缺 FUSE 库或权限不足 | `chmod +x` AppImage；安装 `libfuse2`；或 `--appimage-extract-and-run` |
| automator 安装失败 | Node < 14 / 网络或 npm 缓存问题 | `node -v` 检查升级；`npm cache clean --force` 后重试 |
| 模拟器报 "app.json 未找到 xxx.wxml"，探针永不就绪 | 编译产物不完整或过期（uni-app watch 中断留下半成品、产物落后于 src） | 编译错误只显示在 IDE 内、CLI 输出不带它，重试启动链路无效；session.sh 与 wechat-visual-qa.js 探针失败时先做产物自检并快速失败列出缺失文件，重新构建（uni-app: `npm run dev:mp-weixin` / `build:mp-weixin`）后再验证 |
| 交互断言成批失败 handler not callable、槽位值像普通数据（如图片路径）| 模拟器逻辑层陈旧：产物被外部重建后 `cli open`/热重载不刷新已加载 JS，wxml 可能是新的而 render 旧（探针照样就绪）| 全量清理后冷启动（含按端口杀孤儿进程、核对工程路径）；改 src 触发 watch 重编译再重启会话，用渲染数据中新版特有槽位做新鲜度标记 |
| pkill 误杀自己的 shell | `-f` 模式匹配到调用者自身命令行 | 杀进程逻辑放进脚本文件执行；模式用 `[x]` 方括号写法或经环境变量传入 |

## 元素查询通道故障的补偿验证

症状识别：`currentPage()`、`screenshot()`、`evaluate()`、`reLaunch()` 都正常应答，但 `page.$` / `page.$$` 对任何选择器（哪怕 `view`）一律超时，且换页面、重启会话、全量重启 IDE 均不能恢复。这是自动化元素查询 RPC 的环境级故障，不是项目代码问题——不要反复重启浪费时间。

元素查询不可用时的替代验证路径（按证据强度排列）：

1. **静态绑定检查**：在编译产物 wxml 里确认目标节点的事件绑定（如 `bindtap="{{q}}"`），再到同名 js 里确认该占位符指向预期处理函数——证明"节点 → 处理函数"链路在产物里成立。
2. **运行时数据断言**：`mini.evaluate()` 跑在逻辑层，不受元素通道影响。可在页面 `onLoad` 后用 `page.$scope.data`（uni-app）或 `wx.createSelectorQuery().selectAll(sel).boundingClientRect(...)` 断言渲染数据/节点数量。
3. **纯逻辑单测**：交互里的可提取逻辑（计数器、状态机、合并规则）抽成纯模块用 `node --test` 覆盖。
4. **汇报按 C 档声明**：明确写"元素通道故障，实点交互降级为静态绑定 + 数据断言 + 单测补偿"，真机实点列入部署后/真机验收项。

`evaluate` 注意：uni-app Vue3 生产编译会把 `<script setup>` 的处理函数内联进渲染闭包，`$vm` 上拿不到处理函数引用，**不要**试图从外部直接调用页面方法；触发交互只能靠元素 tap（通道正常时）或真机。

## 关闭与超时兜底（硬性要求）

实际观测：DevTools 的关闭/退出可能卡住数分钟。每个环节必须设时间预算，超时进下一级策略，并在汇报中声明走了哪级兜底：

| 环节 | L1 优雅 | L2 降级 | L3 强制 | 时间预算 |
|---|---|---|---|---|
| 自动化关闭 | `mp.close()`（launch 自建会话） | `mp.disconnect()`（connect 复用会话/只断连不关 IDE） | 不管它，下次重开 | 5s |
| 会话探测 | connect + currentPage | 跳过本轮驱动并声明 | 重走启动链路 | 单次 25s |
| IDE 进程退出 | 精确模式 pkill | `kill -9` 按 pid | rm 端口文件后重启 | 5s + 3s |
| 驱动整体 | 正常跑完 | 输出已完成项 + 失败清单 | 非零退出码 | 单次 ≤ 5min |

- 所有探针/等待循环必须带**总预算 deadline**，禁止无限 until；`wechat-visual-qa.js` 内所有 IDE/自动化调用均有超时包裹。
- `nohup` + 管道保活的进程要脱离调用方进程组（setsid/disown），避免拖住执行器。
- 会话结束后清理后台 keep-alive 进程（`sleep infinity | cli auto` 的管道链），防孤儿会话；每次杀完**必须验证端口释放**（`ss -tln | grep <port>`），不释放就升级处理，绝不默认"已关闭"。
- L2/L3 兜底触发时，验证报告必须如实声明。
