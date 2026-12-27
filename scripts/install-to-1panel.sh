#!/usr/bin/env bash
# 将 ban-sky/appstore 的应用安装/更新到 1Panel 本地应用目录。
#
# 可调环境变量：
#   PANEL_BASE_DIR            1Panel 安装父目录（如 /opt）或数据目录（如 /opt/1panel）
#   PANEL_DIR                 同 PANEL_BASE_DIR
#   APPSTORE_DIR              已下载/克隆的 appstore 仓库目录，设置后不联网下载
#   APPSTORE_ARCHIVE_URL      仓库压缩包地址，默认 GitHub main.tar.gz
#   APPSTORE_GIT_URL          git clone 地址，默认 https://github.com/ban-sky/appstore.git
set -Eeuo pipefail

REPO="ban-sky/appstore"
BRANCH="main"
ARCHIVE_URL="${APPSTORE_ARCHIVE_URL:-https://github.com/${REPO}/archive/refs/heads/${BRANCH}.tar.gz}"
GIT_URL="${APPSTORE_GIT_URL:-https://github.com/${REPO}.git}"
TMP_DIR=""

info() { printf '[appstore] %s\n' "$*"; }
warn() { printf '[appstore] 警告：%s\n' "$*" >&2; }
die() { printf '[appstore] 错误：%s\n' "$*" >&2; exit 1; }
cleanup() { if [ -n "$TMP_DIR" ]; then rm -rf -- "$TMP_DIR"; fi; }
trap cleanup EXIT

if [ "${1:-}" = "-h" ] || [ "${1:-}" = "--help" ]; then
  cat <<'EOF'
用法：bash install-to-1panel.sh

自动探测 1Panel 的 resource/apps/local 目录，并把本项目 apps/ 下的应用复制进去。
可用环境变量：
  PANEL_BASE_DIR        手动指定 1Panel 安装父目录或数据目录
  APPSTORE_DIR          使用本地已下载的 appstore 仓库目录
  APPSTORE_ARCHIVE_URL  覆盖仓库压缩包下载地址（例如内网镜像）
  APPSTORE_GIT_URL      覆盖 git 仓库地址
EOF
  exit 0
fi

# 接受“安装父目录”（/opt）或“1Panel 数据目录”（/opt/1panel）。
panel_data_dir_from() {
  local raw="${1%/}"
  [ -n "$raw" ] || return 1
  if [ -d "$raw/resource/apps" ] || [ -f "$raw/db/core.db" ]; then
    printf '%s\n' "$raw"
    return 0
  fi
  if [ -d "$raw/1panel/resource" ] || [ -f "$raw/1panel/db/core.db" ]; then
    printf '%s\n' "$raw/1panel"
    return 0
  fi
  if [ -d "$raw/1panel" ]; then
    printf '%s\n' "$raw/1panel"
    return 0
  fi
  return 1
}

detect_panel_data_dir() {
  local explicit="${PANEL_BASE_DIR:-${PANEL_DIR:-}}"
  local control base found raw

  if [ -n "$explicit" ]; then
    if raw="$(panel_data_dir_from "$explicit")"; then
      printf '%s\n' "$raw"
      return 0
    fi
    warn "指定的目录 $explicit 下没有找到 1Panel，继续自动探测"
  fi

  control="$(command -v 1pctl 2>/dev/null || true)"
  if [ -n "$control" ] && [ -f "$control" ]; then
    base="$(grep -m1 '^BASE_DIR=' "$control" 2>/dev/null | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"
    if [ -n "$base" ] && raw="$(panel_data_dir_from "$base")"; then
      printf '%s\n' "$raw"
      return 0
    fi
  fi

  for base in /opt /usr/local /www /data /srv; do
    if raw="$(panel_data_dir_from "$base")"; then
      printf '%s\n' "$raw"
      return 0
    fi
  done

  # 自定义安装目录的最后兜底：在当前文件系统内查找 1Panel 资源目录。
  found="$(find / -xdev -maxdepth 7 -type d -path '*/1panel/resource/apps' 2>/dev/null | head -n1 || true)"
  if [ -n "$found" ]; then
    printf '%s\n' "${found%/resource/apps}"
    return 0
  fi
  return 1
}

PANEL_DATA_DIR="$(detect_panel_data_dir || true)"
if [ -z "$PANEL_DATA_DIR" ]; then
  die "没有找到 1Panel 安装目录。请确认 1Panel 已安装并启动，或执行：PANEL_BASE_DIR=/实际安装父目录 bash install-to-1panel.sh（默认父目录通常为 /opt）"
fi

LOCAL_APPS_DIR="${PANEL_DATA_DIR%/}/resource/apps/local"
case "$LOCAL_APPS_DIR" in
  /resource/apps/local) die "解析到的 1Panel 目录无效：$PANEL_DATA_DIR" ;;
esac

mkdir -p -- "$LOCAL_APPS_DIR" || die "无法创建本地应用目录：$LOCAL_APPS_DIR"
[ -w "$LOCAL_APPS_DIR" ] || die "当前用户对 $LOCAL_APPS_DIR 没有写权限，请用 root 执行（1Panel 计划任务中不要选择其他执行用户）"

info "1Panel 数据目录：$PANEL_DATA_DIR"
info "本地应用目录：$LOCAL_APPS_DIR"

# 清理旧版脚本留在本地应用目录里的临时克隆目录。
if [ -e "$LOCAL_APPS_DIR/appstore-localApps" ]; then
  rm -rf -- "$LOCAL_APPS_DIR/appstore-localApps"
  info "已清理旧的临时目录 appstore-localApps"
fi

download_file() {
  local url="$1" out="$2"
  if command -v curl >/dev/null 2>&1; then
    curl -fL --retry 2 --retry-delay 2 --connect-timeout 10 --max-time 120 -sS -o "$out" "$url"
  elif command -v wget >/dev/null 2>&1; then
    wget -q --timeout=20 --tries=2 -O "$out" "$url"
  else
    return 127
  fi
}

SOURCE_DIR="${APPSTORE_DIR:-}"
if [ -z "$SOURCE_DIR" ] && [ -n "${BASH_SOURCE[0]:-}" ]; then
  SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
  if [ -f "$SCRIPT_DIR/../apps/dsh-custom/data.yml" ]; then
    SOURCE_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
  fi
fi

if [ -z "$SOURCE_DIR" ]; then
  TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/appstore-install.XXXXXX")"
  info "正在下载 $ARCHIVE_URL"
  if download_file "$ARCHIVE_URL" "$TMP_DIR/appstore.tar.gz" \
    && tar -xzf "$TMP_DIR/appstore.tar.gz" -C "$TMP_DIR"; then
    for dir in "$TMP_DIR"/*/; do
      if [ -f "$dir/apps/dsh-custom/data.yml" ]; then
        SOURCE_DIR="${dir%/}"
        break
      fi
    done
  fi
  if [ -z "$SOURCE_DIR" ] && command -v git >/dev/null 2>&1; then
    warn "压缩包下载或解压失败，尝试 git clone"
    if git clone --depth 1 --branch "$BRANCH" "$GIT_URL" "$TMP_DIR/repo"; then
      SOURCE_DIR="$TMP_DIR/repo"
    fi
  fi
  if [ -z "$SOURCE_DIR" ]; then
    die "无法获取 appstore 仓库（服务器可能无法访问 GitHub，或缺少 curl/wget/git）。可先在可联网机器下载仓库后执行：APPSTORE_DIR=/path/to/appstore bash install-to-1panel.sh，或用 APPSTORE_ARCHIVE_URL 指定可用镜像地址"
  fi
fi

[ -d "$SOURCE_DIR/apps" ] || die "源码目录缺少 apps：$SOURCE_DIR"
[ -f "$SOURCE_DIR/apps/dsh-custom/data.yml" ] || die "源码目录不是 ban-sky/appstore：$SOURCE_DIR"

installed=0
for app_dir in "$SOURCE_DIR"/apps/*; do
  [ -d "$app_dir" ] || continue
  app_name="$(basename "$app_dir")"
  case "$app_name" in .*) continue ;; esac
  if [ ! -f "$app_dir/data.yml" ] || [ ! -f "$app_dir/logo.png" ]; then
    warn "跳过不完整的应用：$app_name"
    continue
  fi
  target="$LOCAL_APPS_DIR/$app_name"
  staging="$LOCAL_APPS_DIR/.appstore-install-$app_name-$$"
  rm -rf -- "$staging"
  cp -a -- "$app_dir" "$staging"
  rm -rf -- "$target"
  mv -- "$staging" "$target"
  installed=$((installed + 1))
  info "已安装/更新：$app_name → $target"
done

if [ "$installed" -eq 0 ]; then
  die "没有找到可安装的应用"
fi

info "完成：已处理 $installed 个应用"
info "当前本地应用目录内容："
ls -1 -- "$LOCAL_APPS_DIR"
info "下一步：在 1Panel 打开「应用商店」→ 点击「同步本地应用」→ 在筛选里确认勾选「本地应用」。"
