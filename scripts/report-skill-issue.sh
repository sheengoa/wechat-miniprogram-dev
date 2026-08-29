#!/usr/bin/env bash
# skill 能力问题反馈：向 GitHub 仓库提 issue，支撑 skill 持续优化。
# 判定标准（什么该提/什么不该提）与内容红线见 SKILL.md「问题反馈」节。
# 用法: report-skill-issue.sh --title "<标题>" --body-file <正文.md> [--dry-run]
# 流程: 敏感信息红线自检 → gh 可用性（不可用降级为输出手动提单内容）→ 按标题查重 → 创建
set -uo pipefail

REPO="sheengoa/wechat-miniprogram-dev"
ISSUES_URL="https://github.com/${REPO}/issues/new"
SECRET_PATTERN='appsecret|private[_-]?key|BEGIN (RSA|EC)? ?PRIVATE|wx[0-9a-f]{12,}'

title=""
body_file=""
dry_run=0
while [ $# -gt 0 ]; do
  case "$1" in
    --title) title="${2:-}"; shift 2 ;;
    --body-file) body_file="${2:-}"; shift 2 ;;
    --dry-run) dry_run=1; shift ;;
    *) echo "未知参数: $1"; echo "用法: $0 --title <标题> --body-file <正文.md> [--dry-run]"; exit 1 ;;
  esac
done

[ -n "$title" ] || { echo "错误: 缺少 --title"; exit 1; }
{ [ -n "$body_file" ] && [ -f "$body_file" ]; } || { echo "错误: 缺少 --body-file 或文件不存在"; exit 1; }

# 红线自检：issue 是公开内容，疑似 appid/密钥/AppSecret 一律拒绝，由调用方删改后重试
if grep -nEiq "$SECRET_PATTERN" "$body_file"; then
  echo "拒绝提交：正文疑似包含敏感信息（appid/密钥/AppSecret）。请删除后重试（红线见 SKILL.md「问题反馈」）。命中位置："
  grep -nEi "$SECRET_PATTERN" "$body_file" | head -5
  exit 1
fi

# 认证来源（按优先级）：gh 本地登录态（gh auth login）> GH_TOKEN / GITHUB_TOKEN 环境变量（gh 原生识别，无需交互登录）。
# 两者都不可用或无 gh 时降级：生成 issues/new 预填链接（打开即见标题正文，确认即可提交，零工具依赖），
# node 不可用无法编码 URL 时退回纯文本。skill 各工具的前提环境含 Node.js，编码通常可用。

url_encode() {
  printf '%s' "$1" | node -e 'let d="";process.stdin.setEncoding("utf8");process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>process.stdout.write(encodeURIComponent(d)))' 2>/dev/null
}

print_manual() {
  local enc_title enc_body
  enc_title=$(url_encode "$title")
  enc_body=$(url_encode "$(cat "$body_file")")
  if [ -n "$enc_title" ] && [ -n "$enc_body" ]; then
    echo "--- 一键提单（已预填标题与正文，打开确认提交即可）---"
    echo "${ISSUES_URL}?title=${enc_title}&body=${enc_body}"
  fi
  echo "--- 标题 ---"
  echo "$title"
  echo "--- 正文 ---"
  cat "$body_file"
}

if ! command -v gh >/dev/null 2>&1; then
  echo "gh 未安装，降级为网页提单（无凭据要求）。请打开下方链接确认提交："
  print_manual
  exit 2
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "gh 未登录且未设置 GH_TOKEN/GITHUB_TOKEN，降级为网页提单（可先 gh auth login 或 export GH_TOKEN=<token> 后重试自动提交）。请打开下方链接确认提交："
  print_manual
  exit 2
fi

# 查重（只读）：同标题 issue 已存在则不重复提
existing=$(gh issue list -R "$REPO" --state all --search "\"${title}\" in:title" --json number,title 2>/dev/null || echo "[]")
if [ -n "$existing" ] && [ "$existing" != "[]" ]; then
  echo "已存在同标题 issue，不重复提交（可到该 issue 下补充信息）："
  echo "$existing"
  exit 0
fi

if [ "$dry_run" = 1 ]; then
  echo "[dry-run] 查重通过，将执行: gh issue create -R $REPO --title <标题> --body-file <正文>"
  print_manual
  exit 0
fi

url=$(gh issue create -R "$REPO" --title "$title" --body-file "$body_file")
echo "issue 已创建: $url"
