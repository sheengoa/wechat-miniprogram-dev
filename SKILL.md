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
    - 验证产物目录: native 为项目根；uniapp 为 dist/dev|build/mp-weixin（② 选型后回填）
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
