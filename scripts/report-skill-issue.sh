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

print_manual() {
  echo "--- 标题 ---"
  echo "$title"
  echo "--- 正文 ---"
  cat "$body_file"
  echo "--- 手动提交 ---"
  echo "$ISSUES_URL"
}

if ! command -v gh >/dev/null 2>&1; then
  echo "gh 未安装，降级为手动提单。请将以下内容提交到仓库 issues："
  print_manual
  exit 2
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "gh 未登录（先 gh auth login），降级为手动提单。请将以下内容提交到仓库 issues："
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
