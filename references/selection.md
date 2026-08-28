# 技术栈选型

本文件是主 SKILL.md ② 技术栈选型阶段的详细指引。任务：按决策树选出栈，产出技术栈档案，经用户确认后写入 `docs/miniapp/state.md`。过门条件：**用户确认选型**。

## 选型决策树

### 前端：原生 vs uni-app（编译到 mp-weixin）

先判 uni-app 条件，再判原生条件；两边都不命中 → 默认原生（见"默认值"）。

- 满足任一 → 考虑 uni-app：
  - 需要 H5 网页版同构（一套代码同时出小程序与网页）；
  - 内容展示型为主（图文、列表、详情，交互轻）；
  - 团队/AI 熟悉 Vue3（uni-app 基于 Vue3 + Vite，页面用 `.vue` 写）；
  - 预期未来多端。
- 满足任一 → 选原生：
  - 追求最小包体与最佳原生组件兼容（无编译层，源码即产物）；
  - 重交互/游戏化页面（复杂动画、手势、canvas，编译层容易踩坑）；
  - 只用微信单端（多端能力用不上，编译层是纯负担）；
  - 需要 custom-tab-bar 等深度原生特性。
- 双端（微信+抖音）需求 → 本 skill 当前专注微信，明确告知用户双端工程化不在覆盖范围：不承诺、不给出"以后可以顺便出"的模糊说法。若用户坚持双端，建议按两个独立工程分别推进，本 skill 只负责微信端；是否引入其他多端方案由用户自行决策。

**默认值**：两条分支都不命中时选 `native`——依赖最少、验证链路最短（改完即编译，无需构建步骤）。

**冲突裁决**：两类条件同时命中时，只问用户一个问题："需要 H5 网页版或未来多端吗？"答"是"→ `uniapp`；答"否/不确定"→ `native`。

**backend 与 stack 正交**：uni-app 工程同样可配微信云开发（真实样本中，uni-app 项目的根 `project.config.json` 同时写了 `miniprogramRoot: "dist/build/mp-weixin/"` 与 `cloudfunctionRoot: "cloudfunctions/"`）。两类栈 × 两种后端可自由组合。

### 后端：cloudbase vs custom

- 微信云开发（cloudfunctions）→ 默认推荐：
  - 无服务器运维（不买服务器、不管部署与扩缩容）；
  - openid 免登录（云函数内 `cloud.getWXContext()` 直接拿用户身份，无需自建会话）；
  - 云数据库/云存储/云调用一体化。
  - 真实形态：项目根 `cloudfunctions/` 下每个函数一个目录（如 `login/`、`pay/`、`createBooking/`、`adminApi/`），配套 `database-rules/` 管集合权限。
- 自建后端（custom）→ 满足任一：
  - 已有后端系统要复用（账号、订单、商品数据都在既有系统里）；
  - 复杂业务逻辑必须在服务端（强事务、多系统编排）；
  - 接口需被微信生态之外复用（App、网站、第三方调用同一套 API）。

### 两类栈的真实形态

选型时要对两条验证链路的差异心里有数，这直接影响后面 ⑤⑥ 的做法。

原生（参考样本 `aurora-suite/`、`photography-booking/`）：

- 根目录：`project.config.json`（含 appid）、`miniprogram/`（`app.js`/`app.json`/`app.wxss`/`pages/`/`components/`/`styles/`/`utils/`/`custom-tab-bar/`/`sitemap.json`）、`cloudfunctions/`、`database-rules/`。
- 验证产物目录 = 项目根：微信开发者工具直接打开项目根，保存即编译，无构建步骤。

uni-app（参考样本 `industry-showroom/`）：

- 根目录 `package.json`：`@dcloudio/*` 依赖族 + `vue` + `vite`；脚本 `dev:mp-weixin`（`uni -p mp-weixin`）、`build:mp-weixin`（`uni build -p mp-weixin`），可另出 `dev:h5`/`build:h5`。
- 源码在 `src/`（`App.vue`、`main.js`、`manifest.json`、`pages.json`、`pages/`、`components/`、`static/`、`uni.scss`）——注意 `pages.json`/`manifest.json` 取代了原生的 `app.json`/`project.config.json` 的大部分职责。
- 构建产物在 `dist/dev/mp-weixin`（开发）与 `dist/build/mp-weixin`（生产）；根 `project.config.json` 的 `miniprogramRoot` 指向产物目录。
- 验证产物目录 = `dist/dev/mp-weixin`（日常开发验证）或 `dist/build/mp-weixin`（发布前）：**必须先构建再验证，开发者工具打开的是产物而非 `src/`**。

## 技术栈档案（写入 docs/miniapp/state.md）

字段定义（字段名是 ⑤⑥⑦ 环节的读取接口，不可改动）：

| 字段 | 取值 | 说明 |
|---|---|---|
| stack | `native` \| `uniapp` | 前端栈 |
| backend | `cloudbase` \| `custom` | 后端形态 |
| appid | `wxXXXXXX` | 小程序 AppID；② 阶段未知时先占位，④ 环境准备阶段核实回填 |
| pages | 数组，如 `["pages/index/index", "pages/booking/booking"]` | ③ UI 设计确定页面清单后回填 |
| 验证产物目录 | native → 项目根；uniapp → `dist/dev/mp-weixin`（日常）或 `dist/build/mp-weixin`（发布前） | ⑥ 真实渲染验证时开发者工具/截图的对象 |
| 设计规范基线 | `docs/miniapp/design-baseline.md` 的路径 | ③ 产生后回填 |

写入模板（与主 SKILL.md 的 state.md 模板字段一致，含本阶段新增的"验证产物目录"）：

    # 项目状态
    ## 当前进度
    - 当前阶段：② 技术栈选型
    - 门禁记录：① 已过（2026-08-28 用户确认）
    ## 技术栈档案
    - stack: native | uniapp
    - backend: cloudbase | custom
    - appid: wxXXXXXX
    - pages: []
    - 验证产物目录: 项目根（native）或 dist/dev|build/mp-weixin（uniapp）
    - 设计规范基线: docs/miniapp/design-baseline.md 的路径（③ 产生后回填）

本阶段只填 stack、backend、验证产物目录（appid 占位）；pages 与设计规范基线留给 ③ 回填。选型理由与放弃项同步记入 `docs/miniapp/decisions.md`。

## 选型产出与确认话术

向用户呈现四件套，然后**等待确认**，确认后才写 state.md 并进入 ③：

1. 推荐栈（stack + backend）+ 理由（逐条对应用户需求）；
2. 放弃项（未选的栈）+ 放弃理由；
3. 该选择带来的验证链路差异（native 改完即验；uniapp 每次验证前先构建，工具打开的是 dist 产物）；
4. 超范围声明（用户提到 H5 同构、多端、抖音时的边界说明：H5 同构属 uni-app 能力范围可支持；抖音/双端工程化不在覆盖范围）。

话术示例：

> 推荐方案：uni-app（Vue3）+ 微信云开发。理由：你需要同时出 H5 官网，uni-app 一套代码可编译到 mp-weixin 与 H5；云开发免运维，云函数内 openid 免登录。
> 放弃原生：单端体验与包体最优，但 H5 要另起一套工程，成本翻倍。
> 链路差异：uni-app 每次验证前需先构建，验证对象是 `dist/dev/mp-weixin` 产物而非 `src/` 源码。
> 确认后我把技术栈档案写入 `docs/miniapp/state.md`，进入 UI 设计确认。

过门判定：用户回复明确肯定语义（"确认""就这样""OK"等）才算过；用户提出调整 → 回到决策树重判，更新推荐后再次请求确认。未过门不写入档案字段、不进入 ③。
