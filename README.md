# wechat-miniprogram-dev

<p align="center">
  <b>微信小程序全流程开发 Skill</b><br>
  从一句话需求到发布上线：需求分析 → 技术栈选型 → UI 设计 → 环境准备 → 开发 → 真实渲染验证 → 发布 → 迭代<br>
  内置微信开发者工具自动化截图验证 · 门禁制流程 · 跨会话状态持久化<br>
  <sub>An end-to-end agent skill for WeChat Mini Program development, with automated DevTools screenshot verification.</sub>
</p>

<p align="center">
  <b>简体中文</b> · <a href="#english">English</a>
</p>

## 简体中文

## ✨ 这是什么

`wechat-miniprogram-dev` 是一个面向 AI agent 的开发技能（Agent Skill）。安装后，你对支持 skills 的 agent 说一句"**用 wechat-miniprogram-dev 做一个奶茶点单小程序**"，它就会驱动完整开发流程：理解需求、选技术栈、出设计稿、准备环境、写代码、**用微信开发者工具真实渲染并逐页截图验收**、最后在你授权下上传提审。

它与传统"生成代码就完事"的小程序模板的核心区别：

- **门禁制流程**：8 个阶段每阶段有明确过门条件，未过不放行；进度持久化、跨会话可恢复，不重复已过的门禁。
- **渲染即契约**：一切 UI/交互结论以真实渲染截图为准，代码检查不能替代；验收结论只有"全部检查通过"或"未通过"两种，零容忍。
- **站在用户角度验证**：用户视角走查 + 设计规范基线对照，杜绝多轮修改导致的风格漂移。
- **自包含**：不硬依赖任何第三方 skill；环境里有同类 skill 时按优先级规则自动让位（有则让位、无则自带、缺失要声明）。

## 🚀 快速开始

### 安装

方式一：skills CLI（推荐，需已推送 GitHub）

```bash
npx skills add <你的GitHub用户名>/wechat-miniprogram-dev -g --skill wechat-miniprogram-dev
```

方式二：手动安装（克隆到全局 skills 目录，或项目内 `.agents/skills/`）

```bash
git clone https://github.com/<你的GitHub用户名>/wechat-miniprogram-dev.git ~/.agents/skills/wechat-miniprogram-dev
```

> 安装后无需任何配置。首次在某个项目使用时，agent 会自动创建 `docs/miniapp/` 状态目录并引导后续步骤。

### 使用

对 agent 说一句话即可，不同任务形态会自动路由到不同路径：

| 你说 | Agent 走的路径 |
|---|---|
| "用 wechat-miniprogram-dev 从零做一个奶茶点单小程序" | 全流程 ①→⑧ |
| "继续上次的小程序开发" | 读 `docs/miniapp/state.md` 恢复进度，从上次阶段继续 |
| "修复订单页金额不刷新的 bug" | 直达开发与验证（改完必须过真实渲染验证） |
| "把 v1.1.0 上传体验版" | 直达发布检查清单 + 逐次授权确认 |
| "给现有页面做一轮截图检查" | 直接调用 `scripts/` 下的自动化脚本 |

**首次使用会发生什么：**

1. agent 复述需求，与你确认后进入选型（原生 or uni-app，云开发 or 自建后端）；
2. 每个阶段产出书面结论并写入目标项目的 `docs/miniapp/`，你确认一个阶段才放行下一个；
3. 开发完成后自动启动微信开发者工具、编译、逐页截图，**逐张人工级检查**后给你验收报告；
4. 上传/提审/发布属于对外动作，**每一次都会单独征求你的明确授权**。

## 🔁 流程总览与门禁

```
① 需求分析 → ② 技术栈选型 → ③ UI设计确认 → ④ 环境准备
     → ⑤ 开发实现 ⇄ ⑥ 真实渲染验证 → ⑦ 发布上线 → ⑧ 迭代更新
```

| 阶段 | 做什么 | 过门条件 |
|---|---|---|
| ① 需求分析 | 站在目标用户角度复述需求，产出产品规格（MVP 范围、用户流程、验收标准） | 用户确认复述无偏差 |
| ② 技术栈选型 | native vs uni-app 决策树 + 云开发/自建后端，产出技术栈档案 | 用户确认选型 |
| ③ UI 设计确认 | 线框/低保真/高保真分级确认，产出**设计规范基线** | 用户确认方案与基线 |
| ④ 环境准备 | AppID、DevTools、服务端口检查，已知名坑（libVersion 等）自动检查 | AppID 就绪、工具可用 |
| ⑤ 开发实现 | 按技术栈规范实现，全程在基线上演进、复用既有组件 | 每个功能块完成即进 ⑥ |
| ⑥ 真实渲染验证 | 自动化截图逐页检查 + 用户视角走查 + 基线对照，零容忍 | 验收报告结论"全部检查通过" |
| ⑦ 发布上线 | 上传前检查清单 → 体验版 → 提审材料 | 清单通过 **+ 用户逐次授权** |
| ⑧ 迭代更新 | 体验版先行 → 真机确认 → 提审；版本记录 | 体验版验证通过 |

### 跨会话状态（目标项目的 docs/miniapp/）

| 文件 | 作用 |
|---|---|
| `state.md` | 当前进度、门禁记录、技术栈档案——新会话恢复进度的依据 |
| `decisions.md` | 关键决策（选型理由、方案取舍）与版本变更记录 |
| `design-baseline.md` | 设计规范基线（色彩/字号/间距/组件清单及状态），防风格漂移的源头 |
| 验收报告 | ⑥ 阶段的覆盖范围、问题清单与结论 |

## 🤖 自动化真实渲染验证

验证链路基于微信开发者工具 CLI + `miniprogram-automator`，agent 通过 bash 自动执行，通常**无需你手动操作**。以下命令也供你自己动手排查时使用。

```bash
# 1. 准备 automator（首次一次即可，安装到 /tmp，无需全局安装）
bash scripts/ensure-wechat-automator.sh

# 2. 启动自动化会话（清理旧实例 → 单实例启动 → 触发编译 → 探针就绪）
bash scripts/wechat-devtools-session.sh /path/to/your-miniprogram

# 3. 截图检查（逐张打开截图人工确认，只看 summary.json 不算验证）
node scripts/wechat-visual-qa.js \
  --project /path/to/your-miniprogram \
  --route /pages/index/index \
  --out-dir /tmp/wechat-vqa
```

脚本内置多级超时兜底：IDE 启动、编译触发、自动化绑定、就绪探针每个环节都有时间预算，超时自动进入下一级策略并在输出中声明；检测到登录过期（code 10）会立即报错而不是空耗重试。

### wechat-visual-qa.js 参数

| 参数 | 说明 | 默认 |
|---|---|---|
| `--project` | 小程序项目路径（uni-app 传 dist 产物目录，不是 `src/`） | 必填 |
| `--route` | 要截图的页面路由，可重复传 | 与 `--flow` 二选一 |
| `--out-dir` | 截图与 summary.json 输出目录 | `/tmp/wechat-vqa-<时间戳>` |
| `--config` | visual-qa.json 配置文件路径 | 无 |
| `--flow` | 运行配置中的具名 flow | `routes` |
| `--ai-question` | AI flow 的提问内容 | "用一句话解释这个页面" |
| `--selector` | 额外检查的 selector，可重复 | 无（未提供则跳过 selector 检查） |
| `--wait` | 路由跳转后的等待毫秒数 | `1500` |
| `--inspection-timeout` | selector / pageData 检查超时 | `3000` |
| `--no-selector-inspection` | 跳过 selector 检查 | 关 |
| `--no-page-data` | 跳过 pageData 抓取 | 关 |
| `--eval-file` | 播种本地状态的 JS 文件（导出 `async function(miniProgram)`） | 无 |
| `--cli` | DevTools CLI 路径 | 自动发现 |
| `--port` | 自动化端口 | `WECHAT_PORT` 或 `29431` |

### 配置文件（visual-qa.json）

```json
{
  "selectors": [".page-topbar", ".primary", ".composer"],
  "flows": {
    "full": ["/pages/index/index", "/pages/orders/orders"],
    "ai": {
      "welcomeRoute": "/pages/welcome/welcome",
      "route": "/pages/ai/ai",
      "inputSelector": "textarea",
      "sendSelector": ".composer button",
      "typingSelector": ".typing",
      "privacyAgreeSelector": ".privacy-actions button:last-child"
    }
  }
}
```

| 字段 | 说明 |
|---|---|
| `selectors` | 每页检查的 CSS selector（存在性与位置盒），全部来自这里或 `--selector`，无内置默认 |
| `routes` | 兜底路由数组（flow 未指定时使用） |
| `flows.<name>` | 路由数组，`--flow <name>` 依次遍历截图 |
| `flows.ai.route` / `welcomeRoute` | AI 页面路由 / 前置欢迎页（自动处理隐私弹窗） |
| `flows.ai.inputSelector` / `sendSelector` | 输入框与发送按钮 |
| `flows.ai.typingSelector` | "回复中"指示器；配置后轮询其消失即视为回复完成，未配置则固定等待 |
| `flows.ai.privacyAgreeSelector` | 隐私协议同意按钮 |

### 相关环境变量

| 环境变量 | 作用 | 默认 |
|---|---|---|
| `WECHAT_PORT` | 自动化端口 | `29431` |
| `WECHAT_CLI` | DevTools CLI 路径 | 自动发现 |
| `WECHAT_DEVTOOLS_APPIMAGE` | DevTools AppImage 路径 | 常见路径自动发现 |
| `WECHAT_DEVTOOLS_CLI` | CLI 路径（session 脚本用） | 自动发现 |
| `WECHAT_AUTOMATOR_DIR` | automator 安装目录 | `/tmp/wechat-devtools-automator` |
| `AUTO_PORT` | session 脚本绑定的自动化端口 | `29431` |
| `WECHAT_AI_WAIT_MS` | AI 回复等待上限（毫秒） | `26000` |
| `MINIPROGRAM_AUTOMATOR_VERSION` | miniprogram-automator 版本 | `0.12.1` |

### 验证证据分级

⑥ 阶段的检查项按证据来源分三档，分档不降低零容忍标准：**A 档**（脚本自动验证：路由可达、布局截图、selector、pageData）必须全过；**B 档**（键盘、弱网、按压态、多尺寸等，脚本无对应接口）由 agent 给出指引、你在 DevTools/真机操作后确认；**C 档**（真机独有表现）显式声明"待体验版/真机验证"。详见 `references/verification.md`。

## 🧱 套件结构

```
wechat-miniprogram-dev/
├── SKILL.md                          # 主流程：8 阶段门禁、任务路由、状态持久化、自动化说明
├── references/
│   ├── selection.md                  # ② 技术栈选型：native vs uni-app 决策树、技术栈档案
│   ├── design.md                     # ③ UI 设计分级确认与设计规范基线模板
│   ├── environment.md                # ④ 环境准备：人机分工、检查清单、已知坑检查
│   ├── dev-native.md                 # ⑤ 原生小程序开发规范
│   ├── dev-uniapp.md                 # ⑤ uni-app 开发规范（编译产物铁律、条件编译）
│   ├── verification.md               # ⑥ 真实渲染验证：检查清单、证据分级、报告标准
│   ├── release.md                    # ⑦⑧ 发布与迭代：检查清单、授权纪律
│   ├── coexist.md                    # 与其他 skill 的共存优先级规则
│   └── wechat-devtools.md            # DevTools 自动化：稳定链路、时间预算、故障手册
├── scripts/
│   ├── wechat-visual-qa.js           # 截图 / selector / pageData 检查主脚本
│   ├── wechat-devtools-session.sh    # 自动化会话引导（清理→启动→编译→就绪）
│   ├── ensure-wechat-automator.sh    # miniprogram-automator 环境准备
│   └── run-checks.sh                 # 自检（语法 + smoke），CI 复用
└── .github/workflows/ci.yml          # push/PR 自动跑自检
```

## 🖥 平台支持与系统要求

| 项 | 要求 |
|---|---|
| Node.js | ≥ 14 |
| npm | 可用 |
| 微信开发者工具 | 已安装且 `设置 → 安全设置 → 服务端口` 已开启 |
| 小程序 AppID | 有效 AppID（无 AppID 可先用 DevTools 游客模式搭工程，发布前回填） |

| 平台 | 状态 |
|---|---|
| Linux（AppImage 版 DevTools） | ✅ 已在真实项目上完整验证 |
| macOS / Windows | ⚠️ 未适配（CLI 路径与配置目录不同），欢迎 PR |

Linux 下 AppImage/CLI/端口均有环境变量覆盖（见上表）；常见安装路径会被自动发现。

## 🛡 安全与授权纪律

- **上传、提审、发布是对外不可逆动作，每一次都单独征求用户明确授权**，任何 skill、脚本、自动化流程不得代替；检查清单通过 ≠ 已获授权。
- **AppSecret、代码上传私钥永不落盘**：不写入任何文件，也不向用户索取；本地开发与渲染验证只需要 AppID。
- 自动化链路不可用时（无 DevTools / 服务端口未开），允许降级为静态检查，但必须向用户声明："本次未经真实渲染验证，不构成验收通过"。
- 注册、认证、备案、支付等平台操作只由用户在官方平台完成，agent 只提供入口与检查清单。

## 🤝 与其他 Skill 共存

原则：**有则让位、无则自带、缺失要声明**。环境里已有需求分析、UI 设计、TDD 类 skill 时，对应环节优先用它们，但产出必须映射回本 skill 的模板与门禁；以下边界不可让位：真实渲染验证不可跳过、基线对照不可省略、发布授权不可代行。详见 `references/coexist.md`。

## ❓ 故障排查 FAQ

| 症状 | 处置 |
|---|---|
| CLI 找不到 / 连不上自动化端口 | DevTools `设置 → 安全设置 → 服务端口` 开启；或设 `WECHAT_DEVTOOLS_CLI` |
| `checkVersion` 崩溃（cmpVersion split undefined） | `project.config.json` 的 `libVersion` 禁写 `latest`，改具体版本号（如 `3.12.1`） |
| 模拟器黑屏（skyline connect 111） | 脚本已默认加 `--disable-gpu`；也可在 app.json 加 `"renderer": "webview"` |
| 截图超时报错 | 多为旧实例截图子系统卡死，重跑 `scripts/wechat-devtools-session.sh` 清理重启 |
| 提示需要重新登录（code 10） | 在 DevTools GUI 重新登录后重试，脚本不会空耗重试 |
| 反复报"编译 game.json 未找到" | AppID 误注册成小游戏类型，只能重新注册小程序账号 |
| uni-app 改了代码截图没变化 | 验证对象是产物目录：改完必须重新 `dev:mp-weixin` 编译 |

完整故障手册（含时间预算与多级兜底说明）见 `references/wechat-devtools.md`。

## 🛠 本地开发与贡献

```bash
bash scripts/run-checks.sh   # node --check + bash -n + shellcheck + --help smoke
```

提交信息遵循 `<类型>：<描述>` 格式（类型：功能/修复/重构/工程/文档）。欢迎 issue 与 PR，尤其是 macOS/Windows 适配。

## 📄 许可证

[MIT](LICENSE)

---

<a id="english"></a>

## English

<p align="center">
  <b>English</b> · <a href="#简体中文">简体中文</a>
</p>

An end-to-end agent skill for WeChat Mini Program development: it walks a one-line idea through requirement analysis, tech-stack selection (native vs uni-app), UI design baseline, environment setup, implementation, **real rendered verification with automated DevTools screenshots**, release, and iteration — with per-stage gates and cross-session state persistence.

### ✨ What it is

`wechat-miniprogram-dev` is an Agent Skill for AI agents. Once installed, say "**use wechat-miniprogram-dev to build a milk-tea ordering mini program**" to an agent that supports skills, and it drives the whole workflow: requirements, stack selection, design baseline, environment setup, coding, **real rendered verification page by page via WeChat DevTools screenshots**, and upload/review only with your explicit authorization.

What sets it apart from "generate code and call it done" templates:

- **Gate-controlled workflow**: 8 stages, each with an explicit pass condition; nothing moves forward without passing. Progress persists and resumes across sessions.
- **Rendered UI is the contract**: every UI/interaction conclusion is based on real rendered screenshots, never code inspection alone. The acceptance verdict is binary — "all checks passed" or "not passed" — zero tolerance.
- **User-perspective verification**: user walkthrough plus design-baseline comparison to prevent style drift across revisions.
- **Self-contained**: no hard dependency on third-party skills; yields to equivalents when present (yield-if-present, self-provide-if-absent, declare-if-missing).

### 🚀 Quick start

Install (option 1 — skills CLI, after the repo is on GitHub):

```bash
npx skills add <your-github-username>/wechat-miniprogram-dev -g --skill wechat-miniprogram-dev
```

Install (option 2 — manual, into the global skills dir or per-project `.agents/skills/`):

```bash
git clone https://github.com/<your-github-username>/wechat-miniprogram-dev.git ~/.agents/skills/wechat-miniprogram-dev
```

> No configuration needed after install. On first use in a project, the agent creates the `docs/miniapp/` state directory and guides the rest.

Usage — one sentence routes to the right path:

| You say | Path taken |
|---|---|
| "Build a milk-tea ordering mini program from scratch with wechat-miniprogram-dev" | Full workflow ①→⑧ |
| "Continue my mini program from last time" | Resume from `docs/miniapp/state.md` |
| "Fix the stale amount bug on the orders page" | Straight to dev + verification (must pass rendered verification) |
| "Upload v1.1.0 as a trial version" | Release checklist + per-action authorization |
| "Run a screenshot pass on the existing pages" | Calls the automation scripts directly |

**What happens on first use:** the agent restates requirements for confirmation; each stage produces written artifacts into the target project's `docs/miniapp/` and the next stage only opens after your confirmation; after coding, it launches WeChat DevTools, compiles, and reviews screenshots page by page at human level; any upload/submission/release asks for your **explicit per-action authorization**.

### 🔁 Workflow and gates

```
① Requirements → ② Stack selection → ③ UI design → ④ Environment
     → ⑤ Implementation ⇄ ⑥ Rendered verification → ⑦ Release → ⑧ Iteration
```

| Stage | What happens | Gate condition |
|---|---|---|
| ① Requirements | User-centric restatement, product spec (MVP scope, flows, acceptance criteria) | User confirms no deviation |
| ② Stack selection | native vs uni-app decision tree; cloudbase vs custom backend; stack profile | User confirms selection |
| ③ UI design | Wireframe / lo-fi / hi-fi as needed; produces the **design baseline** | User confirms design + baseline |
| ④ Environment | AppID, DevTools, service port, known-pitfall auto checks | AppID ready, tools usable |
| ⑤ Implementation | Per-stack conventions, evolve on the baseline, reuse components | Each feature block goes through ⑥ |
| ⑥ Rendered verification | Automated per-page screenshots + user walkthrough + baseline comparison | Report verdict "all checks passed" |
| ⑦ Release | Pre-upload checklist → trial version → review materials | Checklist passed **+ per-action user authorization** |
| ⑧ Iteration | Trial first → real-device confirm → submit; version log | Trial verified |

Cross-session state lives in the target project's `docs/miniapp/`: `state.md` (progress, gate log, stack profile), `decisions.md` (decisions and version log), `design-baseline.md` (colors / type scale / spacing / component states), and the acceptance report.

### 🤖 Automated rendered verification

The chain is WeChat DevTools CLI + `miniprogram-automator`, driven by the agent via bash — usually hands-off for you. The commands are here for manual runs and debugging:

```bash
# 1. Prepare automator (once; installed to /tmp, no global install)
bash scripts/ensure-wechat-automator.sh

# 2. Boot an automation session (cleanup → single instance → compile trigger → readiness probe)
bash scripts/wechat-devtools-session.sh /path/to/your-miniprogram

# 3. Screenshot check (open every screenshot; reading summary.json alone is not verification)
node scripts/wechat-visual-qa.js \
  --project /path/to/your-miniprogram \
  --route /pages/index/index \
  --out-dir /tmp/wechat-vqa
```

Every step has a time budget with multi-level fallbacks; login expiry (code 10) fails fast instead of burning retries. The full field manual (in Chinese) is `references/wechat-devtools.md`.

Key `wechat-visual-qa.js` flags:

| Flag | Meaning | Default |
|---|---|---|
| `--project` | Mini program path (for uni-app pass the `dist` output dir, not `src/`) | required |
| `--route` | Page route to capture, repeatable | with `--flow` |
| `--out-dir` | Output dir for screenshots + summary.json | `/tmp/wechat-vqa-<timestamp>` |
| `--config` | visual-qa.json path | none |
| `--flow` | Named flow from config | `routes` |
| `--ai-question` | Question for the AI flow | "用一句话解释这个页面" |
| `--selector` | Extra selector to check, repeatable | none (skipped if not provided) |
| `--wait` | Wait after route launch (ms) | `1500` |
| `--inspection-timeout` | selector / page-data timeout (ms) | `3000` |
| `--no-selector-inspection` / `--no-page-data` | Skip selector / page-data inspection | off |
| `--eval-file` | JS file exporting `async function(miniProgram)` to seed state | none |
| `--cli` / `--port` | CLI path / automation port | auto / `WECHAT_PORT` or 29431 |

Config example:

```json
{
  "selectors": [".page-topbar", ".primary", ".composer"],
  "flows": {
    "full": ["/pages/index/index", "/pages/orders/orders"],
    "ai": {
      "welcomeRoute": "/pages/welcome/welcome",
      "route": "/pages/ai/ai",
      "inputSelector": "textarea",
      "sendSelector": ".composer button",
      "typingSelector": ".typing",
      "privacyAgreeSelector": ".privacy-actions button:last-child"
    }
  }
}
```

`flows.ai.typingSelector` polls until the typing indicator disappears (reply complete); without it the script waits a fixed cap (`WECHAT_AI_WAIT_MS`, default 26000). Selectors come only from config/CLI — there are no built-in defaults.

Environment variables: `WECHAT_PORT` (29431), `WECHAT_CLI`, `WECHAT_DEVTOOLS_APPIMAGE`, `WECHAT_DEVTOOLS_CLI`, `WECHAT_AUTOMATOR_DIR` (`/tmp/wechat-devtools-automator`), `AUTO_PORT` (29431), `WECHAT_AI_WAIT_MS` (26000), `MINIPROGRAM_AUTOMATOR_VERSION` (0.12.1).

Evidence tiers in stage ⑥ (zero tolerance unaffected): **A** — script-verified items (route reachability, layout screenshots, selectors, page data) must all pass; **B** — items without script support (keyboard, slow network, pressed states, device sizes) are guided and confirmed by you in DevTools/on a real device; **C** — real-device-only behaviors are explicitly declared as "pending trial version / real-device check". See `references/verification.md` (Chinese).

### 🧱 Repository layout

```
wechat-miniprogram-dev/
├── SKILL.md                          # main workflow: gates, routing, state, automation
├── references/                       # per-stage deep guides (Chinese)
│   ├── selection.md                  # ② native vs uni-app decision tree
│   ├── design.md                     # ③ design confirmation + baseline template
│   ├── environment.md                # ④ human/machine split, checks, known pitfalls
│   ├── dev-native.md                 # ⑤ native conventions
│   ├── dev-uniapp.md                 # ⑤ uni-app conventions (compile-output rules)
│   ├── verification.md               # ⑥ checklists, evidence tiers, report standard
│   ├── release.md                    # ⑦⑧ release checklist, authorization discipline
│   ├── coexist.md                    # coexistence rules with other skills
│   └── wechat-devtools.md            # automation field manual: budgets, fallbacks
├── scripts/
│   ├── wechat-visual-qa.js           # screenshot / selector / pageData checker
│   ├── wechat-devtools-session.sh    # session bootstrapper (cleanup→boot→compile→ready)
│   ├── ensure-wechat-automator.sh    # miniprogram-automator setup
│   └── run-checks.sh                 # self-checks (syntax + smoke), reused by CI
└── .github/workflows/ci.yml          # runs checks on push/PR
```

### 🖥 Platform support

| Requirement | Detail |
|---|---|
| Node.js | ≥ 14 |
| npm | available |
| WeChat DevTools | installed, `Settings → Security → Service Port` enabled |
| Mini program AppID | valid AppID (tourist mode works for scaffolding; fill in before release) |

| Platform | Status |
|---|---|
| Linux (AppImage DevTools) | ✅ fully verified on a real project |
| macOS / Windows | ⚠️ not adapted yet (different CLI paths/config dirs), PRs welcome |

### 🛡 Security and authorization

- Upload / submission / release are irreversible outward actions and require **separate explicit user authorization each time**; no skill or script may substitute for it. A passed checklist ≠ authorization.
- **AppSecret and code-upload private keys never touch disk** and are never requested; local dev and rendered verification need only the AppID.
- When automation is unavailable, static checks are allowed but must state: "this pass was not verified against real rendering and does not constitute acceptance".

### ❓ Troubleshooting FAQ

| Symptom | Fix |
|---|---|
| CLI not found / cannot connect | Enable DevTools `Settings → Security → Service Port`; or set `WECHAT_DEVTOOLS_CLI` |
| `checkVersion` crash (cmpVersion split undefined) | `libVersion` must not be `latest`; pin a version (e.g. `3.12.1`) |
| Black simulator (skyline connect 111) | Scripts already pass `--disable-gpu`; optionally add `"renderer": "webview"` in app.json |
| Screenshot timeout | The instance's screenshot subsystem is likely wedged; rerun `scripts/wechat-devtools-session.sh` |
| Re-login required (code 10) | Log in via the DevTools GUI, then retry (the script fails fast) |
| "game.json not found" repeatedly | AppID was registered as a mini **game**; re-register as a mini program |
| uni-app edits not showing | Verification targets the compiled output: rerun `dev:mp-weixin` after edits |

### 🛠 Development and contributing

```bash
bash scripts/run-checks.sh   # node --check + bash -n + shellcheck + --help smoke
```

Commit messages follow `<type>：<description>` (type ∈ 功能/修复/重构/工程/文档). Issues and PRs welcome — macOS/Windows adaptation especially.

### 📄 License

[MIT](LICENSE)
