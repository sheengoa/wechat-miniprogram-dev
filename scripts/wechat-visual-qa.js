#!/usr/bin/env node
const fs = require('fs');
const os = require('os');
const path = require('path');
const util = require('util');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

function parseArgs(argv) {
  const args = {
    routes: [],
    selectors: [],
    flow: 'routes',
    wait: 1500,
    inspectionTimeout: 3000,
    inspectSelectors: true,
    inspectPageData: true
  };
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    const next = argv[i + 1];
    if (key === '--project') args.project = next, i += 1;
    else if (key === '--route') args.routes.push(next), i += 1;
    else if (key === '--out-dir') args.outDir = next, i += 1;
    else if (key === '--cli') args.cli = next, i += 1;
    else if (key === '--port') args.port = Number(next), i += 1;
    else if (key === '--flow') args.flow = next, i += 1;
    else if (key === '--config') args.config = next, i += 1;
    else if (key === '--wait') args.wait = Number(next), i += 1;
    else if (key === '--inspection-timeout') args.inspectionTimeout = Number(next), i += 1;
    else if (key === '--selector') args.selectors.push(next), i += 1;
    else if (key === '--no-selector-inspection') args.inspectSelectors = false;
    else if (key === '--no-page-data') args.inspectPageData = false;
    else if (key === '--ai-question') args.aiQuestion = next, i += 1;
    else if (key === '--eval-file') args.evalFile = next, i += 1;
    else if (key === '--help' || key === '-h') args.help = true;
    else throw new Error(`Unknown argument: ${key}`);
  }
  return args;
}

function usage() {
  return `Usage:
  node wechat-visual-qa.js --project <wechat-project> --route /pages/foo/foo --out-dir /tmp/vqa
  node wechat-visual-qa.js --project <wechat-project> --config visual-qa.json --flow full --out-dir /tmp/vqa
  node wechat-visual-qa.js --project <wechat-project> --config visual-qa.json --flow ai --ai-question "..." --out-dir /tmp/vqa
  node wechat-visual-qa.js --project <wechat-project> --config visual-qa.json --flow <interaction> --out-dir /tmp/vqa

Interaction flows（uni-app 深层组件点击）: config.flows.<name> = { route, steps: [...] }，每个 step
  为 { label, action: 'tap', component, componentIndex?, selector, wait?, expect }。脚本从编译产物 WXML
  解析目标节点，定位对应 Vue 组件作用域并调用其模板绑定的 tap 处理函数；expect 支持
  componentDataChanged / screenshotChanged / route 断言。wx:for 目标必须用 :nth-child(n)。

Options:
  --cli <path>         WeChat DevTools CLI path. Auto-detected when omitted.
  --port <number>      Automator launch port. Defaults to WECHAT_PORT or 29431.
  --config <path>      JSON config for app-specific routes, selectors, and flows.
                       AI flow supports typingSelector to poll until the reply finishes.
  --selector <css>     Extra selector to capture text/box. Can repeat. Selector
                       inspection is skipped when none is provided via --selector
                       or config.selectors (no built-in defaults).
  --wait <ms>          Wait after route launch before capture. Defaults to 1500.
  --inspection-timeout <ms>
                       Max wait for selector or page-data inspection. Defaults to 3000.
  --no-selector-inspection
                       Capture screenshots without reading selector text/boxes.
  --no-page-data       Capture screenshots without reading page data.
  --eval-file <path>   JS file exporting async function(miniProgram) to seed state.

Environment:
  WECHAT_DEVTOOLS_CLI / WECHAT_CLI  DevTools CLI path override.
  WECHAT_PORT / WECHAT_AUTOMATOR_DIR
  WECHAT_AI_WAIT_MS    AI flow reply wait cap, defaults to 26000.
`;
}

async function withTimeout(task, timeout, label) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(task),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeout}ms`)), timeout);
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function tryWithTimeout(task, timeout, label) {
  try {
    return { ok: true, value: await withTimeout(task, timeout, label) };
  } catch (error) {
    return { ok: false, error };
  }
}

function homeDir() {
  return process.env.HOME || os.homedir();
}

// DevTools 会把模拟器侧的未捕获异常作为错误帧经自动化通道弹回，automator 常将其转成
// 只剩 "Uncaught [object Object]" 一句话的 Error，直接打印无法定位。这里统一转成
// 可读诊断：Error 给消息+堆栈，不透明错误附处置提示，其他值用 util.inspect 展开。
function describeFailure(value) {
  if (value instanceof Error) {
    const opaque = /^Uncaught \[object /i.test(value.message || '');
    const hint = opaque
      ? '\n提示: 该错误通常由模拟器侧未捕获异常经自动化通道弹回。处置: ① 先跑单页 --route 截图确认自动化通道；'
        + '② 排查目标页面是否有未捕获异常（脚本已订阅 exception/console.error 事件，输出在上方日志）；'
        + '③ 冷启动会话（wechat-devtools-session.sh）后重跑。'
      : '';
    return `${value.message}\n${value.stack || ''}${hint}`;
  }
  return util.inspect(value, { depth: 3 });
}

// 订阅模拟器异常与控制台错误事件：自动化通道里不透明的 "Uncaught [object Object]"
// 多源于此，提前订阅才能把真实异常内容留在日志里。
function attachSimulatorDiagnostics(miniProgram) {
  const on = (name, handler) => {
    try {
      if (typeof miniProgram.on === 'function') miniProgram.on(name, handler);
    } catch (error) {
      // 旧版 automator 无事件通道时忽略，不影响主流程
    }
  };
  const brief = (value) => {
    try {
      return JSON.stringify(value).slice(0, 300);
    } catch (stringifyError) {
      // 循环引用等无法序列化的值降级为字符串，事件处理器自身绝不能再抛错
      return String(value).slice(0, 300);
    }
  };
  on('exception', (error) => {
    console.warn(`[simulator exception] ${describeFailure(error)}`);
  });
  on('console', (message) => {
    if (message && message.type === 'error') {
      console.warn(`[simulator console.error] ${brief(message.args || message)}`);
    }
  });
}

function ideStatusFile() {
  return path.join(homeDir(), '.config/wechat-devtools/Default/.ide-status');
}

function findAppImage() {
  const candidates = [
    process.env.WECHAT_DEVTOOLS_APPIMAGE,
    path.join(homeDir(), '.local/bin/wechat-devtools.AppImage'),
    path.join(homeDir(), '.local/share/wechat-devtools/wechat-devtools.AppImage'),
    '/opt/wechat-devtools/wechat-devtools.AppImage',
    '/usr/local/bin/wechat-devtools.AppImage'
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  const onPath = spawnSync('bash', ['-lc', 'command -v wechat-devtools'], { encoding: 'utf8' }).stdout.trim();
  return onPath || null;
}

function ideRunning() {
  try {
    return fs.readFileSync(ideStatusFile(), 'utf8').trim() === 'On';
  } catch (err) {
    return false;
  }
}

// M2 铁律：启动前必须清掉陈旧 .ide/.ide-status，否则新实例去连死端口直到 wedge；
// --disable-gpu 绕开 Linux AppImage 的 Skyline 模拟器后端故障（黑屏）。
// budget 4s x 40 = 160s 与 session.sh 的 M2 预算一致
function startIdeAndWait(appImage) {
  const cfgDir = path.dirname(ideStatusFile());
  const cmd = `rm -f '${cfgDir}/.ide' '${cfgDir}/.ide-status'`
    + `; nohup '${appImage}' --appimage-extract-and-run --disable-gpu --disable-software-rasterizer >/tmp/wechat-devtools.log 2>&1 &`
    + ` for i in $(seq 1 40); do sleep 4; [ "$(cat '${cfgDir}/.ide-status' 2>/dev/null)" = On ] && exit 0; done; exit 1`;
  const result = spawnSync('bash', ['-lc', cmd], { encoding: 'utf8', timeout: 180000 });
  return result.status === 0;
}

// automator.launch 不会带 GPU 规避参数，端口未占用直接 launch 前先确保 IDE 以安全参数在跑
function ensureIdeRunning() {
  if (process.env.WECHAT_CLI || ideRunning()) return;
  const appImage = findAppImage();
  if (!appImage) return;
  console.log('IDE not running, starting DevTools (Linux AppImage, GPU disabled)...');
  startIdeAndWait(appImage);
}

function findCli() {
  // session.sh 与文档使用 WECHAT_DEVTOOLS_CLI，历史调用方使用 WECHAT_CLI，两者都接受
  const envCli = process.env.WECHAT_DEVTOOLS_CLI || process.env.WECHAT_CLI;
  if (envCli && fs.existsSync(envCli)) return envCli;
  const shell = "find \"$HOME/.cache/wechat-devtools/squashfs-root/bin\" /tmp/appimage_extracted_* -maxdepth 2 -path '*/bin/wechat-devtools-cli' -type f 2>/dev/null | head -1";
  const found = spawnSync('bash', ['-lc', shell], { encoding: 'utf8' }).stdout.trim();
  if (found) return found;
  const appImage = findAppImage();
  if (appImage && !ideRunning() && startIdeAndWait(appImage)) {
    const afterStart = spawnSync('bash', ['-lc', shell], { encoding: 'utf8' }).stdout.trim();
    if (afterStart) return afterStart;
  }
  throw new Error('Cannot find wechat-devtools-cli. Start WeChat DevTools or pass --cli.');
}

function loadAutomator() {
  const candidates = [
    process.env.WECHAT_AUTOMATOR_DIR,
    '/tmp/wechat-devtools-automator',
  ].filter(Boolean);
  for (const dir of candidates) {
    const mod = path.join(dir, 'node_modules/miniprogram-automator');
    if (fs.existsSync(mod)) return require(mod);
  }
  try {
    return require('miniprogram-automator');
  } catch (err) {
    throw new Error('miniprogram-automator not found. Run scripts/ensure-wechat-automator.sh first.');
  }
}

function loadConfig(configPath) {
  if (!configPath) return {};
  const absolute = path.resolve(configPath);
  if (!fs.existsSync(absolute)) throw new Error(`Config file not found: ${absolute}`);
  const raw = fs.readFileSync(absolute, 'utf8');
  return JSON.parse(raw);
}

// session.sh 打开工程成功后记录路径。自动化端口本身不区分工程，复用会话前必须核对，
// 否则连到别的工程上探针照样就绪，而 WXML 解析与交互断言打的是另一个编译
function readLastSessionProject() {
  try {
    return fs.readFileSync('/tmp/wdt-session-last-project', 'utf8').trim();
  } catch (err) {
    return '';
  }
}

function safeLabel(route, index) {
  return `${String(index + 1).padStart(2, '0')}-${route.replace(/[\\/]/g, '-').replace(/^-/, '')}`;
}

// ---------- uni-app 深层组件交互引擎 ----------
// uni-app 编译后事件绑定在 Vue 组件实例上，编译产物表面看不到。以下从编译产物 WXML
// 解析目标节点及其 tap 绑定，结合运行时组件作用域调用真实处理函数；直接改组件状态不算点击。

function parseWxmlAttributes(source) {
  const attributes = {};
  let index = 0;
  while (index < source.length) {
    while (/\s/.test(source[index] || '')) index += 1;
    if (index >= source.length) break;
    const nameStart = index;
    while (index < source.length && !/[\s=]/.test(source[index])) index += 1;
    const name = source.slice(nameStart, index);
    while (/\s/.test(source[index] || '')) index += 1;
    if (source[index] !== '=') {
      attributes[name] = '';
      continue;
    }
    index += 1;
    while (/\s/.test(source[index] || '')) index += 1;
    const quote = source[index];
    if (quote === '"' || quote === "'") {
      index += 1;
      const valueStart = index;
      while (index < source.length && source[index] !== quote) index += 1;
      attributes[name] = source.slice(valueStart, index);
      index += 1;
    } else {
      const valueStart = index;
      while (index < source.length && !/\s/.test(source[index])) index += 1;
      attributes[name] = source.slice(valueStart, index);
    }
  }
  return attributes;
}

function parseWxml(source) {
  const root = { type: 'root', children: [], parent: null };
  const stack = [root];
  let index = 0;
  while (index < source.length) {
    const open = source.indexOf('<', index);
    if (open === -1) break;
    if (open > index) {
      stack.at(-1).children.push({ type: 'text', value: source.slice(index, open), parent: stack.at(-1) });
    }
    if (source.startsWith('<!--', open)) {
      const close = source.indexOf('-->', open + 4);
      index = close === -1 ? source.length : close + 3;
      continue;
    }
    let close = open + 1;
    let quote = '';
    while (close < source.length) {
      const char = source[close];
      if (quote) {
        if (char === quote) quote = '';
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === '>') {
        break;
      }
      close += 1;
    }
    if (close >= source.length) throw new Error('WXML 中存在未闭合的标签');
    const token = source.slice(open + 1, close).trim();
    index = close + 1;
    if (!token || token.startsWith('!') || token.startsWith('?')) continue;
    if (token.startsWith('/')) {
      const tag = token.slice(1).trim();
      while (stack.length > 1 && stack.at(-1).tag !== tag) stack.pop();
      if (stack.length > 1) stack.pop();
      continue;
    }
    const selfClosing = token.endsWith('/');
    const content = selfClosing ? token.slice(0, -1).trim() : token;
    const match = content.match(/^([^\s]+)([\s\S]*)$/);
    if (!match) continue;
    const parent = stack.at(-1);
    const node = {
      type: 'element',
      tag: match[1],
      attributes: parseWxmlAttributes(match[2]),
      children: [],
      parent
    };
    parent.children.push(node);
    if (!selfClosing) stack.push(node);
  }
  return root;
}

function parseSimpleSelector(source) {
  const selector = { tag: '', id: '', classes: [], attributes: [], nthChild: null };
  let rest = source;
  const tag = rest.match(/^(\*|[A-Za-z][\w-]*)/);
  if (tag) {
    selector.tag = tag[1];
    rest = rest.slice(tag[0].length);
  }
  while (rest) {
    let match;
    if ((match = rest.match(/^\.([\w-]+)/))) {
      selector.classes.push(match[1]);
    } else if ((match = rest.match(/^#([\w-]+)/))) {
      selector.id = match[1];
    } else if ((match = rest.match(/^\[([\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]+)))?\]/))) {
      selector.attributes.push({ name: match[1], value: match[2] ?? match[3] ?? match[4] });
    } else if ((match = rest.match(/^:nth-child\((\d+)\)/))) {
      selector.nthChild = Number(match[1]);
    } else if ((match = rest.match(/^:first-child/))) {
      selector.nthChild = 1;
    } else {
      throw new Error(`暂不支持的选择器片段：${rest}`);
    }
    rest = rest.slice(match[0].length);
  }
  return selector;
}

function parseSelector(selector) {
  const parts = [];
  let buffer = '';
  let depth = 0;
  let combinator = 'descendant';
  const flush = () => {
    if (!buffer.trim()) return;
    parts.push({
      selector: parseSimpleSelector(buffer.trim()),
      combinator: parts.length ? combinator : null
    });
    buffer = '';
    combinator = 'descendant';
  };
  for (let index = 0; index < selector.length; index += 1) {
    const char = selector[index];
    if (char === '[' || char === '(') depth += 1;
    if (char === ']' || char === ')') depth -= 1;
    if (depth === 0 && char === '>') {
      flush();
      combinator = 'child';
      continue;
    }
    if (depth === 0 && /\s/.test(char)) {
      flush();
      continue;
    }
    buffer += char;
  }
  flush();
  if (!parts.length) throw new Error(`选择器不能为空：${selector}`);
  return parts;
}

function staticAttributeValues(value) {
  const values = value.replace(/{{[\s\S]*?}}/g, ' ').split(/\s+/).filter(Boolean);
  for (const match of value.matchAll(/['"]([^'"]+)['"]/g)) {
    values.push(...match[1].split(/\s+/).filter(Boolean));
  }
  return new Set(values);
}

function matchSimpleSelector(node, selector) {
  if (node.type !== 'element') return { matched: false };
  if (selector.tag && selector.tag !== '*' && node.tag !== selector.tag) return { matched: false };
  if (selector.id && !staticAttributeValues(node.attributes.id || '').has(selector.id)) return { matched: false };
  const classes = staticAttributeValues(node.attributes.class || '');
  if (selector.classes.some((name) => !classes.has(name))) return { matched: false };
  for (const attribute of selector.attributes) {
    if (!Object.hasOwn(node.attributes, attribute.name)) return { matched: false };
    if (attribute.value !== undefined && node.attributes[attribute.name] !== attribute.value.trim()) {
      return { matched: false };
    }
  }
  let loopIndex = null;
  if (selector.nthChild !== null) {
    if (node.attributes['wx:for']) {
      loopIndex = selector.nthChild - 1;
    } else {
      const siblings = node.parent.children.filter((child) => child.type === 'element');
      if (siblings.indexOf(node) + 1 !== selector.nthChild) return { matched: false };
    }
  }
  return { matched: true, loopIndex };
}

function findWxmlTarget(root, selector) {
  const parts = parseSelector(selector);
  const candidates = [];
  const visit = (node) => {
    if (node.type === 'element') {
      const targetMatch = matchSimpleSelector(node, parts.at(-1).selector);
      if (targetMatch.matched) {
        let ancestor = node.parent;
        let matched = true;
        for (let index = parts.length - 1; index > 0; index -= 1) {
          const relation = parts[index].combinator;
          const expected = parts[index - 1].selector;
          if (relation === 'child') {
            if (!ancestor || !matchSimpleSelector(ancestor, expected).matched) matched = false;
            ancestor = ancestor && ancestor.parent;
          } else {
            while (ancestor && !matchSimpleSelector(ancestor, expected).matched) ancestor = ancestor.parent;
            if (!ancestor) matched = false;
            ancestor = ancestor && ancestor.parent;
          }
          if (!matched) break;
        }
        if (matched) candidates.push({ node, loopIndex: targetMatch.loopIndex });
      }
    }
    for (const child of node.children || []) visit(child);
  };
  visit(root);
  if (candidates.length !== 1) {
    throw new Error(`选择器 ${selector} 在 WXML 中匹配到 ${candidates.length} 个节点，需要改为唯一选择器`);
  }
  return candidates[0];
}

function stripBinding(value) {
  const match = String(value || '').match(/^\s*{{\s*([\s\S]*?)\s*}}\s*$/);
  return match ? match[1] : '';
}

function collectNodeText(node) {
  return (node.children || [])
    .map((child) => child.type === 'text' ? child.value : collectNodeText(child))
    .join('')
    .replace(/{{[\s\S]*?}}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveTapBinding(wxml, selector) {
  const { node, loopIndex } = findWxmlTarget(parseWxml(wxml), selector);
  const eventAttribute = ['bindtap', 'catchtap', 'bind:tap', 'catch:tap', 'capture-bind:tap', 'capture-catch:tap']
    .find((name) => Object.hasOwn(node.attributes, name));
  if (!eventAttribute) throw new Error(`选择器 ${selector} 匹配的节点没有 tap 事件绑定`);
  const eventValue = node.attributes[eventAttribute];
  const eventExpression = stripBinding(eventValue);
  return {
    tag: node.tag,
    text: collectNodeText(node),
    eventAttribute,
    eventExpression,
    eventLiteral: eventExpression ? '' : eventValue,
    loopExpression: stripBinding(node.attributes['wx:for']),
    loopItem: node.attributes['wx:for-item'] || 'item',
    loopIndex,
    idExpression: stripBinding(node.attributes.id),
    idLiteral: stripBinding(node.attributes.id) ? '' : (node.attributes.id || ''),
    dataset: Object.entries(node.attributes)
      .filter(([name]) => name.startsWith('data-'))
      .map(([name, value]) => ({
        name: name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()),
        expression: stripBinding(value),
        literal: stripBinding(value) ? '' : value
      }))
  };
}

function componentWxmlPath(project, scopeIs) {
  const root = path.resolve(project);
  const file = path.resolve(root, `${String(scopeIs).replace(/^\/+/, '')}.wxml`);
  if (!file.startsWith(`${root}${path.sep}`)) throw new Error(`非法组件路径：${scopeIs}`);
  if (!fs.existsSync(file)) throw new Error(`找不到组件编译产物：${file}`);
  return file;
}

function hashFile(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function changedTopLevelKeys(before, after) {
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  return [...keys].filter((key) => JSON.stringify(before?.[key]) !== JSON.stringify(after?.[key]));
}

function normalizeRoute(route) {
  return String(route || '').replace(/^\//, '').split('?')[0];
}

async function querySelectorBox(miniProgram, selector) {
  return miniProgram.evaluate(function (selectorArg) {
    return new Promise((resolve) => {
      wx.createSelectorQuery()
        .select(selectorArg)
        .boundingClientRect((rect) => resolve(rect || null))
        .exec();
    });
  }, selector);
}

async function queryPageData(miniProgram) {
  return miniProgram.evaluate(function () {
    const currentPage = getCurrentPages().slice(-1)[0];
    const data = currentPage?.data || {};
    return JSON.parse(JSON.stringify(data));
  });
}

async function findUniComponent(miniProgram, locator, requestedIndex) {
  const matches = await withTimeout(
    () => miniProgram.evaluate(function (args) {
      const page = getCurrentPages().slice(-1)[0];
      const result = [];
      function visit(vm) {
        if (!vm) return;
        const name = vm.$options && (vm.$options.__name || vm.$options.name) || '';
        const scopeIs = vm.$scope && vm.$scope.is || '';
        if (name === args.locator || scopeIs === args.locator || scopeIs.endsWith('/' + args.locator)) {
          result.push({ name, scopeIs });
        }
        (vm.$children || []).forEach(visit);
      }
      visit(page && page.$vm);
      return result;
    }, { locator }),
    10000,
    `Find uni-app component ${locator}`
  );
  if (!matches.length) throw new Error(`当前页面的 uni-app 组件树中找不到 ${locator}`);
  if (matches.length > 1 && requestedIndex === undefined) {
    throw new Error(`组件 ${locator} 匹配到 ${matches.length} 个实例，请显式设置 componentIndex`);
  }
  const componentIndex = requestedIndex ?? 0;
  if (componentIndex < 0 || componentIndex >= matches.length) {
    throw new Error(`组件 ${locator} 只有 ${matches.length} 个实例，componentIndex=${componentIndex} 无效`);
  }
  return { ...matches[componentIndex], componentIndex };
}

async function readUniComponentData(miniProgram, component) {
  return withTimeout(
    () => miniProgram.evaluate(function (args) {
      const page = getCurrentPages().slice(-1)[0];
      const matches = [];
      function visit(vm) {
        if (!vm) return;
        if (vm.$scope && vm.$scope.is === args.scopeIs) matches.push(vm);
        (vm.$children || []).forEach(visit);
      }
      visit(page && page.$vm);
      const vm = matches[args.componentIndex];
      if (!vm || !vm.$scope) throw new Error('uni-app component instance disappeared');
      return JSON.parse(JSON.stringify(vm.$scope.data || {}));
    }, component),
    10000,
    `Read uni-app component data ${component.scopeIs}`
  );
}

async function invokeUniTap(miniProgram, component, binding) {
  return withTimeout(
    () => miniProgram.evaluate(function (args) {
      const page = getCurrentPages().slice(-1)[0];
      const matches = [];
      function visit(vm) {
        if (!vm) return;
        if (vm.$scope && vm.$scope.is === args.component.scopeIs) matches.push(vm);
        (vm.$children || []).forEach(visit);
      }
      function readPath(root, expression) {
        if (!expression) return undefined;
        const parts = expression.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
        let value = root;
        for (const part of parts) {
          if (value == null) return undefined;
          value = value[part];
        }
        return value;
      }
      visit(page && page.$vm);
      const vm = matches[args.component.componentIndex];
      if (!vm || !vm.$scope) throw new Error('uni-app component instance disappeared');
      const scope = vm.$scope;
      const data = scope.data || {};
      const context = Object.assign({}, data);
      if (args.binding.loopExpression) {
        const list = readPath(data, args.binding.loopExpression);
        if (!Array.isArray(list)) throw new Error('wx:for expression did not resolve to an array');
        if (args.binding.loopIndex === null) {
          throw new Error('selector must use :nth-child(n) to target a wx:for item');
        }
        if (args.binding.loopIndex < 0 || args.binding.loopIndex >= list.length) {
          throw new Error('selector :nth-child(n) is outside the rendered wx:for list');
        }
        context[args.binding.loopItem] = list[args.binding.loopIndex];
      }
      const boundValue = args.binding.eventExpression
        ? readPath(context, args.binding.eventExpression)
        : args.binding.eventLiteral;
      const handler = typeof boundValue === 'function' ? boundValue : scope[boundValue];
      if (typeof handler !== 'function') {
        throw new Error('template tap handler is not callable: ' + String(boundValue));
      }
      const dataset = {};
      args.binding.dataset.forEach((item) => {
        dataset[item.name] = item.expression ? readPath(context, item.expression) : item.literal;
      });
      const id = args.binding.idExpression
        ? readPath(context, args.binding.idExpression)
        : args.binding.idLiteral;
      const before = JSON.parse(JSON.stringify(data));
      handler.call(scope, {
        type: 'tap',
        timeStamp: Date.now(),
        target: { id: id || '', dataset },
        currentTarget: { id: id || '', dataset },
        mark: {},
        detail: {},
        touches: [],
        changedTouches: []
      });
      return {
        before,
        handlerName: typeof boundValue === 'string' ? boundValue : '(function)',
        dataset,
        id: id || ''
      };
    }, { component, binding }),
    15000,
    `Invoke tap on ${component.scopeIs}`
  );
}

async function inspectSelectors(miniProgram, page, selectors, timeout) {
  // 先探测旧版 Page Inspector，避免每个 selector 都等待同一个无响应 RPC。
  const probe = await tryWithTimeout(
    () => page.$('page'),
    Math.min(timeout, 1200),
    'Selector capability probe'
  );
  const nativeInspectorAvailable = probe.ok;
  const data = {};
  const errors = {};
  let fallbackUsed = !nativeInspectorAvailable;

  for (const selector of selectors) {
    if (nativeInspectorAvailable) {
      const nativeResult = await tryWithTimeout(async () => {
        const element = await page.$(selector);
        if (!element) return { text: '', box: null };
        return {
          text: await element.text(),
          box: await element.size(),
        };
      }, timeout, `Selector inspection: ${selector}`);
      if (nativeResult.ok) {
        data[selector] = nativeResult.value;
        continue;
      }
      fallbackUsed = true;
    }

    const fallbackResult = await tryWithTimeout(
      () => querySelectorBox(miniProgram, selector),
      timeout,
      `SelectorQuery inspection: ${selector}`
    );
    if (fallbackResult.ok) {
      data[selector] = { text: '', box: fallbackResult.value };
    } else {
      data[selector] = { text: '', box: null };
      errors[selector] = fallbackResult.error.message;
    }
  }

  return {
    data,
    errors,
    mode: fallbackUsed ? 'wx.createSelectorQuery' : 'miniprogram-automator',
    textUnavailable: fallbackUsed,
  };
}

async function capture(miniProgram, page, outDir, label, selectors, args) {
  const file = path.join(outDir, `${label}.png`);
  try {
    await withTimeout(() => miniProgram.screenshot({ path: file }), 15000, `Screenshot ${label}`);
  } catch (err) {
    // 截图挂起而其他命令正常 = 常见于长命实例的截图子系统卡死，重启实例是唯一可靠处置
    throw new Error(`Screenshot ${label} failed: ${err.message}.`
      + ' IDE 实例的截图子系统可能已卡死（旧实例常见），重跑 scripts/wechat-devtools-session.sh 清理重启后再试。');
  }
  const item = {
    label,
    route: page.path,
    screenshot: file,
    texts: {},
    boxes: {}
  };

  if (args.inspectSelectors && selectors.length) {
    const selectorResult = await inspectSelectors(
      miniProgram,
      page,
      selectors,
      args.inspectionTimeout
    );
    for (const [selector, data] of Object.entries(selectorResult.data)) {
      item.texts[selector] = data.text;
      item.boxes[selector] = data.box;
    }
    item.selectorInspectionMode = selectorResult.mode;
    if (selectorResult.textUnavailable) {
      item.selectorTextInspectionSkipped = true;
    }
    if (Object.keys(selectorResult.errors).length) {
      item.selectorInspectionErrors = selectorResult.errors;
    }
  } else {
    item.selectorInspectionSkipped = true;
    if (!selectors.length) {
      item.selectorInspectionSkipReason = 'no selectors configured (--selector or config.selectors)';
    }
  }

  if (args.inspectPageData) {
    const nativeResult = await tryWithTimeout(
      () => page.data(),
      Math.min(args.inspectionTimeout, 1200),
      'Page data inspection'
    );
    if (nativeResult.ok) {
      item.pageData = nativeResult.value;
      item.pageDataSource = 'miniprogram-automator';
    } else {
      const fallbackResult = await tryWithTimeout(
        () => queryPageData(miniProgram),
        args.inspectionTimeout,
        'Page data evaluate fallback'
      );
      if (fallbackResult.ok) {
        item.pageData = fallbackResult.value;
        item.pageDataSource = 'miniProgram.evaluate';
      } else {
        item.pageDataError = fallbackResult.error.message;
      }
    }
    if (item.pageData) {
      if (item.pageData && item.pageData.messages) {
        item.pageData.messages = item.pageData.messages.slice(-6);
      }
    }
  } else {
    item.pageDataSkipped = true;
  }
  return item;
}

async function maybeAcceptPrivacy(page, selector) {
  if (!selector) return;
  const agree = await withTimeout(() => page.$(selector), 5000, `Privacy selector ${selector}`);
  if (agree) {
    await withTimeout(() => agree.tap(), 5000, 'Privacy agree tap');
    await page.waitFor(800);
  }
}

async function runRoutes(miniProgram, args, selectors) {
  const results = [];
  for (let index = 0; index < args.routes.length; index += 1) {
    const route = args.routes[index];
    const page = await withTimeout(() => miniProgram.reLaunch(route), 30000, `reLaunch ${route}`);
    await page.waitFor(args.wait);
    results.push(await capture(miniProgram, page, args.outDir, safeLabel(route, index), selectors, args));
  }
  return results;
}

function evaluateInteractionChecks(step, action) {
  const expected = step.expect || { componentDataChanged: true };
  const checks = { handlerInvoked: action.handlerInvoked === true };
  if (Object.hasOwn(expected, 'componentDataChanged')) {
    checks.componentDataChanged = action.componentDataChanged === expected.componentDataChanged;
  }
  if (Object.hasOwn(expected, 'screenshotChanged')) {
    checks.screenshotChanged = action.screenshotChanged === expected.screenshotChanged;
  }
  if (expected.route) checks.route = normalizeRoute(action.routeAfter) === normalizeRoute(expected.route);
  return { expected, checks, passed: Object.values(checks).every(Boolean) };
}

function safeStepName(step, index) {
  const raw = step.label || `${step.action || 'action'}-${index + 1}`;
  return raw.replace(/[^A-Za-z0-9\u4e00-\u9fff_-]+/g, '-');
}

async function runInteractionFlow(miniProgram, args, selectors, flow) {
  if (!flow.route || !Array.isArray(flow.steps) || !flow.steps.length) {
    throw new Error('Interaction flow needs route and a non-empty steps array.');
  }
  const results = [];
  let page = await withTimeout(() => miniProgram.reLaunch(flow.route), 30000, `reLaunch ${flow.route}`);
  await page.waitFor(args.wait);
  let beforeCapture = await capture(miniProgram, page, args.outDir, '01-interaction-before', selectors, args);
  results.push(beforeCapture);

  for (let index = 0; index < flow.steps.length; index += 1) {
    const step = flow.steps[index];
    const stepName = safeStepName(step, index);
    const action = {
      label: `interaction-${stepName}`,
      type: 'interaction',
      action: step.action || 'tap',
      component: step.component || '',
      selector: step.selector || '',
      routeBefore: page.path,
      beforeScreenshot: beforeCapture.screenshot,
      handlerInvoked: false,
      passed: false
    };
    try {
      if (action.action !== 'tap') throw new Error(`暂不支持的交互动作：${action.action}`);
      if (!step.component) throw new Error('uni-app 深层交互步骤必须提供 component');
      if (!step.selector) throw new Error('交互步骤必须提供 selector');

      const component = await findUniComponent(miniProgram, step.component, step.componentIndex);
      const wxmlPath = componentWxmlPath(args.project, component.scopeIs);
      const binding = resolveTapBinding(fs.readFileSync(wxmlPath, 'utf8'), step.selector);
      const invocation = await invokeUniTap(miniProgram, component, binding);
      action.handlerInvoked = true;
      action.componentName = component.name;
      action.componentPath = component.scopeIs;
      action.componentIndex = component.componentIndex;
      action.wxmlPath = wxmlPath;
      action.matchedNode = {
        tag: binding.tag,
        text: binding.text,
        eventAttribute: binding.eventAttribute,
        eventExpression: binding.eventExpression || binding.eventLiteral,
        loopIndex: binding.loopIndex
      };
      action.handlerName = invocation.handlerName;
      action.eventDataset = invocation.dataset;

      await page.waitFor(Number(step.wait ?? 600));
      page = await withTimeout(() => miniProgram.currentPage(), 10000, 'currentPage after step');
      action.routeAfter = page.path;
      if (normalizeRoute(action.routeAfter) === normalizeRoute(action.routeBefore)) {
        try {
          const afterData = await readUniComponentData(miniProgram, component);
          action.changedComponentDataKeys = changedTopLevelKeys(invocation.before, afterData);
          action.componentDataChanged = action.changedComponentDataKeys.length > 0;
        } catch (error) {
          if (!String(error?.message || error).includes('component instance disappeared')) throw error;
          action.changedComponentDataKeys = ['$component-unmounted'];
          action.componentDataChanged = true;
          action.componentDataUnavailable = '点击后旧组件已正常卸载';
        }
      } else {
        action.changedComponentDataKeys = [];
        action.componentDataChanged = false;
        action.componentDataUnavailable = '点击后页面已跳转';
      }

      const afterCapture = await capture(
        miniProgram,
        page,
        args.outDir,
        `${String(index + 2).padStart(2, '0')}-${stepName}-after`,
        selectors,
        args
      );
      action.afterScreenshot = afterCapture.screenshot;
      action.screenshotChanged = hashFile(action.beforeScreenshot) !== hashFile(action.afterScreenshot);
      Object.assign(action, evaluateInteractionChecks(step, action));
      results.push(action, afterCapture);
      beforeCapture = afterCapture;
    } catch (error) {
      action.error = error && error.message ? error.message : String(error);
      action.routeAfter = page.path;
      results.push(action);
    }
  }
  return results;
}

async function runConfiguredFlow(miniProgram, args, selectors, config, name) {
  const flow = config.flows && config.flows[name];
  if (flow && !Array.isArray(flow) && flow.route && Array.isArray(flow.steps)) {
    return runInteractionFlow(miniProgram, args, selectors, flow);
  }
  const routes = Array.isArray(flow) ? flow : config.routes;
  if (!Array.isArray(routes) || !routes.length) {
    throw new Error(`Flow "${name}" needs config.flows.${name} or config.routes as a route array.`);
  }
  args.routes = routes;
  return runRoutes(miniProgram, args, selectors);
}

// 优先轮询 typing 指示器消失（回复完成即提前结束）；未配置 typingSelector 时退回固定等待
async function waitForAiReply(page, flow, capMs) {
  const typingSelector = flow.typingSelector;
  if (!typingSelector) {
    await page.waitFor(capMs);
    return;
  }
  const deadline = Date.now() + capMs;
  while (Date.now() < deadline) {
    await page.waitFor(1000);
    const probe = await tryWithTimeout(() => page.$(typingSelector), 3000, 'AI typing probe');
    if (!probe.ok || !probe.value) return;
  }
}

async function runAi(miniProgram, args, selectors, config) {
  const flow = config.flows && config.flows.ai;
  if (!flow || !flow.route) {
    throw new Error('AI flow needs config.flows.ai.route.');
  }
  const results = [];
  let page;
  if (flow.welcomeRoute) {
    page = await withTimeout(() => miniProgram.reLaunch(flow.welcomeRoute), 30000, `reLaunch ${flow.welcomeRoute}`);
    await page.waitFor(args.wait);
    await maybeAcceptPrivacy(page, flow.privacyAgreeSelector);
  }
  page = await withTimeout(() => miniProgram.reLaunch(flow.route), 30000, `reLaunch ${flow.route}`);
  await page.waitFor(args.wait);
  results.push(await capture(miniProgram, page, args.outDir, '01-ai-before', selectors, args));

  const input = await withTimeout(() => page.$(flow.inputSelector || 'textarea'), 5000, 'AI input selector');
  const send = await withTimeout(() => page.$(flow.sendSelector || 'button'), 5000, 'AI send selector');
  if (input && send) {
    await withTimeout(() => input.input(args.aiQuestion || '用一句话解释这个页面'), 5000, 'AI input fill');
    await withTimeout(() => send.tap(), 5000, 'AI send tap');
    await waitForAiReply(page, flow, Number(process.env.WECHAT_AI_WAIT_MS || 26000));
    page = await withTimeout(() => miniProgram.currentPage(), 10000, 'currentPage after send');
    results.push(await capture(miniProgram, page, args.outDir, '02-ai-after-send', selectors, args));
  } else {
    results.push({
      label: '02-ai-input-missing',
      route: page.path,
      error: 'AI flow input or send selector not found',
      inputSelector: flow.inputSelector || 'textarea',
      sendSelector: flow.sendSelector || 'button'
    });
  }
  return results;
}

async function probeReady(miniProgram) {
  const probe = await tryWithTimeout(() => miniProgram.currentPage(), 25000, 'Readiness probe');
  return probe.ok && probe.value && probe.value.path ? probe.value : null;
}

// 产物完整性自检：核对 app.json 注册的每个页面都有 .wxml（与 DevTools 编译检查同逻辑）。
// 编译产物损坏/过期时该错误只显示在 IDE 内，CLI 输出不带它；先静态自检才能把
// "产物坏了"和"没编译/会话没就绪"区分开，前者重试启动链路永远无效。
function verifyCompiledPages(projectPath) {
  const appJsonPath = path.join(projectPath, 'app.json');
  if (!fs.existsSync(appJsonPath)) return null;
  let app;
  try {
    app = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  } catch (err) {
    return [`app.json 解析失败：${err.message}`];
  }
  const missing = [];
  for (const page of app.pages || []) {
    if (!fs.existsSync(path.join(projectPath, `${page}.wxml`))) missing.push(`${page}.wxml`);
  }
  for (const sub of [...(app.subPackages || []), ...(app.subpackages || [])]) {
    for (const page of sub.pages || []) {
      const file = `${sub.root}/${page}.wxml`;
      if (!fs.existsSync(path.join(projectPath, file))) missing.push(file);
    }
  }
  return missing;
}

// M3：cli auto 不会触发编译，模拟器未渲染时"连上但一切命令挂起"。
// 探针失败先自检产物完整性：产物损坏直接快速失败（重试启动无效），产物完好才走 cli open 补编译；
// 仍失败报错指向 session.sh；登录过期（code 10）直接报错不重试
async function ensureSimulatorReady(miniProgram, cliPath, projectPath) {
  if (await probeReady(miniProgram)) return;
  const missingPages = verifyCompiledPages(projectPath);
  if (missingPages !== null && missingPages.length) {
    throw new Error('编译产物不完整，模拟器必然编译失败，重试启动链路无效。缺失页面文件:\n  '
      + missingPages.join('\n  ')
      + '\nuni-app 项目请在项目根重新构建（日常验证 npm run dev:mp-weixin，发布验证 npm run build:mp-weixin，--project 指向对应产物目录）；原生项目检查这些文件是否被误删。');
  }
  if (missingPages === null) {
    throw new Error(`--project 目录下没有 app.json：${projectPath}。`
      + '请指向编译产物目录：native 为项目根或 miniprogramRoot；uni-app 为 dist/dev/mp-weixin（日常）或 dist/build/mp-weixin（发布）。');
  }
  console.log('Simulator not responding (probably not compiled), running cli open to trigger compile...');
  spawnSync('bash', ['-lc', 'timeout 80 "$WQA_CLI" open --project "$WQA_PROJECT" >/tmp/wdt-open.log 2>&1; exit 0'], {
    encoding: 'utf8',
    env: { ...process.env, WQA_CLI: cliPath, WQA_PROJECT: projectPath },
    timeout: 90000
  });
  let openLog = '';
  try {
    openLog = fs.readFileSync('/tmp/wdt-open.log', 'utf8');
  } catch (err) {
    // open 日志读取失败不阻塞，交由探针裁决
  }
  if (openLog.includes('需要重新登录')) {
    throw new Error('DevTools requires re-login (code 10). Log in via the GUI, then rerun.');
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (await probeReady(miniProgram)) return;
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  throw new Error('Simulator did not become ready after cli open. Run scripts/wechat-devtools-session.sh for the full boot chain, then rerun.');
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.help) {
    console.log(usage());
    return;
  }
  if (!args.project) throw new Error('--project is required');
  args.outDir = args.outDir || path.join('/tmp', `wechat-vqa-${Date.now()}`);
  fs.mkdirSync(args.outDir, { recursive: true });

  const config = loadConfig(args.config);
  const automator = loadAutomator();
  const cliPath = args.cli || findCli();
  // selector 全部来自 --selector / config.selectors，不设项目相关的内置默认值
  const selectors = args.selectors.length ? args.selectors : (config.selectors || []);

  const port = args.port || Number(process.env.WECHAT_PORT || 29431);

  let miniProgram;
  const connectedToExisting = spawnSync('bash', ['-lc', `ss -tln 2>/dev/null | grep -q ":${port} "`]).status === 0;
  if (connectedToExisting) {
    const lastProject = readLastSessionProject();
    if (lastProject && lastProject !== path.resolve(args.project)) {
      throw new Error(`端口 ${port} 上的自动化会话属于其他工程（${lastProject}），`
        + '而 WXML 解析与交互断言必须与 --project 的编译产物一致。'
        + `请先运行 bash scripts/wechat-devtools-session.sh ${path.resolve(args.project)} 重建会话，或用 --port 换端口。`);
    }
    console.log(`Port ${port} detected in use, connecting to existing auto session...`);
    const wsEndpoint = `ws://127.0.0.1:${port}`;
    try {
      miniProgram = await withTimeout(
        () => automator.connect({ wsEndpoint }),
        30000,
        'Automator connect'
      );
    } catch (connectErr) {
      console.error(`Failed to connect on port ${port}: ${connectErr.message}`);
      console.error('The auto server may not be running. Try running wechat-devtools-session.sh first, or use a different --port.');
      throw connectErr;
    }
  } else {
    ensureIdeRunning();
    miniProgram = await automator.launch({
      cliPath,
      projectPath: args.project,
      port,
      timeout: 60000,
      args: ['--lang', 'zh']
    });
  }

  try {
    attachSimulatorDiagnostics(miniProgram);
    await ensureSimulatorReady(miniProgram, cliPath, args.project);
    if (args.evalFile) {
      const seed = require(path.resolve(args.evalFile));
      await withTimeout(() => seed(miniProgram), 60000, 'eval-file seed');
    }
    let results;
    if (args.flow === 'ai') results = await runAi(miniProgram, args, selectors, config);
    else if (args.flow !== 'routes') results = await runConfiguredFlow(miniProgram, args, selectors, config, args.flow);
    else {
      if (!args.routes.length) throw new Error('Provide at least one --route, or use --config with --flow <name>.');
      results = await runRoutes(miniProgram, args, selectors);
    }
    // 逐步骤捕获的失败（item.error / passed=false）不算通过，退出码非零
    const ok = !results.some((item) => item.error || item.passed === false);
    if (!ok) {
      // 成批 "not callable"/组件找不到 通常是逻辑层陈旧（产物重建后 cli open 不刷新已加载
      // JS），也可能是 config 的组件/选择器与当前编译产物不符——两种处置都提示，不武断定论
      const failed = results.filter((item) => item.error);
      if (failed.length >= 2 && failed.every((item) => /not callable|找不到/.test(String(item.error)))) {
        console.warn('提示: 失败模式疑似模拟器逻辑层陈旧或 config 与编译产物不符。'
          + '处置: ① bash scripts/wechat-devtools-session.sh <项目路径> 全量清理冷启动后重跑；'
          + '② 若冷启动后仍失败，核对 config 的 component/selector 是否与当前产物一致。');
      }
    }
    const summaryPath = path.join(args.outDir, 'summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify({ ok, cliPath, project: args.project, outDir: args.outDir, results }, null, 2));
    console.log(JSON.stringify({ ok, summaryPath, outDir: args.outDir, results }, null, 2));
    if (!ok) process.exitCode = 1;
  } finally {
    try {
      if (connectedToExisting) {
        // 复用 session.sh 的保活会话：只断连，不 close（close 会拆掉 IDE 上的会话，破坏复用）
        await withTimeout(() => miniProgram.disconnect(), 5000, 'Automator disconnect');
      } else {
        await withTimeout(() => miniProgram.close(), 5000, 'Automator close');
      }
    } catch (err) {
      console.warn(err.message);
      try {
        miniProgram.disconnect();
      } catch (disconnectError) {
        console.warn(disconnectError.message);
      }
    }
  }
}

module.exports = {
  parseWxml,
  parseSelector,
  findWxmlTarget,
  resolveTapBinding,
  changedTopLevelKeys,
  evaluateInteractionChecks,
  normalizeRoute,
  describeFailure,
  attachSimulatorDiagnostics
};

if (require.main === module) {
  // IDE 侧推送的错误帧经 automator 可能变成无 message 的拒绝/异常；兜底转成可读诊断并
  // 非零退出，避免进程带着一句 "Uncaught [object Object]" 崩掉、留下不可诊断的现场。
  process.on('unhandledRejection', (reason) => {
    console.error(`[wechat-visual-qa] unhandled rejection: ${describeFailure(reason)}`);
    process.exit(1);
  });
  process.on('uncaughtException', (error) => {
    console.error(`[wechat-visual-qa] uncaught exception: ${describeFailure(error)}`);
    process.exit(1);
  });
  main().catch((error) => {
    console.error(describeFailure(error));
    process.exit(1);
  });
}
