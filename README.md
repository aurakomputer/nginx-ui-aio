# NGINX UI AIO

All-in-One (AIO) management plugin for NGINX UI, providing tools administration directly inside your NGINX UI dashboard.

## Capability

Upcoming and planned modules to be added to this plugin:

- **File Manager** — Browse server directories, upload/download files, manage permissions, and edit configuration files directly from the UI.

### TODO:

- **Database Manager** — Manage databases, execute queries, and perform backup/restore operations for MySQL/MariaDB, PostgreSQL, and SQLite.
- **Cron Manager** — Create, edit, enable/disable, and monitor scheduled cron jobs along with execution logs.
- **Cloudflared Tunnel Manager** — Configure, start/stop, and monitor Cloudflare Tunnels (`cloudflared`) and ingress routes without exposing public ports.

## Permissions

This plugin requests the `network` permission: its own process talks to the
API directly, the host is not involved in that traffic.

## Supported platforms

Runs anywhere `bun.js` is available on `PATH`.

## Development

- `nginx-ui plugin lint .` checks the plugin files.
- `nginx-ui plugin conformance .` runs it through the conformance cases.

## Publishing

1. `nginx-ui plugin key init --id io.github.aurakomputer.aio` creates a primary key, a signing
   key and the certificate that links them. Keep `primary.key` offline, put
   `signing.key` into the secrets of your CI, and commit `plugin.signer` and
   `plugin.signer.minisig`.
2. `nginx-ui plugin pack . io.github.aurakomputer.aio-<version>.tar.gz --key signing.key` signs a
   package and packs the certificate with it.
3. Publish the packages on a GitHub Release and submit the plugin to the
   catalog, see [Catalogs](https://nginxui.com/plugin/catalog).
