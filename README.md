# 1Panel 第三方应用商店（ZeroTier / DeepSeek Harness）

[![Build ZeroTier image](https://github.com/ban-sky/appstore/actions/workflows/build-zerotier.yml/badge.svg)](https://github.com/ban-sky/appstore/actions/workflows/build-zerotier.yml)
[![Sync dsh-custom app](https://github.com/ban-sky/appstore/actions/workflows/sync-dsh-custom.yml/badge.svg)](https://github.com/ban-sky/appstore/actions/workflows/sync-dsh-custom.yml)

本仓库沿用 [okxlin/appstore](https://github.com/okxlin/appstore) 的目录结构与 `data.yml` 规范，收录 ZeroTier 相关应用与 DeepSeek Harness 自托管版。

## 应用列表

| 应用 | 当前版本 | 说明 |
| --- | --- | --- |
| [zerotier-one](apps/zerotier-one) | `1.16.2` | 多点虚拟化网络解决方案（A Smart Ethernet Switch for Earth） |
<!-- zerotier-planet:begin -->
| [zerotier-planet](apps/zerotier-planet) | `2.0.15` | 自托管 ZeroTier planet + 控制器 |
<!-- zerotier-planet:end -->
<!-- dsh-custom:begin -->
| [dsh-custom](apps/dsh-custom) | `0.3.0-rc.5` | DeepSeek Harness 自托管版：优化登录页与安全会话 |
<!-- dsh-custom:end -->

## 安装到 1Panel

在 1Panel 中新建类型为 `Shell 脚本` 的计划任务，或直接在终端执行（按实际 1Panel 安装目录修改 `PANEL_BASE_DIR`）：

```bash
set -euo pipefail

PANEL_BASE_DIR="/opt" # 按实际的 1Panel 安装根目录修改
LOCAL_APPS_DIR="$PANEL_BASE_DIR/1panel/resource/apps/local"
IMPORT_DIR="$LOCAL_APPS_DIR/appstore-localApps"

[ -d "$LOCAL_APPS_DIR" ] || { echo "本地应用目录不存在：$LOCAL_APPS_DIR" >&2; exit 1; }

git clone -b main https://github.com/ban-sky/appstore "$IMPORT_DIR"
cp -a "$IMPORT_DIR/apps/." "$LOCAL_APPS_DIR/"

find "$IMPORT_DIR" -xdev -mindepth 1 -delete
rmdir "$IMPORT_DIR"
```

执行完成后，在 1Panel 应用商店中刷新本地应用。

## 镜像与应用

### ZeroTier

上游 `zerotier/zerotier` 官方镜像停留在 `1.14.2`，因此本仓库通过 GitHub Actions 使用 ZeroTier 官方 `Dockerfile.release` 与官方 Debian 软件源构建镜像，构建和发布都在 GitHub 完成：

- `ghcr.io/ban-sky/zerotier:1.16.2`
- `ghcr.io/ban-sky/zerotier:latest`

构建流程见 [build-zerotier.yml](.github/workflows/build-zerotier.yml)。

> 首次发布到 GHCR 的包默认是私有的。工作流会尝试自动改为公开；若失败，请到
> `https://github.com/users/ban-sky/packages/container/zerotier/settings` 手动将可见性改为 **Public**，
> 否则 1Panel 拉取镜像会失败。

> 镜像内为 ZeroTier 官方发布的软件包：ZeroTier Agent 采用 MPL-2.0，上游 `nonfree/` 目录中的控制器等组件采用
> ZeroTier Source-Available License（非商业用途），商业用途请遵循上游许可证：
> <https://github.com/zerotier/ZeroTierOne/blob/1.16.2/nonfree/LICENSE.md>。

### DeepSeek Harness 自托管版（dsh-custom）

- 应用 key：`dsh-custom`，与 1Panel 官方商店的 `deepseek-harness` 不冲突，可同时安装；
- 镜像：`ghcr.io/ban-sky/dsh-selfhosted:<版本>`（以及 `:latest`），版本号见上方应用列表，支持 `linux/amd64` 与 `linux/arm64`；
- 构建与发布流水线在 [ban-sky/dsh-selfhosted](https://github.com/ban-sky/dsh-selfhosted)：官方版本发布后自动打版本标签、由 GitHub Actions 构建多架构镜像并发布 Release；
- 本仓库的 [sync-dsh-custom.yml](.github/workflows/sync-dsh-custom.yml) 每 6 小时检查一次上游最新 Release，校验 `SHA256SUMS` 后更新 `apps/dsh-custom` 的版本目录、`latest/` 与上方应用列表中的版本号；
- 登录方式为独立的 HTTPS 登录页（用户名 + 密码、安全会话 Cookie），不再使用 HTTP Basic Auth 弹窗。

> 与 ZeroTier 相同，`ghcr.io/ban-sky/dsh-selfhosted` 首次发布时可能为私有。若工作流的匿名拉取校验失败，请到
> `https://github.com/users/ban-sky/packages/container/dsh-selfhosted/settings` 将可见性改为 **Public**，再重新运行上游仓库的 Release 工作流。

## 更新应用版本

- **dsh-custom**：由 `.github/workflows/sync-dsh-custom.yml` 自动同步，无需手动修改；也可在 Actions 页面手动触发 `Sync dsh-custom app`。
- **zerotier-one / zerotier-planet**：

1. 新建版本目录，例如 `apps/zerotier-one/1.16.3/`（以实际版本号为准），把 `docker-compose.yml` 中的镜像 tag 改为新版本号；
2. 同步 `apps/zerotier-one/latest/`；
3. 提交并推送到 `main`，GitHub Actions 会自动检测最新的版本目录并构建同 tag 的镜像。

## 目录结构

```text
.
├── .github
│   ├── scripts
│   │   └── sync-dsh-custom.mjs            # 同步上游 dsh-selfhosted Release
│   └── workflows
│       ├── build-zerotier.yml              # 构建并推送 ZeroTier GHCR 镜像
│       └── sync-dsh-custom.yml             # 定时/手动同步 dsh-custom
└── apps
    ├── dsh-custom
    │   ├── README.md
    │   ├── README_en.md
    │   ├── data.yml
    │   ├── logo.png
    │   ├── 0.3.0-rc.5/                     # 固定版本
    │   │   ├── data.yml
    │   │   └── docker-compose.yml
    │   └── latest/                         # latest 别名（镜像 tag 为 :latest）
    │       ├── data.yml
    │       └── docker-compose.yml
    ├── zerotier-one
    │   ├── README.md
    │   ├── data.yml
    │   ├── logo.png
    │   ├── 1.16.2/                         # 固定版本
    │   │   ├── .env.sample
    │   │   ├── data.yml
    │   │   └── docker-compose.yml
    │   └── latest/                         # latest 版本
    │       ├── .env.sample
    │       ├── data.yml
    │       └── docker-compose.yml
    └── zerotier-planet
        ├── README.md
        ├── README_en.md
        ├── data.yml
        ├── logo.png
        └── 2.0.15/ ...
```

## 致谢

ZeroTier 应用配置来自 [okxlin/appstore](https://github.com/okxlin/appstore)，镜像基于 [zerotier/ZeroTierOne](https://github.com/zerotier/ZeroTierOne) 官方发布文件构建；DeepSeek Harness 自托管版来自 [ban-sky/dsh-selfhosted](https://github.com/ban-sky/dsh-selfhosted)。
