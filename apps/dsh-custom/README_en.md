## Introduction

**DeepSeek Harness (dsh)** is DeepSeek's open-source agent development environment. It provides a web conversation interface, workspace file operations, command execution, tool use, and session management.

This app is a self-hosted DeepSeek Harness enhancement built on official version `0.4.0-rc.1` (project version `0.4.0-rc.1-r1`), with a bundled login gateway instead of HTTP basic authentication:

- Polished Chinese/English sign-in page, usable on mobile;
- Username + password login with scrypt password hashing and constant-time comparison;
- Random tokens and HttpOnly / Secure / SameSite=Lax session cookies, logout and session expiry;
- Login throttling and Host / Origin / Referer validation;
- Self-signed HTTPS certificate generated for the access host;
- Multi-architecture image for `linux/amd64` and `linux/arm64`.

This release is a developer preview. Harness can execute commands and modify workspace files, so use a strong password and never mount the host root, Docker socket, or other sensitive directories.

## Access

Open the application at:

```text
https://SERVER_IP_OR_HOSTNAME:CONFIGURED_HTTPS_PORT
```

Set **Access Address** to the IPv4 address or hostname actually used in the browser, for example `192.168.1.10`. Do not include `https://`, a path, or a port. The gateway creates a matching self-signed certificate. No ACME email or host ports 80/443 are required.

Because the certificate is self-signed, browsers warn on first access. Continue manually, or import this certificate from the installation directory into the client trust store:

```text
data/certs/gateway.crt
```

To use a trusted certificate, mount it under `data/certs` and set `DSH_TLS_CERT` and `DSH_TLS_KEY` to their in-container paths in compose. If the access address changes, update the application parameter and recreate the container.

The access address may be a private IPv4 address, public IPv4 address, or hostname that resolves to the server, but it must match the address used in the browser.

## Data directories

- `data/dsh`: Harness configuration, sessions, and user data
- `data/workspace`: Agent workspace
- `data/certs`: login gateway self-signed certificate and private key

## Install

Add `ban-sky/appstore` under **App Store → Local apps** and install **DeepSeek Harness (DSH) Self-hosted**:

| Field | Description |
| --- | --- |
| HTTPS Port | Host port, default `10443`; ports 80/443 are not used |
| Access Address | IPv4/hostname used in the browser, for example `192.168.1.10` |
| Web Username | Defaults to `admin` |
| Web Password | Strong password, 12 characters or more |

## Upgrades

Update the app in the 1Panel App Store. Back up `data/` before upgrading. Project versions use `<DSH version>-r<revision>` (the first release is just `<DSH version>`) and map one-to-one to official DeepSeek Harness versions.

## Security notes

- DSH itself listens only on `127.0.0.1:3080` inside the container; the gateway exposes HTTPS on `8443`;
- The container runs as the non-root `node` user, with a read-only root filesystem and no new privileges;
- Do not expose the default password to the public internet.

## Documentation

- Repository: <https://github.com/ban-sky/dsh-selfhosted>
- Issues: <https://github.com/ban-sky/dsh-selfhosted/issues>
