# DeepSeek Harness Self-hosted (1Panel app)

Built from the official DeepSeek Harness version `0.3.0-rc.5` with a bundled login gateway instead of HTTP basic authentication:

- Polished Chinese/English sign-in page, usable on mobile;
- Username + password login with scrypt password hashing with constant-time comparison;
- Random tokens and HttpOnly / Secure / SameSite=Lax session cookies, logout and session expiry;
- Login throttling and Host / Origin / Referer validation;
- Self-signed HTTPS certificate generated for the access host (`data/certs/gateway.crt`, `gateway.key`);
- Multi-architecture image for `linux/amd64` and `linux/arm64`.

## Before installation

1. Install Docker and the 1Panel App Store.
2. Make sure a Docker network named `1panel-network` exists.
3. Have the address users open in the browser ready: an IPv4 address or hostname, without `https://` or a port.
4. Use a password of at least 12 characters.

## Install

Add `ban-sky/appstore` under **App Store → Local apps** and install **DeepSeek Harness Self-hosted**:

| Field | Description |
| --- | --- |
| HTTPS Port | Host port, default `10443`; ports 80/443 are not used |
| Access Address | IPv4/hostname used in the browser, for example `192.168.1.10` |
| Web Username | Defaults to `admin` |
| Web Password | Strong password, 12 characters or more |

## Usage

- Open `https://<access-address>:<https-port>`; anonymous requests are redirected to the sign-in page.
- The initial certificate is self-signed. For public deployments mount trusted certificates and set `DSH_TLS_CERT` and `DSH_TLS_KEY` to their in-container paths in compose.
- The workspace directory is `data/workspace` under the app directory; DSH data lives in `data/dsh`.
- The image version follows the official DeepSeek Harness version (currently `0.3.0-rc.5`).

## Upgrades

Update the app in the 1Panel App Store. Back up `data/` before upgrading.

## Security notes

- DSH itself listens only on `127.0.0.1:3080` inside the container; the gateway exposes self-signed HTTPS on `8443`;
- The container runs as the non-root `node` user, with a read-only root filesystem and no new privileges;
- Do not expose the default password to the public internet.

## Documentation

- Repository: <https://github.com/ban-sky/dsh-selfhosted>
- Issues: <https://github.com/ban-sky/dsh-selfhosted/issues>
