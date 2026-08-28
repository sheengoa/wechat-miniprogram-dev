# 环境准备

本文件是主 SKILL.md ④ 环境准备阶段的详细指引。任务：确认 AppID 与本机工具链可用，敏感平台操作引导用户完成，agent 只做可自动化的检查与配置。过门条件：**AppID 就绪、工具可用**。

核心纪律：**平台上的事归用户，本机的事 agent 检查**。注册、认证、备案、支付这些只在微信官方平台能做的事，agent 不代做、不代填，只给入口与检查清单；agent 能用命令验证的（appid、DevTools、服务端口、Node），就必须跑命令拿事实，不靠用户口述。

## 人机分工（敏感操作永远由用户在官方平台完成）

| 事项 | 谁做 | 说明 |
|---|---|---|
| 注册微信小程序账号、获取 AppID | 用户 | https://mp.weixin.qq.com ，个人/企业主体按需选择 |
| 类目选择、主体认证 | 用户 | 类目影响审核，建议结合产品形态选择 |
| ICP 备案 | 用户 | 小程序上线需备案；流程与政策以官方为准 |
| 微信支付/隐私协议配置 | 用户 | 涉及支付或用户信息时 |
| 本机 DevTools 安装与服务端口 | agent 引导 + 用户点击 | 见下 |
| project.config.json 检查与生成 | agent | 含 appid、miniprogramRoot |

执行说明：

- 官方入口统一给 https://mp.weixin.qq.com ；注册、备案、支付等具体步骤界面随平台改版变化，**以官方文档为准**，agent 不臆造步骤细节与深层链接。
- 用户完成平台操作后，agent 只回收"非敏感结论"（如 AppID、主体类型、类目）写入 state.md，用于后续阶段。

## 安全底线（本阶段红线）

- **AppSecret、密钥等敏感信息永不落盘**：不写入 `docs/miniapp/`、不写入任何源码/配置/skill 产出文件。
- **永不向用户索取敏感信息写入文件**：本地开发、模拟器与真机渲染验证只需要 **AppID**，全程不需要 AppSecret。若后端确实要用微信服务端接口凭据，由用户自行配置在后端自己的环境（如云开发环境变量、自有服务器环境变量），agent 不经手、不转存。
- 用户主动把 AppSecret 发到对话里时：拒绝接收，不引用、不复述、不落盘，并提醒该密钥已出现在对话中，建议用户在 https://mp.weixin.qq.com 重置 AppSecret。
- 注册/认证/备案/支付/隐私协议等敏感操作只由用户在官方平台完成，agent 只给步骤链接与检查清单。
- 本阶段不涉及上传/提审/发布等对外动作；那些授权规则见 ⑦ references/release.md。

## agent 可执行的检查

逐项跑命令、记结论，全部通过才算工具侧就绪。

### 1. AppID 与 project.config.json

检查项目根（或 `miniprogramRoot` 指向的根）存在 `project.config.json` 且 appid 非空：

```bash
python3 -c "import json;c=json.load(open('project.config.json'));print(c.get('appid') or '<空>')"
```

- 输出 `wx` 开头的真实 AppID → 通过，回填 state.md。
- 输出 `<空>`、`touristappid`，或文件不存在（命令报错）→ 按"场景 ②"处置。
- 同时确认 `miniprogramRoot`：原生栈通常为 `miniprogram/` 或不写；uni-app 栈为编译产物目录（如 `dist/build/mp-weixin/`，以 ② 阶段选型档案为准）。

### 2. DevTools CLI 发现已服务端口检查

引用 `references/wechat-devtools.md` 的命令（路径随安装方式不同，以该文件为准；AppImage 路径可用 `WECHAT_DEVTOOLS_APPIMAGE` 环境变量覆盖）：

```bash
nohup "$HOME/.local/bin/wechat-devtools.AppImage" --appimage-extract-and-run >/tmp/wechat-devtools.log 2>&1 &
find /tmp/appimage_extracted_* -maxdepth 2 -path '*/bin/wechat-devtools-cli' -type f 2>/dev/null | head -1
```

```bash
cat ~/.config/wechat-devtools/Default/.ide 2>/dev/null
cat ~/.config/wechat-devtools/Default/.ide-status 2>/dev/null
```

失败处置（同 references/wechat-devtools.md 的故障速查表）：

- CLI 找不到 → 先启动 DevTools，再重试发现。
- 端口文件为空/无内容 → 服务端口未开启，指引用户在 DevTools **`设置→安全设置→服务端口`** 开启；这是用户点击项，agent 不代点。
- 端口已开但仍连不上 → 关闭残留 DevTools 实例后重试。

### 3. Node.js 与 npm

```bash
node -v && npm -v
```

缺少时让用户安装（版本以官方文档为准），agent 不代装全局环境。

### 4. 已知坑自动检查（project.config.json）

对 ⑥ 将打开的目录（native 为项目根或 `miniprogramRoot` 指向的根；uniapp 为产物目录 `dist/dev/mp-weixin`，该文件由 uni 编译生成）下的 `project.config.json` 跑：

```bash
python3 - <<'EOF'
import json
c = json.load(open('project.config.json'))
print('libVersion:', c.get('libVersion') or '<未设置>')
print('compileType:', c.get('compileType') or '<未设置>')
print('compileHotReLoad:', c.get('setting', {}).get('compileHotReLoad', '<未设置>'))
EOF
```

判定（坑点背景见 references/wechat-devtools.md"一次性配置坑"）：

- `libVersion` 为 `latest` 或未设置 → 修复为具体版本号（如 3.12.1）：`latest` 会让 automator checkVersion 崩溃。
- `compileType` 应为 `miniprogram`；若 IDE 报"编译 game.json 未找到"+模拟器黑屏，多为 AppID 误注册成小游戏类型，只能重新注册（引导用户在官方平台处理）。
- `compileHotReLoad` 应为 `true`：否则改代码不进模拟器，⑥ 会验证到旧构建。

## 常见场景处置

**场景 ①：用户还没注册小程序。** 不卡死，也不假装能用：给出注册入口（https://mp.weixin.qq.com ）与"注册→获取 AppID→回填"三步提示，然后等待用户完成。等待期间可继续做不依赖 AppID 的工作（工程目录骨架、无 appid 的基础配置），但 ④ 不得过门。用户想先跑起来时，可提示 DevTools 的游客/测试模式（`project.config.json` 中 appid 写 `touristappid`）先搭工程，该模式可用能力以 DevTools 实际界面为准，正式开发前必须回填真实 AppID，并在 state.md 记录"AppID 待回填"。

**场景 ②：AppID 没填进 project.config.json。** agent 用上面第 1 条命令检测（`<空>` 或 `touristappid` 即命中），直接把结果给用户："当前 appid 为空/为测试号，请到 https://mp.weixin.qq.com 查看 AppID 并提供，我回填后重跑检查。"不臆测、不编造 appid 格式凑数。

**场景 ③：用户问"要不要把 AppSecret 给你方便调试"。** 拒绝，并说明安全底线（见上）：本地开发与渲染验证只需要 AppID；AppSecret 属于服务端凭据，由用户自己配置在后端环境。若用户已把 AppSecret 发出，提醒重置。

## 产出：环境清单写入 state.md

④ 过门时把检查结论回填 `docs/miniapp/state.md`（appid 等非敏感项；AppSecret 永不落盘）：

    ## 环境清单（④ 回填）
    - appid: wxXXXXXX（或注明"测试号/待回填"）
    - project.config.json: 已存在，miniprogramRoot=<路径>
    - 已知坑检查: libVersion=x.y.z / compileType=miniprogram / compileHotReLoad=true
    - DevTools CLI: 已发现（路径）
    - 服务端口: 已开启（.ide 端口 xxxx）
    - node/npm: vX.XX.X / vX.XX.X
    - 待用户平台侧完成: （如"ICP 备案进行中""未开通微信支付"）

同时把本阶段用户做的平台操作决策（主体类型、类目、是否需要支付）记入 `docs/miniapp/decisions.md`。过门判定：appid 非空（或已记录待回填 + 用户知情）、DevTools 可用、服务端口已开。服务端口确无法开启时，④ 可带条件过门，但 ⑥ 阶段只能静态检查并强制声明"未经真实渲染验证"。
