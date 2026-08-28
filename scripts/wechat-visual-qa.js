#!/usr/bin/env node
const fs = require('fs');
const os = require('os');
const path = require('path');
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
  WECHAT_PORT / WECHAT_CLI / WECHAT_AUTOMATOR_DIR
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
  if (process.env.WECHAT_CLI && fs.existsSync(process.env.WECHAT_CLI)) return process.env.WECHAT_CLI;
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

function safeLabel(route, index) {
  return `${String(index + 1).padStart(2, '0')}-${route.replace(/[\\/]/g, '-').replace(/^-/, '')}`;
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

async function runConfiguredFlow(miniProgram, args, selectors, config, name) {
  const flow = config.flows && config.flows[name];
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

// M3：cli auto 不会触发编译，模拟器未渲染时"连上但一切命令挂起"。
// 探针失败则补 cli open 触发编译后重探；仍失败报错指向 session.sh；登录过期（code 10）直接报错不重试
async function ensureSimulatorReady(miniProgram, cliPath, projectPath) {
  if (await probeReady(miniProgram)) return;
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

(async () => {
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
    const summaryPath = path.join(args.outDir, 'summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify({ cliPath, project: args.project, outDir: args.outDir, results }, null, 2));
    console.log(JSON.stringify({ ok: true, summaryPath, outDir: args.outDir, results }, null, 2));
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
})().catch((error) => {
  console.error(error && error.stack ? error.stack : error);
  process.exit(1);
});
