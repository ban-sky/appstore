# DeepSeek Harness 自托管版（1Panel 应用）

基于 DeepSeek Harness 官方版本 `0.3.0-rc.5` 构建，使用独立的内置登录网关替代基础认证：

- 现代化中文/英文登录页，移动端可用；
- 用户名 + 密码登录，scrypt 密码哈希（常量时间比较）；
- 随机令牌 + HttpOnly / Secure / SameSite=Lax 会话 Cookie，支持退出与会话过期；
- 登录限流与 Host / Origin / Referer 校验；
- 自签 HTTPS 证书，按访问地址自动生成（`data/certs/gateway.crt`、`gateway.key`）；
- 镜像同时支持 `linux/amd64` 与 `linux/arm64`。

## 安装前准备

1. 在 1Panel 中安装 Docker 与「应用商店」。
2. 确保已存在名为 `1panel-network` 的网络（安装任意 1Panel 应用时通常会创建）。
3. 准备好浏览器实际访问用的地址：IPv4 或主机名，不要包含 `https://` 和端口。
4. 密码至少 12 位，建议包含大小写字母、数字和符号。

## 安装

在 1Panel「应用商店」同步本地应用后安装 **DeepSeek Harness（DSH）自托管版**（应用 key 为 `dsh-custom`；可在搜索框搜索 `DeepSeek` 或 `DSH`）：

| 参数 | 说明 |
| --- | --- |
| HTTPS 端口 | 宿主机映射端口，默认 `10443`，不占用 80/443 |
| 访问地址 | 浏览器访问用 IP 或域名，例如 `192.168.1.10` |
| Web 用户名 | 默认 `admin` |
| Web 访问密码 | 至少 12 位的强密码 |

## 使用

- 访问 `https://<访问地址>:<HTTPS 端口>`，未登录会自动跳转到登录页。
- 首次使用自签证书，浏览器提示不受信任时可继续访问（仅建议内网使用）；公网部署可挂载可信证书，并在 compose 中设置 `DSH_TLS_CERT` 与 `DSH_TLS_KEY` 为容器内证书路径。
- 工作区目录为应用安装目录下的 `data/workspace`，DSH 数据目录为 `data/dsh`。
- 镜像版本与 DeepSeek Harness 官方版本一致（当前 `0.3.0-rc.5`）。

## 升级与回滚

在 1Panel 应用商店中更新到新版本即可；如需回滚，将 `DSH_VERSION` 或应用配置切回旧版本标签。升级前请备份 `data/` 目录。

## 安全说明

- 登录网关只监听容器内部 `127.0.0.1:3080` 的 DSH，对外暴露 `8443` 上的自签 HTTPS；
- 应用容器以非 root 用户 `node` 运行，文件系统只读，仅 `/tmp` 可写，禁用提权；
- 请勿将未改动的默认密码用于公网环境。

## 更多文档

- 项目主页：<https://github.com/ban-sky/dsh-selfhosted>
- 问题反馈：<https://github.com/ban-sky/dsh-selfhosted/issues>
