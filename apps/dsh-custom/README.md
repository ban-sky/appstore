## 产品介绍

**DeepSeek Harness（dsh）** 是 DeepSeek 开源的智能体开发环境，提供 Web 对话界面、工作区文件操作、命令执行、工具调用和会话管理能力。

本应用是 DeepSeek Harness 的自托管增强版，基于官方版本 `0.3.0-rc.5` 构建（项目版本 `0.3.0-rc.5-r1`），使用内置登录网关替代基础认证：

- 现代化中文/英文登录页，移动端可用；
- 用户名 + 密码登录，scrypt 密码哈希（常量时间比较）；
- 随机令牌 + HttpOnly / Secure / SameSite=Lax 会话 Cookie，支持退出与会话过期；
- 登录限流与 Host / Origin / Referer 校验；
- 自签 HTTPS 证书，按访问地址自动生成；
- 镜像同时支持 `linux/amd64` 与 `linux/arm64`。

当前版本为开发者预览版。Harness 可以在工作区中执行命令和修改文件，请设置强密码，并避免挂载宿主机根目录、Docker Socket 或其他敏感目录。

## 访问方式

安装后通过以下地址访问：

```text
https://服务器IP或主机名:安装时设置的HTTPS端口
```

安装时的“访问地址”请填写浏览器实际使用的 IPv4 地址或主机名，例如 `192.168.1.10`，不要包含 `https://`、路径或端口。网关会为该地址生成内部证书，不需要 ACME 邮箱，也不会占用宿主机的 80、443 端口。

由于证书是自签的，浏览器首次访问会提示证书不受信任。可以选择继续访问，或者将安装目录下的以下证书导入客户端系统信任库：

```text
data/certs/gateway.crt
```

如需使用可信证书，可将证书挂载到 `data/certs`，并在 compose 中设置 `DSH_TLS_CERT` 与 `DSH_TLS_KEY` 为容器内路径。访问地址发生变化时，请在应用参数中修改后重建容器。

访问地址可以填写内网 IPv4、公网 IPv4 或能够解析到服务器的主机名，但必须与浏览器地址栏中使用的地址一致。

## 数据目录

- `data/dsh`：Harness 配置、会话和用户数据
- `data/workspace`：智能体工作区
- `data/certs`：登录网关的自签证书与私钥

## 安装

在 1Panel「应用商店 → 本地应用」中加入 `ban-sky/appstore` 后安装 **DeepSeek Harness（DSH）自托管版**：

| 参数 | 说明 |
| --- | --- |
| HTTPS 端口 | 宿主机映射端口，默认 `10443`，不占用 80/443 |
| 访问地址 | 浏览器访问用 IP 或域名，例如 `192.168.1.10` |
| Web 用户名 | 默认 `admin` |
| Web 访问密码 | 至少 12 位的强密码 |

## 升级与回滚

在 1Panel 应用商店中更新到新版本即可；如需回滚，将应用配置切回旧版本目录中的参数。升级前请备份 `data/` 目录。项目版本采用 `<DSH 版本>-r<修订号>`（首次发布为 `<DSH 版本>`），与 DeepSeek Harness 官方版本一一对应。

## 安全说明

- 登录网关只监听容器内部 `127.0.0.1:3080` 的 DSH，对外暴露 `8443` 上的 HTTPS；
- 应用容器以非 root 用户 `node` 运行，文件系统只读，仅 `/tmp` 可写，禁用提权；
- 请勿将未改动的默认密码用于公网环境。

## 更多文档

- 项目主页：<https://github.com/ban-sky/dsh-selfhosted>
- 问题反馈：<https://github.com/ban-sky/dsh-selfhosted/issues>
