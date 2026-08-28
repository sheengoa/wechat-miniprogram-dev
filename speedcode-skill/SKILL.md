---
name: speedcode-skill
description: Use when a WeChat mini program page must be verified in the real rendered runtime — DevTools automation, screenshots, selector/page-data inspection, interaction smoke tests, AI/chat flow checks, visual QA. 触发词：小程序截图、真机验证、视觉检查、页面渲染检查。
---

# Speedcode Skill

Rendered UI is the contract. Do not approve visual or interaction work from code inspection alone when a developer-tool path exists.

## Decision Rule

- **WeChat**: use the bundled automation script. Screenshot, inspect, fix, and re-run.
- **WeChat only**: this skill covers WeChat Mini Programs. Other runtimes are out of scope.

## Required Inputs

- Platform: `wechat`.
- Project root.
- Routes or a config file that declares flows.
- Output directory under `/tmp` for screenshots and `summary.json`.

## WeChat Flow

Paths below are relative to the suite repository root. If this skill is installed standalone, substitute the actual path under its installed directory.

Prepare automator:

```bash
./speedcode-skill/scripts/ensure-wechat-automator.sh
```

Capture routes:

```bash
node ./speedcode-skill/scripts/wechat-visual-qa.js \
  --project /path/to/wechat-project \
  --route /pages/index/index \
  --out-dir /tmp/speedcode-vqa
```

Selector and page-data inspection each stop after 3000 ms by default, so a stalled
DevTools inspector cannot block an already captured screenshot. For screenshot-only
checks, add `--no-selector-inspection --no-page-data`. Use
`--inspection-timeout <ms>` when a complex page needs a longer inspection window.

Run a configured flow:

```bash
node ./speedcode-skill/scripts/wechat-visual-qa.js \
  --project /path/to/wechat-project \
  --config /path/to/visual-qa.json \
  --flow full \
  --out-dir /tmp/speedcode-vqa-full
```

Run an AI/input flow:

```bash
node ./speedcode-skill/scripts/wechat-visual-qa.js \
  --project /path/to/wechat-project \
  --config /path/to/visual-qa.json \
  --flow ai \
  --ai-question "用一句话解释这个页面" \
  --out-dir /tmp/speedcode-vqa-ai
```

## Config Shape

```json
{
  "selectors": [".page-topbar", ".page-title", ".primary", ".composer"],
  "flows": {
    "full": ["/pages/index/index", "/pages/report/report"],
    "ai": {
      "welcomeRoute": "/pages/welcome/welcome",
      "route": "/pages/ai/ai",
      "inputSelector": "textarea",
      "sendSelector": ".composer button",
      "privacyAgreeSelector": ".privacy-actions button:last-child"
    }
  }
}
```

## Visual QA Standard

Open every generated screenshot before reporting success. Check:

- Native capsule, back button, title, and content do not collide.
- Buttons have stable size, centered text, and visible pressed/focus feedback.
- Inputs stay visible after typing; keyboard/composer layouts do not hide answers.
- Content breathes on mobile; no squeezed cards, crowded hero, clipped rows, or horizontal overflow.
- Sticky actions respect safe area and do not cover content.
- AI/chat flows release loading state, append the answer in the current view, and hide technical errors.

## Reporting Standard

For each issue, report route, screenshot path, visible symptom, likely cause, and exact fix. If only JSON state was inspected, say so and do not claim visual quality.

## References

- WeChat adapter details: `references/wechat-devtools.md`
