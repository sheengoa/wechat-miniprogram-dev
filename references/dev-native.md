# 原生微信小程序开发规范

本文件是主 SKILL.md ⑤ 开发实现阶段的详细指引之一，仅在技术栈档案 `stack: native` 时生效；`backend` 字段只决定"云开发"一节是否执行。动手前先确认 `docs/miniapp/state.md` 的技术栈档案与 `docs/miniapp/design-baseline.md`（③ 产出）已就绪，实现全程在基线上演进。

## ⚠️ 开发前强制检查（每次动手前必须执行）

**修改任何 UI 相关代码前，必须先完成以下步骤：**

1. 读取 `docs/miniapp/design-baseline.md`，确认当前要修改的组件/样式在基线中的定义（色彩、字号、间距、组件状态）。
2. 在项目代码中搜索是否已有可复用的组件或样式变量（搜索组件名、class 名、CSS 变量名）。
3. 如果基线中有定义 → **必须复用，不得重画**。如果代码中没有 → 先创建可复用的组件/变量，再在页面中引用。
4. 如果基线中没有定义 → 先补入基线（更新 `design-baseline.md`），再开发。
5. 完成后在代码注释中标注"复用自 design-baseline"，方便 ⑥ 验证时核对。

**例外——存量项目基线缺失**（首次经 SKILL.md 第零步快捷路径接入、未走过 ③）：不强制先补基线。以既有代码风格为准，不引入新样式值；确需新值时从既有代码提取并记入 `decisions.md`，同时把"基线缺失"记入 `state.md`。此状态下 ⑥ 的基线对照按 references/verification.md 的降级口径执行（仅跨页面一致性对照）。继续开发新功能时，建议先从既有代码提取色彩/字号/间距补建最小基线，经用户确认后恢复正常流程。

## 目录结构

原生工程有两种合法布局，新建项目时二选一，写进 `project.config.json` 后不要中途更换：

| 布局 | 形态 | 适用 |
|---|---|---|
| 布局 A（单根） | 源码直接放项目根：`app.js` / `app.json` / `app.wxss` / `pages/` / `components/` / `utils/` / `cloudfunctions/`（如需云开发）/ `project.config.json`，不设 `miniprogramRoot` | 纯小程序、工程极简、不需要源码与工程配置分层时 |
| 布局 B（miniprogramRoot） | 项目根放 `project.config.json`（写 `"miniprogramRoot": "miniprogram/"`、`"cloudfunctionRoot": "cloudfunctions/"`）+ `miniprogram/`（app 三件套、`pages/`、`components/`、`styles/`、`utils/`、`custom-tab-bar/`、`assets/` 或 `images/`、`sitemap.json`）+ `cloudfunctions/` + `database-rules/` | 云开发项目、小程序源码与工程配置分离 |

真实样本 `aurora-suite/` 与 `photography-booking/` 均为布局 B：开发者工具打开项目根即可编译预览，验证产物目录 = 项目根（与 selection.md 技术栈档案的"验证产物目录"一致）。

约定：

- `styles/` 放全局样式与变量（如 `theme.wxss`），`components/` 放跨页复用组件，页面私有样式写在页面自己的 `wxss`，不做跨文件缠绕引用。
- 静态资源（图标/图片）集中放 `assets/` 或 `images/`，先落盘再引用（见"实现纪律"）。
- `cloudfunctions/` 与小程序源码分层放（布局 B 天然分离；布局 A 也建议独立顶层目录），云函数代码变更不混在页面提交里。
- `database-rules/`（用云开发时）维护集合权限基线说明，部署前照此在云开发控制台逐集合配置。

## 页面铁律

- 每个页面四件套齐全：`index.js` / `index.json` / `index.wxml` / `index.wxss`——`.json` 缺失会编译报错，哪怕内容只有 `{}` 也必须存在。
- 新页面必须注册进 `app.json` 的 `pages`（路径不含扩展名，如 `pages/booking/booking`）；漏注册 = 页面不存在，`wx.navigateTo` 直接失败。注册后同步回填 `docs/miniapp/state.md` 的 `pages` 字段，两处保持一致。
- tabBar 页面必须同时出现在 `app.json` 的 `tabBar.list`，且只能用 `wx.switchTab` 跳转。
- 自定义组件同样四件套齐全，`json` 写 `{ "component": true }`；跨页复用的组件在 `app.json` 的 `usingComponents` 全局注册（如 photography-booking 的 `page-navbar`、`selection-sheet`），或页面级 `json` 按需注册。
- 分包：非核心功能（管理后台、低频页等）用 `subPackages`（如 aurora-suite 把整个管理后台放进 `pages/admin` 子包）；主包与整包的体积上限属平台政策，随版本调整，**以官方文档为准**：https://developers.weixin.qq.com/miniprogram/dev/framework/subpackages.html 。分包页面完整路径 = `subPackages.root` + 页面路径。
- `sitemap.json` 必须存在，并在 `app.json` 的 `sitemapLocation` 指明。

## tabBar

两种实现，开工前定死，不中途混用：

### 标准 tabBar（app.json 配置）

- `list` 2–5 项（数量、字段与图标规格以官方 tabBar 配置文档为准：https://developers.weixin.qq.com/miniprogram/dev/reference/configuration/app.html#tabBar ）；`iconPath` / `selectedIconPath` 建议本地 png 81x81、<40KB，不接受网络图。
- icon 文件必须真实存在，路径写错或文件缺失会直接编译失败——新增 tab 图标时先落盘、再写路径，两边一起提交。
- `pagePath` 必须是 `pages` 里已注册的页面。

### custom-tab-bar（app.json 写 `"tabBar": { "custom": true }`）

- 在 `miniprogramRoot` 下建 `custom-tab-bar/` 目录，是一个标准 Component 四件套（`index.js`/`index.json`/`index.wxml`/`index.wxss`）。参考 photography-booking 的实现模式：组件内部维护 `list`（`pagePath`/`text`/图标）与 `selected` 下标，点击项调 `wx.switchTab` 跳转。
- **选中态与页面一一对应**：每个 tab 页在 `onShow` 里执行 `this.getTabBar().setData({ selected: N })` 同步高亮（photography-booking 四个 tab 页全部如此），`N` 与组件 `list` 下标严格一致。新增 tab 页时这条必须同步补上，否则高亮错位或停留在上一个 tab。
- `"custom": true` 时 `app.json` 的 `list` 仍要写全（平台以 `list` 判定合法 tab 页集合），`pagePath` 与组件内部 `list` 保持同一套路径。

## 云开发（backend=cloudbase 时）

技术栈档案 `backend: custom` 时跳过本节。`backend: cloudbase` 时：

- `app.js` 的 `App({ onLaunch() })` 里 `wx.cloud.init({ env: <环境ID> })`；`env` 必须是真实环境 ID，占位符（如"填写你的环境ID"）不得带到正式分支。
- `cloudfunctions/` 下每函数独立目录 + `package.json`（`main` 指向 `index.js`，依赖 `wx-server-sdk`）+ `index.js`（`exports.main = async (event, context) => {}`，开头 `cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })`）。
- 涉及开放接口/权限的函数加 `config.json` 声明权限：`{ "permissions": { "openapi": [...] } }`（如 photography-booking 的 `paymentCallback` 声明 `"wxpay"`）。
- **用户身份：`cloud.getWXContext().OPENID`，禁止自建登录态**，禁止前端把 openid 当身份依据传入；管理员等角色判定也在云函数内按集合（如 `photographyAdmins`）+ openid 校验，前端本地标记只用于控制页面入口，不替代服务端校验。
- 数据库权限按 `database-rules/` 基线配置：默认拒绝直接写入业务集合，读取限 `resource.openid == auth.openid`，状态变化只经云函数写入。
- 部署坑：
  - 云函数代码在仓库里 ≠ 已部署。在微信开发者工具中对云函数目录右键执行**"上传并部署：云端安装依赖"**；不要选不上传依赖的方式，除非确知远端已有依赖。
  - **判断远端状态先对账，不靠记忆和推断**："以为部署过"是常见事故源。微信云在工具云开发控制台核对；CloudBase 环境用 CLI `tcb fn list` 列函数、`tcb fn invoke` 探活。核对结果（已部署函数、集合、环境变量、最后验证时间）记入 `docs/miniapp/state.md` 的"云端资源"字段。
  - CloudBase CLI 部署经 cloudbaserc.json 的 `envVariables` 时是**整组覆盖**：重新部署必须带全全部环境变量，漏带即清空（密钥类变量被清掉后，已加密数据的解密随即失效）。含密码/密钥的 cloudbaserc.json 用完即删，不得进 Git。
  - 集合不存在会让云函数的查询/写入直接报错，且错误常被通用兜底吞成"操作失败"。业务首用到的集合要么在控制台预建（部署文档清单），要么在函数内做"不存在即创建"兜底（`db.createCollection`，已存在时报错忽略）；同时前端别把数据类错误误显示成权限类错误。
  - 云调用权限类函数（`config.json` 带 openapi 权限声明的，如支付回调）建议在工具内手动部署一次，确认权限配置随函数生效；部署后逐个调用并查看云函数日志验证。
  - 云数据库查询缺索引时云函数会报"需要创建索引"类错误：在云开发控制台补索引，不要在前端用本地数据掩盖该错误。

## 实现纪律

- 严格遵守 `docs/miniapp/design-baseline.md`：实现前先读 **色彩、字号阶梯、间距体系、组件清单及状态、图标风格与来源约定** 五个字段，复用既有组件类与样式变量，不重画。实现中出现基线之外的样式冲动（如想新画一个按钮样式）→ 先对照"组件清单及状态"找既有组件；确有理由需新值 → 按 design.md 的改基线流程停下向用户提出，不先斩后奏、不悄悄绕开。
- 资源（图标/图片）必须先落盘再引用，杜绝悬空路径——部分悬空引用编译期不报错，拖到 ⑥ 截图才发现就是整块返工。
- 每个 `input`/`textarea` 有对应 `data` 绑定与校验（必填、格式如手机号 `^1\d{10}$`）；弹层有开启/关闭两条路径与遮罩拦截，不允许"点了没反应"。
- 页面隔离：唯一标识加载数据，`onUnload`/`onHide` 清理定时器与监听，禁止跨页面状态串扰（design.md 的 UI 适配硬规则对原生栈同样生效）。
- 测试环节（单元/冒烟）是否让位给测试类 skill，按 references/coexist.md 的"⑤ 测试"节结论执行：环境里有 TDD / 单元测试类 skill 就让位给它们覆盖逻辑层（utils、云函数）用例先行与回归，页面真渲染表现仍归 ⑥ 把关；没有就用内置冒烟 + 手测清单，不为补测试阻塞功能交付。写了再多单元测试也不替代 ⑥。

## 完成即验证

功能块完成 → 立即按 references/verification.md 走 ⑥，不要攒到最后。原生栈改完保存即编译、无构建步骤，验证链路是所有栈里最短的；把验证攒成"最后一起验"，只会让一个页面的错误在其他页面被复制完之后才被发现。
