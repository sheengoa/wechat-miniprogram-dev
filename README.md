# wechat-miniprogram-dev

微信小程序全流程开发 skill：需求分析 → 技术栈选型 → UI 设计基线 → 环境准备
→ 开发 → 真实渲染验证 → 发布 → 迭代。内置微信开发者工具自动化截图验证。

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

仓库推送到 GitHub 后，将下方命令中的 `<远端仓库地址>` 替换为真实地址：

```bash
npx skills add <远端仓库地址> -g --skill wechat-miniprogram-dev
```

## 快速开始

对支持 skills 的 agent 说："**用 wechat-miniprogram-dev 从零做一个 XX 小程序**"。

- 新项目自动走全流程 ①→⑧；已有项目会先读 `docs/miniapp/state.md` 恢复进度，从上次阶段继续。
- 小改动/修 bug 直达开发与验证；只发布走 ⑦ 检查清单；只做截图检查直接调用 `scripts/` 下的脚本。

## 套件组成与能力边界

**能力边界：微信小程序单端。** 抖音/支付宝/百度等其他小程序平台不支持；上传、提审、发布等对外不可逆动作每次都需用户单独明确授权。**自动化验证链路当前仅在 Linux（AppImage 版微信开发者工具）上验证过**，macOS/Windows 的 CLI 路径、配置目录与启动参数不同，脚本未适配；工具路径可用环境变量 `WECHAT_DEVTOOLS_APPIMAGE` / `WECHAT_DEVTOOLS_CLI` 覆盖，其他平台使用前需自行验证。

| 组成 | 说明 |
|---|---|
| `SKILL.md` | 主流程：8 阶段门禁、state.md 模板、任务路由、真机验证自动化 |
| `references/selection.md` | ② 技术栈选型：native vs uni-app 决策树、技术栈档案 |
| `references/design.md` | ③ UI 设计确认：线框/低保真/高保真，设计规范基线产出 |
| `references/environment.md` | ④ 环境准备：AppID、DevTools、CLI 服务端口检查 |
| `references/dev-native.md` | ⑤ 原生小程序开发规范（真实样本 aurora-suite 布局） |
| `references/dev-uniapp.md` | ⑤ uni-app 开发规范：编译命令与产物目录铁律 |
| `references/verification.md` | ⑥ 真实渲染验证：逐页逐流程逐尺寸验收、零容忍标准 |
| `references/release.md` | ⑦⑧ 发布与迭代：上传前检查清单、版本记录、授权纪律 |
| `references/coexist.md` | 与其他 skill 共存的优先级规则 |
| `references/wechat-devtools.md` | 微信开发者工具 Linux/AppImage 适配细节与故障排查 |
| `scripts/wechat-visual-qa.js` | 截图/检查主脚本（`node --check` 校验通过） |
| `scripts/wechat-devtools-session.sh` | 自动化会话引导：清理→启动→编译→探针就绪 |
| `scripts/ensure-wechat-automator.sh` | automator 环境准备 |
