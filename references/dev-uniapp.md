# uni-app 开发规范（编译到微信小程序）

本文件是主 SKILL.md ⑤ 开发实现阶段的详细指引之一，仅在技术栈档案 `stack: uniapp` 时生效。动手前先确认 `docs/miniapp/state.md` 的技术栈档案与 `docs/miniapp/design-baseline.md`（③ 产出）已就绪，实现全程在基线上演进。

## ⚠️ 开发前强制检查（每次动手前必须执行）

**修改任何 UI 相关代码前，必须先完成以下步骤：**

1. 读取 `docs/miniapp/design-baseline.md`，确认当前要修改的组件/样式在基线中的定义（色彩、字号、间距、组件状态）。
2. 在项目代码中搜索是否已有可复用的组件或样式变量（搜索组件名、class 名、CSS 变量名、`uni.scss` 变量）。
3. 如果基线中有定义 → **必须复用，不得重画**。如果代码中没有 → 先创建可复用的组件/变量，再在页面中引用。
4. 如果基线中没有定义 → 先补入基线（更新 `design-baseline.md`），再开发。
5. 完成后在代码注释中标注"复用自 design-baseline"，方便 ⑥ 验证时核对。

**例外——存量项目基线缺失**（首次经 SKILL.md 第零步快捷路径接入、未走过 ③）：不强制先补基线。以既有代码风格为准，不引入新样式值；确需新值时从既有代码提取并记入 `decisions.md`，同时把"基线缺失"记入 `state.md`。此状态下 ⑥ 的基线对照按 references/verification.md 的降级口径执行（仅跨页面一致性对照）。继续开发新功能时，建议先从既有代码提取色彩/字号/间距补建最小基线，经用户确认后恢复正常流程。

## 项目形态

Vue3 + Vite 工程：源码在 `src/`（`App.vue`、`main.js`、`manifest.json`、`pages.json`、`pages/`、`components/`、`static/`、`uni.scss`），**编译产物才是小程序**。`pages.json` 接管原生 `app.json` 的大部分职责（页面注册、tabBar、subPackages、globalStyle），`manifest.json` 的 `mp-weixin` 节接管 appid 等应用级配置。

两条编译命令与产物目录（与技术栈档案"验证产物目录"字段一致，见 references/selection.md）：

| 命令 | 用途 | 产物目录 |
|---|---|---|
| `npm run dev:mp-weixin` | 日常开发（watch，改完自动重编） | `dist/dev/mp-weixin` |
| `npm run build:mp-weixin` | 发布前产物 | `dist/build/mp-weixin` |

约定：

- **DevTools（和 ⑥ 的截图验证脚本）打开的是产物目录，不是 `src/`**。日常开发验证直接打开 `dist/dev/mp-weixin`（uni 编译时会在产物里生成自己的 `project.config.json`）；项目根的 `project.config.json` 的 `miniprogramRoot` 指向 `dist/build/mp-weixin/`（industry-showroom 即如此），对应发布验证。
- `src/pages.json`、`src/manifest.json` 与静态资源的改动同样要经编译才进产物——原生"改 app.json 保存即生效"的直觉在这里不成立。
- **同版本策略**：所有 `@dcloudio/*` 依赖（dependencies 与 devDependencies 合起来看）锁同一版本号，混版本会编译错乱。industry-showroom 全族钉在 `3.0.0-5010520260709002`。新增 `@dcloudio/*` 依赖时照抄族内现有版本号（不要用 `^` 浮动）；升级时全族一起升，升完立刻跑一次 `npm run build:mp-weixin` 确认可编译（例外：`@dcloudio/types` 为类型包，跟随 `^3.4.x`，不参与编译版本族）。
- `dev:h5` / `build:h5` 出 H5 同构产物（选 uni-app 的常见理由），但 ⑥ 的真渲染验证仍只针对 mp-weixin 产物；H5 差异用条件编译隔离，不混进微信端逻辑。

## 条件编译

平台差异用条件编译包裹，编译期裁掉，不留给运行时判断：

- js / css 用 `// #ifdef MP-WEIXIN` ... `// #endif`；模板用 `<!-- #ifdef MP-WEIXIN -->` ... `<!-- #endif -->`；反向排除用 `#ifndef MP-WEIXIN`。
- H5 与小程序的行为差异集中收在条件编译块里，不要把运行时平台判断散落各处——编译期能裁的就在编译期裁。
- industry-showroom 的两个高频样本：模板里 `open-type="contact"`（微信客服按钮）包 `#ifdef MP-WEIXIN`、非微信端给 fallback 按钮；js 里胶囊避让用的 `wx.getWindowInfo()` / `wx.getMenuButtonBoundingClientRect()` 包 `#ifdef MP-WEIXIN`。

## 与原生的差异坑

- 组件标签用 uni-app 内置组件映射（`view`/`text`/`image`/`scroll-view` 等），不要在 `.vue` 里写 wxml 独有写法。原生组件（canvas / live-player / map 等）在 uni-app 的支持面与行为差异先查官方文档确认，确认不支持或行为不符就换方案——这正是 selection.md 把"重交互/游戏化页面"判给原生的原因，编译层踩坑返工代价高。
- API 规则一句话：**跨端语义找 `uni.*`，微信专属进条件编译用 `wx.*`**。业务请求统一 `uni.request`（不存在"用 wx.request 还是 uni.request"的选择题）；`wx.showShareMenu`、`wx.cloud` 等微信专属 API 放进 `#ifdef MP-WEIXIN` 块原样调用，不裸写在共享代码里。
- 样式单位 rpx 直接可用；页面隔离与 `onUnload`/`onHide` 清理定时器、监听的要求同原生（design.md 的 UI 适配硬规则对 uni-app 栈同样生效：胶囊避让、安全区等经条件编译取微信专属 API 获取）。
- **模板根级不要放相邻的 v-if / v-else 兄弟块**（vue3 编译器 5.15 实测）：与 v-for 组合时编译产物 `wx:if` 与 `wx:for` 的数据键会错位绑定——页面 data 完全正确、渲染出来却是若干空卡，极像数据层 bug。规避：外面套一层普通 `view`，让 v-if/v-else 不在根级相邻。定位方法：对比编译产物 `page.wxml` 的绑定键与 `page.js` 渲染配置的赋值键是否配套；产物与运行时数据都"看起来对"时，用真实渲染截图定案。

## 云开发（backend=cloudbase 时）

技术栈档案 `backend: custom` 时跳过本节。`cloudfunctions/` 仍在项目根、与 `src/` 平级：函数目录结构、"上传并部署：云端安装依赖"、`cloud.getWXContext().OPENID` 身份纪律与原生完全一致，照 references/dev-native.md 的"云开发"节执行（该节纪律与前端栈无关）。前端侧：`wx.cloud.init` 与 `cloud.callFunction` 收进 `#ifdef MP-WEIXIN` 块（industry-showroom 的 `src/services/lead-service.js` 即此模式）。

## 实现纪律

- 严格遵守 `docs/miniapp/design-baseline.md`：实现前先读 **色彩、字号阶梯、间距体系、组件清单及状态、图标风格与来源约定** 五个字段，复用既有组件类与样式变量，不重画。基线的色彩值与间距档位落进 `src/uni.scss` 变量、页面引用变量，不散落硬编码。实现中出现基线之外的样式冲动（如想新画一个按钮样式）→ 先对照"组件清单及状态"找既有组件；确有理由需新值 → 按 design.md 的改基线流程停下向用户提出，不先斩后奏、不悄悄绕开。
- 自定义导航与返回键**默认复用 skill 内置组件**：拷贝 `references/components/capsule-navbar.vue` 与 `references/components/native-layout.js`（胶囊避让变量计算），页面用 `ref` 把 `getNativeLayoutStyle()` 结果经 `:native-style` 传入，返回动作在 `@back` 处理；接入方式与视觉规格见 design.md「内置默认导航栏与返回键组件」一节，不得各页自绘返回控件。
- 静态资源（图标/图片）放 `src/static/`，先落盘再引用，杜绝悬空路径——部分悬空引用编译期不报错，拖到 ⑥ 截图才发现就是整块返工。
- 新增页面先注册进 `src/pages.json`（`pages` 或 `subPackages`）再编译，注册后同步回填 `docs/miniapp/state.md` 的 `pages` 字段，两处保持一致。
- 每个 `input`/`textarea` 有对应 `data` 绑定与校验（必填、格式如手机号 `^1\d{10}$`）；弹层有开启/关闭两条路径与遮罩拦截，不允许"点了没反应"。
- 测试环节（单元/冒烟）是否让位给测试类 skill，按 references/coexist.md 的"⑤ 测试"节结论执行：环境里有 TDD / 单元测试类 skill 就让位给它们覆盖逻辑层（`src/services/`、`src/utils/` 等纯逻辑模块）的用例先行与回归，页面真渲染表现仍归 ⑥ 把关；没有就用内置冒烟 + 手测清单，不为补测试阻塞功能交付。写了再多单元测试也不替代 ⑥。
- **可测性约定**：`node --test` 直跑的用例只能 import 纯逻辑模块——Node 22 对裸 JSON import（`import x from './x.json'`）抛 `ERR_IMPORT_ATTRIBUTE_MISSING`，而 uni/Vite 的构建链又依赖这种写法，所以 `templates.json` 这类数据文件只留在装配层。共享模块遵循"**纯逻辑与数据装配分离**"：合并/校验/状态机等纯函数放独立模块、默认数据由调用方传入，页面负责用 `getStoreProduct` 之类的装配器喂数据（industry-showroom 的 `src/data/store-goods.js` 即此模式）。

## 验证衔接

- ⑥ 阶段的 `scripts/wechat-visual-qa.js --project` 指向 dist 产物目录：日常开发验证 `dist/dev/mp-weixin`，发布前验证 `dist/build/mp-weixin`（与技术栈档案"验证产物目录"字段一致）。
- **铁律：`src/` 改动（`.vue`、`pages.json`、`manifest.json`、`uni.scss`、`static/` 资源）后必须重新编译再验证**——watch 进程要等它编译完，发布验证先跑 `npm run build:mp-weixin`。产物目录里没有的改动等于不存在的改动，⑥ 截图看到的永远是产物而非源码。
- **产物完整性判据**：构建可能被超时中断或在收尾阶段挂起（观测：bundle 一两分钟写完，进程仍空转，`static/` 拷贝被跳过）。用渲染截图下结论前先核对产物完整性：① `dist/.../static/` 子目录与引用的图片齐全；② 每个页面有 `.js/.json/.wxml/.wxss` 四件套；③ 本次改动相关文案能在产物中 grep 到。缺什么补什么——static 缺失可直接 `cp -r src/static dist/<产物目录>/static`，bundle 不完整则重跑构建。
- 功能块完成 → 立即按 references/verification.md 走 ⑥，不要攒到最后；uni-app 多出的编译步骤不是推迟验证的理由，反而是最容易"以为改了其实没编"的栈。
