---
name: wechat-miniprogram-dev
description: Use when developing WeChat mini programs end-to-end — requirement analysis, tech stack selection (native vs uni-app), UI design baseline, environment setup (AppID/DevTools), implementation, real rendered verification with screenshots, release and iteration. 触发词：微信小程序开发、新建小程序、小程序技术栈选型、小程序 UI 设计、小程序真机验证/截图检查、小程序上传/提审/发布、小程序迭代。
---

# 微信小程序全流程开发

从一句话需求到发布上线的完整流程。三条核心纪律：

1. **门禁不过不放行**——每个阶段有明确过门条件，未过不得进入下一阶段。
2. **渲染是契约**——一切 UI/交互结论以真实渲染截图为准，代码检查不能替代。Rendered UI is the contract. Do not approve visual or interaction work from code inspection alone when a developer-tool path exists.
3. **站在用户角度验证**——每处设计要合理可用、风格统一；对照设计规范基线检查，杜绝东拼西凑和来回修改导致的风格漂移。

## 流程总览

① 需求分析 → ② 技术栈选型 → ③ UI设计确认 → ④ 环境准备
     → ⑤ 开发实现 ⇄ ⑥ 真实渲染验证 → ⑦ 发布上线 → ⑧ 迭代更新

## 第零步：路由任务类型

先判断任务属于哪类，再决定走哪条路径：

| 任务形态 | 路径 |
|---|---|
| 新项目 | 全流程 ①→⑧ |
| 已有项目继续开发 | 先读 `docs/miniapp/state.md` 恢复进度与门禁状态，从上次阶段继续 |
| 小改动 / 修 bug / 单页调整 | 快捷路径：直达 ⑤⑥（改完必须过 ⑥ 验证） |
| 只发布 / 提审 | 快捷路径：直达 ⑦ 检查清单 |
| 只做视觉检查 / 截图 | 直接调用 `scripts/` 下的截图与视觉检查脚本（见本文件"真机验证自动化"节） |

**已有项目首次使用本 skill**（`docs/miniapp/` 不存在）：主动创建 `state.md`，当前阶段记"快捷路径接入（基线缺失）"，再按上表路由。基线缺失时按 ⑤ 指引的例外规则执行（references/dev-native.md / dev-uniapp.md「开发前强制检查」）：以既有代码风格为准，不引入基线外的新样式值；继续开发新功能时建议先从既有代码提取色彩/字号/间距补建最小基线，经用户确认后按正常流程执行。

## 状态持久化（docs/miniapp/）

在目标小程序项目根目录维护。**首次进入时若目录或文件不存在，agent 应主动创建**（mkdir -p + 写入模板）。

`docs/miniapp/state.md` 模板：

    # 项目状态
    ## 当前进度
    - 当前阶段：② 技术栈选型
    - 门禁记录：① 已过（2026-08-28 用户确认）
    ## 技术栈档案
    - stack: native | uniapp
    - backend: cloudbase | custom
    - appid: wxXXXXXX
    - pages: []
    - 验证产物目录: native 为项目根；uniapp 为 dist/dev|build/mp-weixin（② 选型后回填）
    - 设计规范基线: docs/miniapp/design-baseline.md 的路径（③ 产生后回填）
    - 云端资源: 无 / 或"已部署函数、集合、环境变量配置摘要 + 最后验证时间"（首次部署后回填；判断远端状态先 `tcb fn list`/控制台对账，不靠记忆）

`docs/miniapp/decisions.md`：记录关键决策（选型理由、方案取舍、版本变更）。
每个阶段过门时更新 state.md；新会话先读它，不重复已过的门禁。

## 各阶段执行规则

| 阶段 | 做什么 | 过门条件 | 详细指引 |
|---|---|---|---|
| ① 需求分析 | 站在目标用户角度理解需求，复述确认；产出产品规格（MVP 范围、用户流程、验收标准） | 用户确认需求复述无偏差 | references/coexist.md（可让位给需求类 skill） |
| ② 技术栈选型 | 按决策树选栈，产出技术栈档案并写入 state.md | 用户确认选型 | references/selection.md |
| ③ UI设计确认 | 按需出线框/低保真/高保真方案；**产出设计规范基线**（色彩/字号/间距/组件清单及状态） | 用户确认方案与基线 | references/design.md |
| ④ 环境准备 | 检查 AppID、DevTools、CLI 服务端口；注册/备案等敏感操作引导用户在官方平台完成 | AppID 就绪、工具可用 | references/environment.md |
| ⑤ 开发实现 | 按技术栈档案选择开发规范实现；**必须在 ③ 基线上演进，复用组件与既有样式** | 每个功能块完成即进 ⑥ | references/dev-native.md 或 references/dev-uniapp.md |
| ⑥ 真实渲染验证 | 用 `scripts/wechat-visual-qa.js` 逐页逐流程逐尺寸截图检查；用户视角走查；风格一致性对照基线；零容忍 | 验收报告结论为"全部检查通过" | references/verification.md |
| ⑦ 发布上线 | 上传前检查清单→上传体验版→提审材料；**上传/提审/发布每次单独请求用户授权** | 检查清单通过 + 用户授权 | references/release.md |
| ⑧ 迭代更新 | 已上线版本变更流程；版本记录写入 decisions.md | 体验版先行验证通过 | references/release.md |

## 与其他 skill 共存

本 skill 自包含，不硬依赖任何第三方 skill。若环境中存在需求分析、前端设计、TDD 等同类 skill，按 references/coexist.md 的优先级规则执行：**有则让位、无则自带、缺失要声明**。

## 安全底线

- 上传、提审、发布是对外不可逆动作，每次都必须单独获得用户明确授权。
- 自动化脚本不可用（无 DevTools/服务端口未开）时，允许只做静态检查，但必须向用户声明："本次未经真实渲染验证，不构成验收通过"。
- AppSecret、密钥等敏感信息不得写入 docs/miniapp/ 或任何 skill 产出文件。

## 问题反馈（skill 自优化闭环）

执行过程中识别出**本 skill 的能力缺陷**时，用 `scripts/report-skill-issue.sh --title "<标题>" --body-file <正文.md>` 向 https://github.com/sheengoa/wechat-miniprogram-dev 提 issue（仓库已内置：判定与红线见本节，脚本负责红线自检、查重与降级），帮助持续优化。

**判定——先排除非 skill 问题，避免噪音**：

- 不属于 skill 问题（按各排障文档处置，不提 issue）：项目自身问题（产物损坏/过期、config 错误、业务代码 bug）、DevTools 或微信平台自身故障、网络与登录环境问题。
- 属于 skill 能力缺陷（提 issue）：按现有文档执行走不通或相互矛盾、脚本 bug 或误判（如把项目问题归因为会话问题）、规则缺口导致只能自由发挥、排障指引与实际症状对不上、声称支持但实际不可用。
- 拿不准是否属于 skill 问题时，不自动提，先向用户说明现象并确认。

**内容要求（表达清晰的最小集）**：环节/文件（如 ⑥ references/verification.md、scripts/wechat-visual-qa.js）、现象、预期行为、实际行为、复现要点、环境（OS、DevTools、技术栈）。若会话中已定位根因或做了临时绕过，一并写入。

**红线与透明**：issue 是公开内容——不得包含 AppSecret、私钥、appid、项目业务数据与用户个人信息；提交前在对话中完整展示标题与正文，创建后附 issue 链接。

**认证与降级**：自动提交优先级为 gh 登录态（`gh auth login`）> `GH_TOKEN`/`GITHUB_TOKEN` 环境变量（gh 原生识别，无需交互登录）；都不可用时脚本降级为生成 GitHub 网页预填提单链接（打开即见标题正文，确认提交即可，零工具零凭据依赖），无 node 无法编码 URL 时退回纯文本转交用户。

## 真机验证自动化

本 skill 自包含微信小程序真机验证能力。仅覆盖微信小程序，其他运行时不在范围。

**依赖链**：`scripts/wechat-visual-qa.js` 依赖 `miniprogram-automator` npm 包。首次使用时运行 `bash scripts/ensure-wechat-automator.sh`，它会将 automator 安装到 `/tmp/wechat-devtools-automator/node_modules/`。无需全局安装。

**执行方式**：agent 通过 bash 工具直接运行以下脚本，不需要用户手动操作。脚本会自动检测 DevTools 是否已在运行——已运行则复用（跳过启动），未运行则清理后启动。需要重新编译时由 `cli open` 触发，无需关闭重启。

### 快速开始

准备 automator：

```bash
bash scripts/ensure-wechat-automator.sh
```

启动自动化会话（清理旧实例 → 单实例启动 → 编译 → 探针就绪）：

```bash
bash scripts/wechat-devtools-session.sh /path/to/wechat-project
```

截取页面：

```bash
node scripts/wechat-visual-qa.js \
  --project /path/to/wechat-project \
  --route /pages/index/index \
  --out-dir /tmp/wechat-vqa
```

Selector 和 page-data 检查默认 3000ms 超时；selector 全部来自 `--selector` 或 `config.selectors`（无内置默认值，未提供则跳过 selector 检查）。AI flow 配 `typingSelector` 时轮询回复完成，未配置则按 `WECHAT_AI_WAIT_MS`（默认 26000ms）固定等待。仅截图可加 `--no-selector-inspection --no-page-data`。复杂页面可用 `--inspection-timeout <ms>`。

### 配置文件（flows）

```json
{
  "selectors": [".page-topbar", ".page-title", ".primary", ".composer"],
  "flows": {
    "full": ["/pages/index/index", "/pages/report/report"],
    "ai": {
      "welcomeRoute": "/pages/welcome/welcome",
      "route": "/pages/ai/ai",
      "inputSelector": "textarea",
      "sendSelector": ".composer button",
      "typingSelector": ".typing",
      "privacyAgreeSelector": ".privacy-actions button:last-child"
    },
    "quotePrivacy": {
      "route": "/pages/index/index",
      "steps": [
        {
          "label": "展开联系入口",
          "action": "tap",
          "component": "pages/index/index",
          "selector": ".promo-toggle",
          "expect": { "componentDataChanged": true, "screenshotChanged": true }
        }
      ]
    }
  }
}
```

### 交互 flow（uni-app 深层组件点击）

steps 式 flow 驱动真实点击验收，适配 uni-app 编译产物：脚本从编译产物 WXML 解析目标节点，定位对应 Vue 组件作用域，调用该节点模板绑定的 tap 处理函数（直接改组件状态不算点击）。每个 step 支持 `component`（Vue 组件名或编译产物路径）、`componentIndex`（同组件多实例时必填）、`selector`（含后代/子代组合与 `:nth-child(n)`；`wx:for` 目标必须用 `:nth-child(n)`）、`wait`，以及 `expect` 断言 `componentDataChanged` / `screenshotChanged` / `route`。运行方式与路由 flow 相同：`--flow quotePrivacy`。

运行配置 flow：

```bash
node scripts/wechat-visual-qa.js \
  --project /path/to/wechat-project \
  --config /path/to/visual-qa.json \
  --flow full \
  --out-dir /tmp/wechat-vqa-full
```

运行 AI/input flow：

```bash
node scripts/wechat-visual-qa.js \
  --project /path/to/wechat-project \
  --config /path/to/visual-qa.json \
  --flow ai \
  --ai-question "用一句话解释这个页面" \
  --out-dir /tmp/wechat-vqa-ai
```

### 视觉 QA 与报告标准

详细检查清单、报告模板与失败排查见 `references/verification.md`（硬性检查清单、报告标准节）和 `references/wechat-devtools.md`（服务端口、路由、空态、inspector 卡住等）。检查项按 **A（脚本自动验证）/B（引导用户操作）/C（声明降级）** 三档证据分级执行，分级与过门判定见 verification.md「验证矩阵与证据分级」。

**执行者**：agent 通过 bash 工具直接运行上述脚本，截图产物输出到 `--out-dir` 指定目录。逐张打开截图文件（Read 工具读取图片）进行人工级视觉检查，不可只看 summary.json。
