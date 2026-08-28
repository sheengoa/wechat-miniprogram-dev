# wechat-miniprogram-dev

微信小程序全流程开发 skill：需求分析 → 技术栈选型 → UI 设计基线 → 环境准备
→ 开发 → 真实渲染验证 → 发布 → 迭代。内置 speedcode-skill 真实截图验证。

> An end-to-end agent skill for WeChat Mini Program development: it walks a one-line
> idea through requirement analysis, tech-stack selection (native vs uni-app), UI
> design baseline, environment setup, implementation, real rendered verification
> with automated DevTools screenshots, release, and iteration — with per-stage
> gates and cross-session state persistence.

## 为什么不同于其他小程序 skill

- **门禁制全流程**：每个阶段有明确过门条件，未过不放行；状态持久化到目标项目的 `docs/miniapp/`，跨会话可恢复，不重复已过的门禁。
- **渲染是契约**：内置微信开发者工具自动化截图与交互冒烟验收，一切 UI/交互结论以真实渲染截图为准，代码检查不能替代；零容忍标准。
- **站在用户角度验证**：用户视角走查 + 设计规范基线对照，杜绝东拼西凑和多轮修改导致的风格漂移。
- **自包含**：不依赖任何特定 agent 生态的其他 skill；环境中若有需求分析、前端设计、TDD 等同类 skill，则按优先级规则自动让位（有则让位、无则自带、缺失要声明）。

## 安装

仓库推送到 GitHub 后，将下方命令中的 `<远端仓库地址>` 替换为真实地址（如 `user/wechat-miniprogram-dev`）：

```bash
npx skills add <远端仓库地址> -g --full-depth --skill wechat-miniprogram-dev --skill speedcode-skill
```

（推远端前本地验证：`npx skills add <本仓库路径> --list --full-depth`。
`--full-depth` 必需：仓库根已有 SKILL.md 时，浅层扫描只识别 `wechat-miniprogram-dev`，
会遮蔽嵌套的 `speedcode-skill/`，加该参数才能同时发现两者。）

## 快速开始

对支持 skills 的 agent 说："**用 wechat-miniprogram-dev 从零做一个 XX 小程序**"。

- 新项目自动走全流程 ①→⑧；已有项目会先读 `docs/miniapp/state.md` 恢复进度，从上次阶段继续。
- 小改动/修 bug 直达开发与验证；只发布走 ⑦ 检查清单；只做截图检查直接用 `speedcode-skill/`。

## 套件组成与能力边界

**能力边界：微信小程序单端。** 抖音/支付宝/百度等其他小程序平台不支持；上传、提审、发布等对外不可逆动作每次都需用户单独明确授权。

| 组成 | 说明 |
|---|---|
| `SKILL.md` | 主流程：8 阶段门禁、state.md 模板、任务路由 |
| `references/selection.md` | ② 技术栈选型：native vs uni-app 决策树、技术栈档案 |
| `references/design.md` | ③ UI 设计确认：线框/低保真/高保真，设计规范基线产出 |
| `references/environment.md` | ④ 环境准备：AppID、DevTools、CLI 服务端口检查 |
| `references/dev-native.md` | ⑤ 原生小程序开发规范（真实样本 aurora-suite 布局） |
| `references/dev-uniapp.md` | ⑤ uni-app 开发规范：编译命令与产物目录铁律 |
| `references/verification.md` | ⑥ 真实渲染验证：逐页逐流程逐尺寸验收、零容忍标准 |
| `references/release.md` | ⑦⑧ 发布与迭代：上传前检查清单、版本记录、授权纪律 |
| `references/coexist.md` | 与其他 skill 共存的优先级规则 |
| `speedcode-skill/` | 独立子 skill：DevTools 自动化截图、选择器/页面数据检查、交互与 AI 流程冒烟 |
| `speedcode-skill/scripts/wechat-visual-qa.js` | 截图/检查主脚本（`node --check` 校验通过） |
| `speedcode-skill/scripts/ensure-wechat-automator.sh` | automator 环境准备 |
| `speedcode-skill/references/wechat-devtools.md` | 微信开发者工具适配细节 |

## 验证声明

本套件交付时已通过静态校验：两个 SKILL.md frontmatter 均通过 quick_validate，主脚本通过 `node --check`。本地已用 `--list --full-depth` 验证两个 skill 均可被识别；`npx skills add <远端仓库> -g --full-depth` 的真实安装待推远端后复验。

设计文档第 10 节的 **A（实战全流程验证）与 B（photography-booking 回归验证）尚未执行**——两者需用户在环（真实项目 idea、逐门禁确认、真机/AppID 依赖），应在独立工作会话进行，产出修正以增量提交回本仓库。A/B 验证结果发布前回填至此。
