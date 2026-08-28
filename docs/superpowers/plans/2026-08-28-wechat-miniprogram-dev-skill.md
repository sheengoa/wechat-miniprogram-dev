# wechat-miniprogram-dev skill 实施计划

> **注意**：本文档为历史实施计划。speedcode-skill 已合并入主 SKILL.md，文中 `speedcode-skill/` 路径已过时，以当前 `SKILL.md` 和 `scripts/` 目录为准。

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 `/home/ao/project/skill` 构建微信小程序全流程开发 skill `wechat-miniprogram-dev`（单主 skill + 8 个分阶段 references + speedcode 微信精简版），通过静态校验并具备开源发布条件。

**Architecture:** 方案三——单主 SKILL.md 承载 8 阶段编排与门禁，细节下沉 references/ 按需加载，speedcode-skill 微信版并入同仓库独立可触发。设计文档：`docs/superpowers/specs/2026-08-28-wechat-miniprogram-dev-skill-design.md`（执行者必读）。

**Tech Stack:** Markdown (SKILL.md frontmatter 规范)、Node.js 脚本（来自 speedcode）、`quick_validate.py` 校验、git。

## Global Constraints

- 全部产出为**中文**；代码标识符、命令、专有技术术语保留原文（用户 AGENTS.md 语言约定）。
- 主 `SKILL.md` 正文 **< 200 行**（`wc -l` 验证）；内容放不下就下沉 references，不压缩表述。
- 每个 SKILL.md 的 frontmatter 必须含 `name` 和 `description`；description 需含中英文触发词以便 skill 触发。
- **不硬依赖任何第三方 skill**（superpowers 等）：有则让位、无则自带、缺失要声明（详见 Task 2）。
- **不做抖音/其他平台内容**；原仓库 `/home/ao/project/speedcode-skill` **只读不写**。
- 提交信息格式：`<类型>：<描述>`，类型 ∈ {功能, 修复, 重构, 工程, 文档}。
- 每个参考文档写完必须跑"模拟场景自查"（各任务内给出具体场景）。
- 提审/备案/政策类内容必须标注"以官方文档为准"并给官方链接，不硬编过期规则。

## 素材来源速查（执行者按需读取）

| 素材 | 路径 |
|---|---|
| 设计文档（必读） | `/home/ao/project/skill/docs/superpowers/specs/2026-08-28-wechat-miniprogram-dev-skill-design.md` |
| 用户验收纪律金矿 | `/home/ao/project/mini-program/AGENTS.md`（"设计讨论"+"前端与小程序视觉验证"两节） |
| speedcode 原版 | `/home/ao/project/speedcode-skill/speedcode-skill/`（SKILL.md、scripts/、references/wechat-devtools.md） |
| 原生项目实战样本 | `/home/ao/project/mini-program/photography-booking/`、`/home/ao/project/mini-program/aurora-suite/` |
| uni-app 实战样本 | `/home/ao/project/mini-program/industry-showroom/`（package.json、project.config.json 指向 dist） |
| 校验脚本 | `/home/ao/.codex/skills/.system/skill-creator/scripts/quick_validate.py` |

---

### Task 1: 主 SKILL.md（流程编排核心）

**Files:**
- Create: `/home/ao/project/skill/SKILL.md`

**Interfaces:**
- Consumes: 设计文档第 5 节（阶段门禁表）、第 9 节（触发分工）
- Produces: skill 名 `wechat-miniprogram-dev`；对 references/ 8 个文件的路径引用（后续任务创建）；对 `speedcode-skill/` 的调用约定（Task 10 创建）

- [ ] **Step 1: 写入完整 SKILL.md**

按下述内容写入（这是编排核心，必须完整落地；行数约 150）：

```markdown
---
name: wechat-miniprogram-dev
description: Use when developing WeChat mini programs end-to-end — requirement analysis, tech stack selection (native vs uni-app), UI design baseline, environment setup (AppID/DevTools), implementation, real rendered verification with screenshots, release and iteration. 触发词：微信小程序开发、新建小程序、小程序技术栈选型、小程序 UI 设计、小程序真机验证/截图检查、小程序上传/提审/发布、小程序迭代。
---

# 微信小程序全流程开发

从一句话需求到发布上线的完整流程。三条核心纪律：

1. **门禁不过不放行**——每个阶段有明确过门条件，未过不得进入下一阶段。
2. **渲染是契约**——一切 UI/交互结论以真实渲染截图为准，代码检查不能替代。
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
| 只做视觉检查 / 截图 | 直接使用 `speedcode-skill/`（见该目录 SKILL.md） |

## 状态持久化（docs/miniapp/）

在目标小程序项目根目录维护：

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
    - 设计规范基线: docs/miniapp/design-baseline.md 的路径（③ 产生后回填）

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
| ⑥ 真实渲染验证 | 调 speedcode 逐页逐流程逐尺寸截图检查；用户视角走查；风格一致性对照基线；零容忍 | 验收报告结论为"全部检查通过" | references/verification.md + speedcode-skill/ |
| ⑦ 发布上线 | 上传前检查清单→上传体验版→提审材料；**上传/提审/发布每次单独请求用户授权** | 检查清单通过 + 用户授权 | references/release.md |
| ⑧ 迭代更新 | 已上线版本变更流程；版本记录写入 decisions.md | 体验版先行验证通过 | references/release.md |

## 与其他 skill 共存

本 skill 自包含，不硬依赖任何第三方 skill。若环境中存在需求分析、前端设计、TDD 等同类 skill，按 references/coexist.md 的优先级规则执行：**有则让位、无则自带、缺失要声明**。

## 安全底线

- 上传、提审、发布是对外不可逆动作，每次都必须单独获得用户明确授权。
- speedcode 不可用（无 DevTools/服务端口未开）时，允许只做静态检查，但必须向用户声明："本次未经真实渲染验证，不构成验收通过"。
- AppSecret、密钥等敏感信息不得写入 docs/miniapp/ 或任何 skill 产出文件。
```

- [ ] **Step 2: 校验格式与行数**

```bash
python3 /home/ao/.codex/skills/.system/skill-creator/scripts/quick_validate.py /home/ao/project/skill/SKILL.md
wc -l /home/ao/project/skill/SKILL.md
```

Expected: 校验通过（无 frontmatter 错误）；行数 < 200。

- [ ] **Step 3: 模拟场景自查**

逐条自问并核对 SKILL.md 是否给出了明确指引：
1. 用户说"帮我做一个记账小程序"→ 是否路由到全流程且第一步是 ①？
2. 用户说"这个页面按钮歪了修一下"→ 是否走 ⑤⑥ 快捷路径？
3. 用户说"帮我提审"→ 是否直达 ⑦ 且提示需要授权？
4. 新会话进入已有项目 → 是否知道先读 state.md？

- [ ] **Step 4: Commit**

```bash
git add SKILL.md
git commit -m "功能：主 skill wechat-miniprogram-dev 全流程编排"
```

---

### Task 2: references/coexist.md（共存规则）

**Files:**
- Create: `/home/ao/project/skill/references/coexist.md`

**Interfaces:**
- Consumes: 主 SKILL.md "与其他 skill 共存"一节
- Produces: 优先级规则表（主 SKILL.md ①⑤ 阶段引用其结论）

- [ ] **Step 1: 写入 coexist.md**

按以下骨架和必备内容写（中文，可适度扩充示例）：

```markdown
# 与其他 Skill 共存规则

## 原则：有则让位、无则自带、缺失要声明
- "让位"：环境里存在同类 skill 时，优先调用它完成该环节，本 skill 只做小程序特有补充。
- "自带"：没有时，使用本 skill 内置的轻量流程，不阻塞。
- "声明"：某环节既无外部 skill、内置流程也无法覆盖时，向用户说明局限性。

## 优先级表

| 环节 | 若存在此类 skill | 否则内置方案 |
|---|---|---|
| ① 需求分析 | brainstorming / 需求澄清类 skill | 内置：目标用户画像→场景走查→复述确认→产品规格模板 |
| ③ UI 设计 | frontend-design / UI 设计类 skill | 内置：线框→低保真→高保真分级确认 + 设计规范基线模板 |
| ⑤ 测试 | TDD / 单元测试类 skill | 内置：speedcode 真渲染冒烟 + 关键逻辑手测清单 |
| ⑥ 渲染验证 | speedcode-skill（本仓库自带） | 缺失时：仅静态检查 + 强制声明"未经真实渲染验证" |

## 硬性边界（不可让位）
即使存在外部 skill，以下仍由本 skill 强制执行：
- ⑥ 真实渲染验证不可跳过或用"代码看起来没问题"替代；
- 设计规范基线对照与风格一致性检查不可省略；
- 上传/提审/发布的用户授权不可由任何 skill 代行。
```

- [ ] **Step 2: 校验 + 模拟场景自查**

```bash
ls /home/ao/project/skill/references/coexist.md
```

自查：① 安装了 superpowers 的用户走 ① 阶段会发生什么（应让位）？② 没装任何 skill 的用户呢（应用内置模板）？③ 某工具想替用户点"提审"按钮会不会被拦（应被硬性边界拦下）？

- [ ] **Step 3: Commit**

```bash
git add references/coexist.md
git commit -m "文档：与其他 skill 的共存优先级规则"
```

---

### Task 3: references/selection.md（技术栈选型）

**Files:**
- Create: `/home/ao/project/skill/references/selection.md`

**Interfaces:**
- Consumes: 主 SKILL.md ② 阶段、state.md 技术栈档案模板
- Produces: 技术栈档案的完整字段定义（Task 6/7/8 依赖 stack 字段取值 `native`/`uniapp`）

- [ ] **Step 1: 读素材**

读 `/home/ao/project/mini-program/industry-showroom/package.json`（uni-app 样本）与 `aurora-suite/`、`photography-booking/` 目录结构（原生样本），理解两类栈的真实形态。

- [ ] **Step 2: 写入 selection.md**

骨架与必备内容：

```markdown
# 技术栈选型

## 选型决策树
原生 vs uni-app（编译到 mp-weixin）：
- 满足任一 → 考虑 uni-app：需要 H5 网页版同构；内容展示型为主；团队/AI 熟悉 Vue3；预期未来多端
- 满足任一 → 选原生：追求最小包体与最佳原生组件兼容；重交互/游戏化页面；只用微信单端；需要 custom-tab-bar 等深度原生特性
- 双端（微信+抖音）需求 → 本 skill 当前专注微信，明确告知用户双端工程化不在覆盖范围
后端：
- 微信云开发（cloudfunctions）：无服务器运维、openid 免登录（cloud.getWXContext()）、云数据库/存储一体化 → 默认推荐
- 自建后端：已有后端系统、复杂业务逻辑、非微信生态复用
## 技术栈档案（写入 docs/miniapp/state.md）
字段：stack (native|uniapp)、backend (cloudbase|custom)、appid、pages[]、验证产物目录（native 为项目根；uniapp 为 dist/dev|build/mp-weixin）
## 选型产出与确认话术
向用户呈现：推荐栈 + 理由 + 放弃项的理由；等待确认后写 state.md
```

- [ ] **Step 3: 校验 + 模拟场景自查**

自查场景：① 用户要"带 H5 官网的小程序"→ 应推荐 uni-app 并说明产物目录差异；② 用户要"一个小工具页"→ 应推荐原生并说明理由；③ 用户问"能不能同时出抖音版"→ 应明确告知超出范围而非含糊。

- [ ] **Step 4: Commit**

```bash
git add references/selection.md
git commit -m "文档：技术栈选型决策树与档案模板"
```

---

### Task 4: references/design.md（UI 设计确认 + 设计规范基线）

**Files:**
- Create: `/home/ao/project/skill/references/design.md`

**Interfaces:**
- Consumes: 用户 AGENTS.md"设计讨论"节（可视化分级）、Task 2 coexist（让位规则）
- Produces: `docs/miniapp/design-baseline.md` 基线文件模板（Task 6/8 依赖它做演进基准与一致性对照）

- [ ] **Step 1: 读素材**

读 `/home/ao/project/mini-program/AGENTS.md` 的"设计讨论"节和"导航与固定元素"节；参考 niuhuoshan 仓库的组件库映射思路（WeUI/TDesign/Vant Weapp）。

- [ ] **Step 2: 写入 design.md**

骨架与必备内容：

```markdown
# UI 设计确认与设计规范基线

## 可视化方案分级（按需选择，先整体方向后分页确认）
- 线框图：确认页面结构与信息层级
- 低保真 HTML 原型：确认交互流程与状态切换
- 高保真稿：确认视觉风格
## 设计规范基线（docs/miniapp/design-baseline.md，③ 阶段产出并经用户确认）
模板字段：
- 色彩：主色/辅助色/语义色（成功/警告/错误/禁用）具体色值
- 字号阶梯：各级标题/正文/辅助文字的 rpx 值
- 间距体系：页面边距/卡片间距/组件内间距的 rpx 档位
- 组件清单：按钮/卡片/导航/弹层/输入/列表项——每个组件的默认态与状态样式（默认/按压/加载/空/错误/禁用/选中）
- 图标风格与来源约定
基线纪律：⑤ 实现与后续所有修改必须在基线上演进；改基线需用户确认并更新 decisions.md
## 小程序 UI 适配硬规则
- 自定义导航以原生胶囊为基准：同一水平中心线、垂直居中、避让胶囊区
- 底部固定区尊重安全区（env(safe-area-inset-bottom)），不遮正文
- 可点击控件热区 ≥ 44px (88rpx)，视觉小图标不得缩小热区
- 尺寸用 rpx；标题不含标点；文字不挤压/裁切/非预期换行，两行需显式设计
- hover-class 显式控制，不得出现系统默认方块底色
- 页面隔离：唯一标识加载数据、离开清理定时器与监听、禁止跨页面状态串扰
## 组件库选型映射
WeUI（官方、最轻）/ TDesign（企业风、组件全）/ Vant Weapp（电商风）；按项目气质选一个并用到底，不混用
## 让位规则
有 frontend-design 类 skill 时优先用其完成视觉方向，但基线文件仍须按本模板产出
```

- [ ] **Step 3: 校验 + 模拟场景自查**

自查：① ③ 阶段结束时用户手里应该有什么（方案 + design-baseline.md）？② ⑤ 阶段 AI 想新画一个红色按钮但基线主色是蓝 → 应触发什么动作（对照基线、不改基线）？③ 用户中途要求"换个主色"→ 流程是什么（更新基线 + 记录 decisions + 全页面回归 ⑥）？

- [ ] **Step 4: Commit**

```bash
git add references/design.md
git commit -m "文档：UI 设计分级确认与设计规范基线"
```

---

### Task 5: references/environment.md（环境准备）

**Files:**
- Create: `/home/ao/project/skill/references/environment.md`

**Interfaces:**
- Consumes: speedcode `references/wechat-devtools.md`（CLI 发现与端口检查命令，Task 10 后位于本仓库）
- Produces: 环境检查清单（④ 阶段门禁依据）

- [ ] **Step 1: 读素材**

读 `/home/ao/project/speedcode-skill/speedcode-skill/references/wechat-devtools.md`（CLI 路径、服务端口检查、失败模式）。

- [ ] **Step 2: 写入 environment.md**

骨架与必备内容：

```markdown
# 环境准备

## 人机分工（敏感操作永远由用户在官方平台完成）
| 事项 | 谁做 | 说明 |
|---|---|---|
| 注册微信小程序账号、获取 AppID | 用户 | https://mp.weixin.qq.com ，个人/企业主体按需选择 |
| 类目选择、主体认证 | 用户 | 类目影响审核，建议结合产品形态选择 |
| ICP 备案 | 用户 | 小程序上线需备案；流程与政策以官方为准 |
| 微信支付/隐私协议配置 | 用户 | 涉及支付或用户信息时 |
| 本机 DevTools 安装与服务端口 | agent 引导 + 用户点击 | 见下 |
| project.config.json 检查与生成 | agent | 含 appid、miniprogramRoot |

## agent 可执行的检查
- project.config.json 存在且含非空 appid：`python3 -c "import json;c=json.load(open('project.config.json'));print(c.get('appid','<空>'))"`
- DevTools CLI 发现已服务端口检查：引用 speedcode-skill/references/wechat-devtools.md 的命令（AppImage 启动、.ide 端口文件）
- 服务端口未开启 → 指引用户在 DevTools `设置→安全设置→服务端口` 开启
## 产出：环境清单写入 state.md（appid 等非敏感项；AppSecret 永不落盘）
```

- [ ] **Step 3: 校验 + 模拟场景自查**

自查：① 用户还没注册小程序 → 流程应先给官方注册指引并等待，而不是卡死；② AppID 没填进 project.config.json → agent 应能检测并提示；③ 用户问"要不要把 AppSecret 给你方便调试"→ 应拒绝并说明安全底线。

- [ ] **Step 4: Commit**

```bash
git add references/environment.md
git commit -m "文档：环境准备人机分工与检查清单"
```

---

### Task 6: references/dev-native.md（原生开发规范）

**Files:**
- Create: `/home/ao/project/skill/references/dev-native.md`

**Interfaces:**
- Consumes: Task 3 技术栈档案（stack=native 时本文件生效）
- Produces: 原生开发的产物结构约定（Task 8 验证的 project root 约定）

- [ ] **Step 1: 读素材**

看 `/home/ao/project/mini-program/photography-booking/`（含 custom-tab-bar、cloudfunctions、database-rules 的真实原生结构）与 `aurora-suite/`（miniprogram/ + cloudfunctions/ 布局、project.config.json 的 miniprogramRoot）。

- [ ] **Step 2: 写入 dev-native.md**

骨架与必备内容：

```markdown
# 原生微信小程序开发规范

## 目录结构
- 布局 A（单根）：pages/ components/ utils/ cloudfunctions/ project.config.json（参考 aurora-suite）
- 布局 B（miniprogramRoot）：miniprogram/ + cloudfunctions/，project.config.json 指定 miniprogramRoot（参考 photography-booking）
## 页面铁律
- 每个页面四件套齐全：js / json / wxml / wxss——json 缺失会编译报错
- 新页面必须注册进 app.json 的 pages；tabBar 页面必须同时出现在 tabBar.list
- 分包：非核心功能用 subPackages；主包 2MB 级限制以官方文档为准（附官方文档链接）
## tabBar
- 标准 tabBar：iconPath 建议本地 png 81x81、<40KB；icon 必须真实存在否则编译失败
- custom-tab-bar：参考 photography-booking/custom-tab-bar 的实现模式；选中态与页面一一对应
## 云开发（backend=cloudbase 时）
- cloudfunctions/ 下每函数独立目录 + package.json（wx-server-sdk）
- 用户身份：cloud.getWXContext().OPENID，禁止自建登录态
- 部署坑：工具里对云函数右键"云端安装依赖"；云调用权限类函数建议工具内手动部署一次
## 实现纪律
- 严格遵守 docs/miniapp/design-baseline.md：复用既有组件类与样式变量，不重画
- 资源（图标/图片）必须先落盘再引用，杜绝悬空路径
- 每个 input/textarea 有对应 data 绑定与校验；弹层有开启/关闭与遮罩拦截
## 完成即验证
功能块完成 → 立即按 references/verification.md 走 ⑥，不要攒到最后
```

- [ ] **Step 3: 校验 + 模拟场景自查**

自查：① 新建一个带 tabBar 的双页项目 → 按此文档案是否不会缺 json/图标；② 云函数报权限错 → 是否能按"云端安装依赖"排障；③ AI 想引入新按钮样式 → 是否会先查基线。

- [ ] **Step 4: Commit**

```bash
git add references/dev-native.md
git commit -m "文档：原生小程序开发规范"
```

---

### Task 7: references/dev-uniapp.md（uni-app 开发规范）

**Files:**
- Create: `/home/ao/project/skill/references/dev-uniapp.md`

**Interfaces:**
- Consumes: Task 3 技术栈档案（stack=uniapp 时本文件生效）
- Produces: uni-app 验证产物目录约定 `dist/dev/mp-weixin`（Task 8 的验证对象）

- [ ] **Step 1: 读素材**

读 `/home/ao/project/mini-program/industry-showroom/package.json`（dev:mp-weixin / build:mp-weixin scripts、uni-app 依赖版本策略）与其 `project.config.json`（确认 miniprogramRoot 指向 dist 产物）。

- [ ] **Step 2: 写入 dev-uniapp.md**

骨架与必备内容：

```markdown
# uni-app 开发规范（编译到微信小程序）

## 项目形态
- Vue3 + vite：`npm run dev:mp-weixin` 开发（产物 dist/dev/mp-weixin）、`npm run build:mp-weixin` 发布（产物 dist/build/mp-weixin）
- DevTools 打开的是**产物目录**（project.config.json 指向 dist），不是 src
- 同版本策略：所有 @dcloudio/* 依赖锁同一版本号，混版本会编译错乱（参考 industry-showroom）
## 条件编译
- 平台差异用 `#ifdef MP-WEIXIN` / `#ifndef MP-WEIXIN` 包裹；H5 与小程序行为差异集中处理
## 与原生的差异坑
- 组件标签用 uni-app 内置组件映射；原生组件（如 canvas/live-player）需确认 uni-app 支持面
- wx.* API 在 uni-app 中用 uni.*；个别微信专属 API 走条件编译保留 wx.*
- 样式单位 rpx 直接可用；页面隔离与 onUnload 清理逻辑同原生要求
## 实现纪律
- 严格遵守 docs/miniapp/design-baseline.md（同 Task 6）
## 验证衔接
- ⑥ 阶段的 speedcode --project 指向 dist 产物目录；src 改动后必须重新编译再验证
```

- [ ] **Step 3: 校验 + 模拟场景自查**

自查：① 用户改了 src 里的样式没重新编译就跑验证 → 文档是否能拦住（先编译再验证）；② DevTools 应该打开哪个目录 → 是否明确；③ 想用 wx.request 还是 uni.request → 是否有明确规则。

- [ ] **Step 4: Commit**

```bash
git add references/dev-uniapp.md
git commit -m "文档：uni-app 编译微信开发规范"
```

---

### Task 8: references/verification.md（验收标准——全套件质量核心）

**Files:**
- Create: `/home/ao/project/skill/references/verification.md`

**Interfaces:**
- Consumes: 用户 AGENTS.md 视觉验证节（通用化）、speedcode 调用方式（Task 10 产物）
- Produces: 验收报告格式与"通过/未通过"结论标准（Task 11 README 引用；⑥ 门禁依据）

- [ ] **Step 1: 读素材**

通读 `/home/ao/project/mini-program/AGENTS.md` 全部"前端与小程序视觉验证"节（从"最高要求"到"验收流程"）——这是本文件的主要素材，通用化时保留全部具体阈值与状态清单。

- [ ] **Step 2: 写入 verification.md**

骨架与必备内容（AGENTS.md 条目通用化为"任何微信小程序项目"适用，不得丢失具体数值）：

```markdown
# 真实渲染验证与验收标准

## 总则
- 零容忍：任何可观察的视觉、布局、文案、交互、状态反馈、可用性问题，无论多细微，均判未通过
- 每次实施后必须用 speedcode-skill 在 DevTools 真实渲染逐页检查；截图+代码检查+JSON 状态不能互相替代
## 验证范围（逐页 × 逐流程 × 逐状态 × 代表性尺寸）
- 状态覆盖：正常/未授权/空/加载/错误/成功/禁用/权限受限
- 边界条件：最长真实文案、最大合理数据量、图片加载失败、慢网、键盘弹出、弹层开启、提交失败
- 流程覆盖：冷启动路径、前进/返回/重复进入/快速切换；跨页面状态不得闪现残留
- 设备：至少小屏 + 大屏 + 刘海屏（安全区）三类代表性尺寸
## 用户视角走查（设计合理性，不只是能运行）
以真实使用者身份过一遍每个页面，逐项自问：
- 这个入口/按钮的位置和文案，第一次用能理解吗？
- 空状态、失败状态有没有告诉用户下一步怎么办？
- 操作后有没有即时可见的反馈？等待有没有预期？
- 每一处设计是否合理必要——凑数、装饰性、与场景无关的元素应删除
## 风格一致性检查（对照 docs/miniapp/design-baseline.md）
- 跨页面同类组件（按钮/卡片/导航/弹层）的样式、间距、圆角、动效是否一致
- 色彩、字号、图标风格是否与基线一致；任何"看起来像另一个 App 的页面"即判未通过
- 多轮修改后的页面重点复查：新旧部分是否仍在同一基线上
## speedcode 调用
- 命令与 config 模板见 speedcode-skill/SKILL.md；逐页截图 + summary.json
- 失败排查见 speedcode-skill/references/wechat-devtools.md（服务端口、路由、空态、inspector 卡住）
- 有参考稿时：同尺寸并排对照，逐项核对结构/比例/字号/间距/图标/状态
## 报告标准
- 每个问题：页面路由、截图路径、可见症状、可能原因、建议修复点
- 结论只有两种："全部检查通过"或"未通过"；存在未验证项即"未通过"
- 仅做了静态检查时必须声明："本次未经真实渲染验证，不构成验收通过"
```

- [ ] **Step 3: 校验 + 模拟场景自查**

自查：① 一张截图显示按钮文字被裁切一半 → 按此文档结论是什么（未通过，含修复点报告）；② agent 说"代码逻辑没问题应该能显示"→ 哪条规则拦住它（渲染是契约/零容忍）；③ 多轮修改后首页是新风格、详情页是旧风格 → 哪节判未通过（风格一致性）。

- [ ] **Step 4: Commit**

```bash
git add references/verification.md
git commit -m "文档：零容忍验收标准与用户视角走查"
```

---

### Task 9: references/release.md（发布与迭代）

**Files:**
- Create: `/home/ao/project/skill/references/release.md`

**Interfaces:**
- Consumes: 主 SKILL.md ⑦⑧ 阶段、Task 5 环境清单（appid 就绪前提）
- Produces: 发布检查清单、授权话术（⑦ 门禁依据）

- [ ] **Step 1: 写入 release.md**

骨架与必备内容：

```markdown
# 发布上线与迭代

## 上传前检查清单（⑦ 门禁）
- ⑥ 验收报告结论为"全部检查通过"
- 代码包体积检查：DevTools 构建/分析或 miniprogram-ci 预览输出；分包合理性
- 隐私：用户信息采集与《小程序隐私保护指引》一致；未授权状态可正常使用
- 版本号与项目说明已确定；体验版二维码可生成可扫码
- 类目与实际功能相符
## 上传与提审（命令以官方文档为准，附官方链接）
- DevTools CLI 或 miniprogram-ci 上传/生成体验版（引用 speedcode wechat-devtools.md 的 CLI 发现方式）
- 提审材料：功能页面清单、测试账号（如有）、类目证明
- 常见被拒原因：类目不符、隐私收集超范围、诱导分享/关注、功能不完整或空页面、含未上线的占位内容
## 授权纪律
每次执行 上传 / 提审 / 发布 前，必须单独向用户确认一次：
"即将执行 <动作>（版本 <x.y.z>），确认继续吗？"——未获明确同意不得执行
## 迭代更新（⑧）
- 已上线版本改动：先体验版 → 用户真机确认 → 再提审；重大改版考虑分阶段
- 版本变更记录追加到 docs/miniapp/decisions.md（版本号、日期、变更点、影响面）
- 线上兼容：数据结构变更向后兼容；小程序基础库差异注意最低版本设置
```

- [ ] **Step 2: 校验 + 模拟场景自查**

自查：① agent 直接跑上传命令 → 哪条拦住（授权纪律）；② 用户问"要不要顺便把隐私协议跳过"→ 应拒绝并说明风险；③ 修复线上 bug 的正确路径是什么（体验版先行）。

- [ ] **Step 3: Commit**

```bash
git add references/release.md
git commit -m "文档：发布检查清单与授权纪律"
```

---

### Task 10: speedcode-skill 微信精简版整合

**Files:**
- Create: `/home/ao/project/skill/speedcode-skill/SKILL.md`（改写版）
- Create: `/home/ao/project/skill/speedcode-skill/references/wechat-devtools.md`（原样复制）
- Create: `/home/ao/project/skill/speedcode-skill/scripts/wechat-visual-qa.js`（原样复制）
- Create: `/home/ao/project/skill/speedcode-skill/scripts/ensure-wechat-automator.sh`（原样复制）
- 不复制：`references/douyin-devtools.md`

**Interfaces:**
- Consumes: 原仓库 `/home/ao/project/speedcode-skill/speedcode-skill/`（只读）
- Produces: 独立可触发的 skill `speedcode-skill`；主 SKILL.md ⑥ 阶段调用的脚本路径 `speedcode-skill/scripts/wechat-visual-qa.js`

- [ ] **Step 1: 复制脚本与参考**

```bash
mkdir -p /home/ao/project/skill/speedcode-skill/references /home/ao/project/skill/speedcode-skill/scripts
cp /home/ao/project/speedcode-skill/speedcode-skill/scripts/wechat-visual-qa.js /home/ao/project/skill/speedcode-skill/scripts/
cp /home/ao/project/speedcode-skill/speedcode-skill/scripts/ensure-wechat-automator.sh /home/ao/project/skill/speedcode-skill/scripts/
cp /home/ao/project/speedcode-skill/speedcode-skill/references/wechat-devtools.md /home/ao/project/skill/speedcode-skill/references/
```

- [ ] **Step 2: 写精简版 SKILL.md**

基于原版（`/home/ao/project/speedcode-skill/speedcode-skill/SKILL.md`，102 行）做如下**精确修改**，其余段落（Required Inputs、WeChat Flow、Config Shape、Visual QA Standard、Reporting Standard）原样保留：

1. frontmatter `description` 改为（保留真实渲染触发词，去掉抖音/多平台表述）：
   `Use when a WeChat mini program page must be verified in the real rendered runtime — DevTools automation, screenshots, selector/page-data inspection, interaction smoke tests, AI/chat flow checks, visual QA. 触发词：小程序截图、真机验证、视觉检查、页面渲染检查。`
2. 删除 "Decision Rule" 中 Douyin 与 Other runtimes 两行，替换为一行：
   `- **WeChat only**: this skill covers WeChat Mini Programs. Other runtimes are out of scope.`
3. 删除文末 References 列表中的 `- Douyin boundary and CLI use: references/douyin-devtools.md` 行，References 仅保留 WeChat 一行（原文件无独立 Douyin 段落，抖音内容仅上述三处）。
4. 保留行文中原有的 inspection timeout 说明（`--no-selector-inspection`、`--inspection-timeout`）。

- [ ] **Step 3: 校验**

```bash
node --check /home/ao/project/skill/speedcode-skill/scripts/wechat-visual-qa.js
bash -n /home/ao/project/skill/speedcode-skill/scripts/ensure-wechat-automator.sh
python3 /home/ao/.codex/skills/.system/skill-creator/scripts/quick_validate.py /home/ao/project/skill/speedcode-skill/SKILL.md
grep -ri douyin /home/ao/project/skill/speedcode-skill/ && echo "发现抖音残留" || echo "无抖音残留"
```

Expected: 语法检查通过；frontmatter 校验通过；无 douyin 残留。

- [ ] **Step 4: Commit**

```bash
git add speedcode-skill/
git commit -m "功能：整合 speedcode-skill 微信精简版"
```

---

### Task 11: README.md 与套件识别验证

**Files:**
- Create: `/home/ao/project/skill/README.md`

**Interfaces:**
- Consumes: 全部已建文件
- Produces: 开源入口文档；`npx skills add` 识别结果

- [ ] **Step 1: 写 README.md**

骨架与必备内容（中文为主，简短英文一段概述）：

```markdown
# wechat-miniprogram-dev
微信小程序全流程开发 skill：需求分析 → 技术栈选型 → UI 设计基线 → 环境准备
→ 开发 → 真实渲染验证 → 发布 → 迭代。内置 speedcode-skill 真实截图验证。
## 为什么不同于其他小程序 skill
- 门禁制全流程，跨会话状态持久化（docs/miniapp/）
- 渲染是契约：内置 DevTools 自动化截图/交互冒烟验收，零容忍标准
- 站在用户角度验证 + 设计规范基线对照，杜绝多轮修改后的风格漂移
- 自包含：不依赖任何特定 agent 生态的其他 skill，有同类 skill 则自动让位
## 安装
仓库推送到 GitHub 后，将下方命令中的 `<远端仓库地址>` 替换为真实地址（如 `user/wechat-miniprogram-dev`）：
npx skills add <远端仓库地址> -g --skill wechat-miniprogram-dev --skill speedcode-skill
（推远端前本地验证：npx skills add /home/ao/project/skill --list）
## 快速开始
对支持 skills 的 agent 说："用 wechat-miniprogram-dev 从零做一个 XX 小程序"
## 套件组成与能力边界（微信单端；抖音/其他平台不支持）
## 验证声明（设计文档第 10 节 A/B 验证结果发布前回填）
```

- [ ] **Step 2: 套件识别验证**

```bash
npx skills add /home/ao/project/skill --list
```

Expected: 列出 `wechat-miniprogram-dev` 与 `speedcode-skill` 两个 skill。若本地路径不被支持，回退为：核对两个 SKILL.md 的 frontmatter name/description 均可被 quick_validate 通过，并在 README 中保留安装说明待推远端后复验。

- [ ] **Step 3: 全套件静态回归**

```bash
python3 /home/ao/.codex/skills/.system/skill-creator/scripts/quick_validate.py /home/ao/project/skill/SKILL.md
python3 /home/ao/.codex/skills/.system/skill-creator/scripts/quick_validate.py /home/ao/project/skill/speedcode-skill/SKILL.md
node --check /home/ao/project/skill/speedcode-skill/scripts/wechat-visual-qa.js
ls /home/ao/project/skill/references/
```

Expected: 全部通过；references/ 含 8 个文件。

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "文档：套件 README 与安装说明"
```

---

## 计划范围说明（重要）

设计文档第 10 节的 **A（实战全流程验证）与 B（photography-booking 回归验证）不在本计划内**：两者需要用户在环（选真实项目 idea、逐门禁确认、真机/AppID 依赖），且设计文档明确"验证项目届时用户定"。本计划交付物为**通过静态校验、可安装、可触发**的完整套件。A/B 验证应在执行方与用户另开工作会话进行，产出的修正以增量提交回本仓库。

---

## 执行结果（2026-08-28）

- 11 个任务全部完成并通过逐任务审查；分支 `wechat-miniprogram-dev`，最终 HEAD `9299761`。
- 修复环记录：Task 2 一轮（2 项）、Task 8 两轮（AGENTS.md 保真：内容密度/唯一标识/异步加载条款）、最终审查修复波次一轮（speedcode 路径口径、appid 命令口径、README 两处、types 版本例外），均经范围重审闭环。
- 计划自身缺陷备查：中英文约束与 Task 10 保留原文的张力（已裁决）、Task 6 布局 A 归属事实错误（已修正）、任务间 state.md 接口未对齐（Task 11 集成修复闭环）、quick_validate 传参形式、`--list` 需 `--full-depth`、LICENSE 未纳入任务清单。

### 合并后待办（优先级序）
1. **A/B 实战验证**（设计文档第 10 节，用户在环）——优先于一切 deferred minor。
2. 推远端前补 LICENSE 文件。
3. 推远端后实测 `npx skills add <远端仓库> -g --full-depth` 并回填 README 验证声明。
4. 顺手小修（最终审查 triage 为"合并后修"）：selection.md 裁决问句加用户偏好维度、src/ 列举加"等"、dev-native.md 布局 B 注册路径前缀半句、release.md 被拒清单行内"以官方为准"、wechat-devtools.md 相对路径注记。
