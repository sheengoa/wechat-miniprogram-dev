# 微信小程序全流程开发 skill 设计文档

> **注意**：本文档为历史设计记录。speedcode-skill 已合并入主 SKILL.md，文中 `speedcode-skill/` 路径已过时，以当前 `SKILL.md` 和 `scripts/` 目录为准。

日期：2026-08-28
状态：已与用户逐节确认
仓库：`/home/ao/project/skill`（本仓库）

## 1. 背景与目标

用户已有一个专注于真实渲染验证的 skill（`/home/ao/project/speedcode-skill`，微信 DevTools + miniprogram-automator 截图/元素检查/交互冒烟），希望将其整合进一个新的**微信小程序全流程开发 skill**：从一句话需求到发布上线，全流程有指引、有门禁、有真实验证。

定位：**先为自己设计、结构上开源友好**。目标用户首先是用户本人（技术栈不固定、代码主要由 AI 编写的独立开发者），同时计划开源发布。

## 2. 调研结论

对 GitHub 上主要小程序开发 skill 的调研：

| 来源 | 定位 | 借鉴点 | 不采纳点 |
|---|---|---|---|
| [NocodeMrLi/mini-program-engineering-skill-suite](https://github.com/NocodeMrLi/mini-program-engineering-skill-suite) | 9 模块工程方法论套件 | 证据优先理念、门禁纪律、"外部动作独立授权" | 套件式架构（阶段靠 skill 独立触发，流程状态感弱）；纯规则无脚本 |
| [niuhuoshan/launch-wechat-miniprogram](https://github.com/niuhuoshan/launch-wechat-miniprogram) | 面向小白的四阶段单 skill | 阶段门禁、状态持久化（docs/miniapp/）、产物校验脚本、人机分工 | 无真渲染验证；部分状态文件过重 |
| [TencentCloudBase/skills (miniprogram-development)](https://github.com/TencentCloudBase/skills) | 腾讯官方规则+参考 | 项目结构规范、页面配置规范、CLI 命令 | 强绑定 CloudBase |
| 用户 AGENTS.md（`/home/ao/project/mini-program/AGENTS.md`） | 实战验收纪律 | **视觉验证零容忍标准（最大金矿）**、设计讨论分级确认流程、44px 热区等具体规则 | — |
| 用户 speedcode-skill | 真实渲染验证 | 全部（脚本与 QA 标准） | 抖音部分（本次砍掉） |

关键洞察：现有开源 skill 几乎都是"给 agent 立规矩的文档"，都不能真正看见小程序运行的样子；speedcode 的真渲染验证是最稀缺能力，组合价值明确。

## 3. 范围

**范围内：**
- 微信小程序（原生）全流程；uni-app（编译到 mp-weixin）作为可选技术栈
- 8 个阶段：需求分析 → 技术栈选型 → UI 设计确认 → 环境准备 → 开发实现 → 真实渲染验证 → 发布上线 → 迭代更新
- 状态持久化与快捷路径
- 与既有 skill（superpowers 等）的共存优先级规则

**范围外（明确不做）：**
- 抖音及其他小程序平台（用户原 speedcode-skill 仓库不动，保留其抖音能力）
- Taro 等其他跨端框架（待真实需求出现）
- 需求分析/UI 设计的深度方法论（有同类 skill 则让位，见共存规则）

## 4. 架构（已选方案三）

单主 skill + 分阶段 references + speedcode 并列整合。

```
/home/ao/project/skill/
├── README.md              # 安装、快速开始、能力边界、验证声明
├── SKILL.md               # 主 skill：8 阶段编排+门禁+快捷路径+状态文件规则（<200 行）
├── references/
│   ├── selection.md       # ② 技术栈选型
│   ├── design.md          # ③ UI 设计确认 + 小程序 UI 适配
│   ├── environment.md     # ④ 环境准备
│   ├── dev-native.md      # ⑤ 原生开发规范
│   ├── dev-uniapp.md      # ⑤ uni-app 开发规范
│   ├── verification.md    # ⑥ 验收标准
│   ├── release.md         # ⑦⑧ 发布与迭代
│   └── coexist.md         # 与其他 skill 的优先级规则
├── speedcode-skill/       # 微信精简版（独立 SKILL.md + 脚本）
└── docs/superpowers/specs/# 设计文档与验证记录
```

选型理由：全流程的命门是"门禁和状态感"，必须由主 skill 编排（而非 skill 触发机制）掌控；细节按需加载控制 token；用户既有仓库模式支持多 skill 结构。

## 5. 全流程阶段与门禁

```
① 需求分析 → ② 技术栈选型 → ③ UI设计确认 → ④ 环境准备
     → ⑤ 开发实现 ⇄ ⑥ 真实渲染验证 → ⑦ 发布上线 → ⑧ 迭代更新
```

| 阶段 | 产出 | 过门条件 |
|---|---|---|
| ① 需求分析 | 产品规格（MVP 范围、用户流程、验收标准） | 用户确认需求复述无偏差 |
| ② 技术栈选型 | 技术栈档案（栈+后端+理由） | 用户确认选型 |
| ③ UI设计确认 | 可视化方案（线框/低保真/高保真，按需）+ **设计规范基线**（色彩/字号/间距/组件样式清单） | 用户确认方案 |
| ④ 环境准备 | 环境清单 | AppID 就绪；注册/备案等敏感操作用户在官方平台做，skill 只给步骤和检查清单 |
| ⑤ 开发实现 | 功能代码 | 每个功能块完成即进 ⑥；实现与后续修改必须在 ③ 设计规范基线上演进（复用组件与既有样式，不每次重画） |
| ⑥ 真实渲染验证 | 截图+summary+验收报告 | 调 speedcode 微信版截图检查，零容忍验收；不过门就修，修完重跑。附加两项专项检查：**用户视角走查**（以真实使用者身份走流程，每处设计须合理可用，而非仅能运行）与**风格一致性检查**（对照 ③ 设计规范基线，杜绝东拼西凑、来回修改导致的风格漂移与 UI 不规范） |
| ⑦ 发布上线 | 上传/提审产物 | 发布检查清单过；上传/提审/发布每次单独请求用户授权 |
| ⑧ 迭代更新 | 版本变更记录 | 已上线版本变更流程 |

**快捷路径：**
- 小改动/修 bug/单页调整 → 直达 ⑤⑥（改完必须过 ⑥ 验证）
- 只发布 → 直达 ⑦ 检查清单
- 已有项目继续开发 → 从状态文件恢复进度，不重复已过的门禁

**状态持久化：** 目标项目内维护 `docs/miniapp/`：`state.md`（当前阶段、技术栈档案、门禁状态）+ `decisions.md`（关键决策）。新会话先读它，接着上次走。

**技术栈选型（②）：** 决策树判断原生微信 vs uni-app（编译到微信）；后端判断微信云开发 vs 自建。结果写入技术栈档案，⑤⑥ 按档案加载对应 references 与验证方式。选型原则从用户 6 个真实项目形态反推。

## 6. references 内容来源

| 文件 | 核心内容 | 素材来源 |
|---|---|---|
| selection.md | 原生 vs uni-app 决策树、云开发 vs 自建、技术栈档案模板 | 用户 6 个真实项目形态反推 |
| design.md | 可视化方案分级确认、**设计规范基线产出**（色彩/字号/间距/组件样式清单，作为 ⑤⑥ 的演进基准）、小程序 UI 适配规则（胶囊对齐、safe area、44px 热区、rpx）、组件库选型（WeUI/TDesign/Vant 映射） | 用户 AGENTS.md 设计讨论 + niuhuoshan ui-adapter |
| environment.md | AppID 注册、工具安装、CLI 端口开启、备案、类目；人机分工清单 | niuhuoshan 环境阶段 + 腾讯官方 CLI 命令 + speedcode wechat-devtools.md |
| dev-native.md | 项目结构、页面四件套、tabBar、分包、云函数、常见坑 | 腾讯官方 skill 结构规范 + aurora-suite/photography-booking 实战模式 |
| dev-uniapp.md | 编译到 mp-weixin、dist 产物、条件编译、与原生差异坑 | 用户 industry-showroom 实战 |
| verification.md | 零容忍验收标准：逐页逐流程逐尺寸截图、并排对照参考稿、边界条件、结论只有"通过/未通过"；**用户视角走查**（每处设计合理、可用、符合真实使用场景）与**风格一致性检查**（对照设计规范基线，防拼凑与风格漂移） | 用户 AGENTS.md 视觉验证章节（通用化）+ speedcode QA Standard + 用户补充要求 |
| release.md | miniprogram-ci/CLI 上传、体验版、提审材料、常见被拒原因、隐私协议、版本迭代 | niuhuoshan 发布阶段 + 腾讯官方 |
| coexist.md | 共存优先级规则（见第 7 节） | 新写 |

## 7. 共存规则（coexist.md）

统一模式："**有则让位，无则自带，缺失要声明**"：

- 有 brainstorming/需求类 skill → ① 优先用之；没有 → 用内置轻量需求确认模板
- 有 frontend-design/设计类 skill → ③ 优先用之；没有 → 用内置线框/低保真/高保真分级流程
- 有 TDD/测试类 skill → ⑤ 配合使用；没有 → 内置冒烟验证
- speedcode 缺失（无微信开发者工具等）→ 允许只做静态检查，但必须声明"未经真实渲染验证，不构成验收通过"

skill 间不硬依赖：skill 必须自包含，可独立完成全流程。

## 8. speedcode-skill 整合

- 并入套件仓库，保持独立 SKILL.md、可单独安装触发
- 精简为微信专用：删 `references/douyin-devtools.md` 及 SKILL.md 中 tma CLI（抖音）相关段落；脚本（`wechat-visual-qa.js`、`ensure-wechat-automator.sh`）与 `references/wechat-devtools.md` 原样保留
- 主 skill ⑥ 阶段写明调用方式（同仓库路径引用；若用户单独安装了 speedcode 则直接用）
- 原仓库 `/home/ao/project/speedcode-skill` 完全不动

## 9. 命名与触发分工

- 主 skill 名：`wechat-miniprogram-dev`
- 触发分工：主 skill 管"开发流程"类触发（开发/新建/选型/发布小程序）；speedcode 管"截图/视觉检查"类触发，避免争抢同一任务

## 10. 验证计划

**A. 实战全流程验证（主验证）**：skill 完成后选一个真实微信小程序 idea（届时用户定），从一句话需求走到上传体验版（提审/发布等不可逆动作到体验版为止）。记录缺指引、门禁失效、未被使用的文档，回头修 skill。

**B. 现有项目回归验证**：拿 photography-booking 虚构新功能需求，跑 ①③⑤⑥，检验产出是否对齐用户 AGENTS.md 验收标准（验证通用化未丢精华）。

**C. 静态自检（每次改动后）**：quick_validate.py 校验 SKILL.md 格式；`node --check` 校验脚本；`npx skills add --list` 确认识别套件内所有 skill。

## 11. 实施顺序概要

1. 仓库骨架 + 主 SKILL.md
2. 逐个写 references（每个写完用模拟场景自查）
3. 并入 speedcode 微信精简版
4. 静态校验（C）
5. 实战验证 A → 修正
6. 回归验证 B → 修正
7. README 收尾，具备开源发布条件

## 12. 风险与依赖

- 验证 A/B 需要微信开发者工具与 AppID（用户环境已有，speedcode 已在此环境验证过可行性）
- 提审环节依赖微信审核政策，release.md 内容需标注"以官方文档为准"并给出官方链接
- 主 SKILL.md 若超 200 行，应把内容下沉到 references 而非压缩表述
