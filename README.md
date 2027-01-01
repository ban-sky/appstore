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
| [dsh-custom](apps/dsh-custom) | `0.4.0-rc.2` | DeepSeek Harness（DSH）自托管版：优化登录页与安全会话 |
<!-- dsh-custom:end -->

## 安装到 1Panel

### 一键安装（推荐）

在 1Panel 所在服务器以 root 执行：

```bash
curl -fsSL https://raw.githubusercontent.com/ban-sky/appstore/main/scripts/install-to-1panel.sh | bash
```

如果服务器无法访问 GitHub，可以先把仓库下载到服务器再执行：

```bash
APPSTORE_DIR=/path/to/appstore bash /path/to/appstore/scripts/install-to-1panel.sh
```

也可以指定可访问的镜像地址：

```bash
APPSTORE_ARCHIVE_URL=https://你的镜像/appstore-main.tar.gz \
  bash /path/to/install-to-1panel.sh
```

脚本会：

- 自动识别 1Panel 数据目录（读取 `1pctl` 的 `BASE_DIR`、探测 `/opt` 等常见路径）；也可以显式指定 `PANEL_BASE_DIR=/opt` 或 `PANEL_BASE_DIR=/opt/1panel`；
- 自动创建缺失的 `resource/apps/local`，不强制依赖 `git`（优先用 `curl`/`wget` 下载仓库压缩包，失败后回退到 `git clone`）；
- 清理旧版脚本遗留的临时目录 `appstore-localApps`，把 `apps/` 中的应用复制到 `resource/apps/local/<应用key>`；
- 输出实际安装目录和当前应用列表，便于排查。

安装完成后，在 1Panel 打开「应用商店」→ 点击页面左上角「同步本地应用」。`dsh-custom` 的显示名称为 `DeepSeek Harness（DSH）自托管版`；可在搜索框搜索 `DeepSeek` 或 `DSH` 定位。

> 1Panel 会把本地应用排在应用列表末尾。应用很多时（例如同时保留其他本地应用商店），请在搜索框筛选或翻到最后一页，而不是只看第一页。

### 排查

- **执行后目录仍然没有**：查看脚本输出中的「本地应用目录」；如果提示找不到 1Panel，请手动指定 `PANEL_BASE_DIR`（`/opt` 或 `/opt/1panel` 均可）。
- **目录里有文件但 1Panel 不显示**：
  1. 在应用商店页点击「同步本地应用」，打开「任务中心」确认该任务没有 `dsh-custom` 相关报错；
  2. 在搜索框输入 `DeepSeek` 或 `DSH`，并清空标签筛选、勾选「显示本地应用」；
  3. 1Panel 的搜索只匹配名称和描述，**不匹配应用 key**，所以直接搜索 `dsh-custom` 可能搜不到；
  4. 本地应用排在列表最后，应用较多时请翻到最后一页。
- **1Panel 计划任务执行失败**：查看「计划任务 → 执行记录」中的日志；如果服务器无法访问 GitHub，使用 `APPSTORE_DIR` 或 `APPSTORE_ARCHIVE_URL`。
- 本地应用应位于 `<1Panel 数据目录>/resource/apps/local/<应用key>`，例如 `/opt/1panel/resource/apps/local/dsh-custom`。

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
- 构建与发布流水线在 [ban-sky/dsh-selfhosted](https://github.com/ban-sky/dsh-selfhosted)：跟随 1Panel 官方应用 `deepseek-harness` 当前使用的 DSH 版本；项目版本为 `<DSH 版本>` 或 `<DSH 版本>-r<修订号>`，由 GitHub Actions 构建多架构镜像并发布 Release；
- 本仓库的 [sync-dsh-custom.yml](.github/workflows/sync-dsh-custom.yml) 每 6 小时检查上游 `main` 分支的 `VERSION`，读取对应 `v<版本>` Release、校验 `SHA256SUMS` 后把新版本目录合并进 `apps/dsh-custom`，并更新 `latest/` 与上方应用列表中的版本号；已构建的旧版本目录会保留，便于在 1Panel 中安装或回滚旧版本；若该 Release 尚未就绪会跳过本次同步；
- 应用的 `data.yml`、表单字段与说明对齐 1Panel 官方 `deepseek-harness` 应用结构（含 11 种语言），同时保留独立应用 key `dsh-custom` 与内置登录网关；
- 应用 logo 使用并缓存 1Panel 官方 `deepseek-harness` 应用的原版 `logo.png`，同步工作流不会覆盖它；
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
├── scripts
│   └── install-to-1panel.sh                # 安装/更新到 1Panel 本地应用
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
    │   ├── 0.3.0-rc.5-r1/                  # 已发布版本（历史版本会保留）
    │   │   ├── data.yml
    │   │   └── docker-compose.yml
    │   ├── 0.4.0-rc.2/                     # 当前版本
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
