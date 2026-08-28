#!/usr/bin/env node
const fs = require('fs');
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
  --selector <css>     Extra selector to capture text/box. Can repeat.
  --wait <ms>          Wait after route launch before capture. Defaults to 1500.
  --inspection-timeout <ms>
                       Max wait for selector or page-data inspection. Defaults to 3000.
  --no-selector-inspection
                       Capture screenshots without reading selector text/boxes.
  --no-page-data       Capture screenshots without reading page data.
  --eval-file <path>   JS file exporting async function(miniProgram) to seed state.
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

function findCli() {
  if (process.env.WECHAT_CLI && fs.existsSync(process.env.WECHAT_CLI)) return process.env.WECHAT_CLI;
  const shell = "find /tmp/appimage_extracted_* -maxdepth 2 -path '*/bin/wechat-devtools-cli' -type f 2>/dev/null | head -1";
  const found = spawnSync('bash', ['-lc', shell], { encoding: 'utf8' }).stdout.trim();
  if (found) return found;
  const appImage = '/home/ao/.local/bin/wechat-devtools.AppImage';
  if (fs.existsSync(appImage)) {
    spawnSync('bash', ['-lc', `nohup ${appImage} --appimage-extract-and-run >/tmp/wechat-devtools.log 2>&1 &`]);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 6000);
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
  await miniProgram.screenshot({ path: file });
  const item = {
    label,
    route: page.path,
    screenshot: file,
    texts: {},
    boxes: {}
  };

  if (args.inspectSelectors) {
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
  const agree = await page.$(selector);
  if (agree) {
    await agree.tap();
    await page.waitFor(800);
  }
}

async function runRoutes(miniProgram, args, selectors) {
  const results = [];
  for (let index = 0; index < args.routes.length; index += 1) {
    const route = args.routes[index];
    const page = await miniProgram.reLaunch(route);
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

async function runAi(miniProgram, args, selectors, config) {
  const flow = config.flows && config.flows.ai;
  if (!flow || !flow.route) {
    throw new Error('AI flow needs config.flows.ai.route.');
  }
  const results = [];
  let page;
  if (flow.welcomeRoute) {
    page = await miniProgram.reLaunch(flow.welcomeRoute);
    await page.waitFor(args.wait);
    await maybeAcceptPrivacy(page, flow.privacyAgreeSelector);
  }
  page = await miniProgram.reLaunch(flow.route);
  await page.waitFor(args.wait);
  results.push(await capture(miniProgram, page, args.outDir, '01-ai-before', selectors, args));

  const input = await page.$(flow.inputSelector || 'textarea');
  const send = await page.$(flow.sendSelector || 'button');
  if (input && send) {
    await input.input(args.aiQuestion || '用一句话解释这个页面');
    await send.tap();
    await page.waitFor(Number(process.env.WECHAT_AI_WAIT_MS || 26000));
    page = await miniProgram.currentPage();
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
  const selectors = args.selectors.length ? args.selectors : (config.selectors || [
    '.page-topbar',
    '.topbar-title',
    '.ai-title',
    '.question',
    '.composer',
    '.error',
    '.typing'
  ]);

  const port = args.port || Number(process.env.WECHAT_PORT || 29431);

  let miniProgram;
  const portInUse = spawnSync('bash', ['-lc', `ss -tln 2>/dev/null | grep -q ":${port} "`]).status === 0;
  if (portInUse) {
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
    miniProgram = await automator.launch({
      cliPath,
      projectPath: args.project,
      port,
      timeout: 60000,
      args: ['--lang', 'zh']
    });
  }

  try {
    if (args.evalFile) {
      const seed = require(path.resolve(args.evalFile));
      await seed(miniProgram);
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
      await withTimeout(() => miniProgram.close(), 5000, 'Automator close');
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
