---
name: shopware-ddev
description: Use when running Shopware 6 console commands, building admin or storefront assets, running watchers, managing plugins/themes, caches, scheduled tasks or the database in a DDEV environment. Quick reference for ddev plus bin/console commands, watcher ports and DDEV-specific pitfalls.
---

# Shopware 6 + DDEV Command Reference

> **Related skills:** `shopware` (plugin architecture, DAL, events) · `shopware-utils` (sub-bundles, auto-resources) · `ddev` (DDEV config, PHP/Node/DB version changes, port setup, Dockerfile)

> **DDEV vs. official tooling:** Shopware's docs call DDEV "community-maintained"; the official local setup is
> `shopware-cli project create` / `shopware-cli project dev` (Docker). In this repository DDEV stays the default. Run
> `shopware-cli` inside DDEV via `.ddev/web-build/Dockerfile.shopware-cli` — see `shopware-cli`. Browser tests:
> `playwright` / `shopware-testing`.

All commands run inside the DDEV container. Prefix with `ddev exec` or use `ddev ssh` for interactive use.

## DDEV Basics

| Task | Command |
|---|---|
| Start | `ddev start` |
| Stop | `ddev stop` |
| Restart | `ddev restart` |
| SSH into container | `ddev ssh` |
| Run single command | `ddev exec <cmd>` |
| Open browser | `ddev launch` |
| Show URLs / status | `ddev describe` |
| View logs | `ddev logs` |
| DB export | `ddev export-db --file=dump.sql.gz` |
| DB import | `ddev import-db --file=dump.sql.gz` |
| Snapshot | `ddev snapshot --name=before-update` |
| Restore snapshot | `ddev snapshot restore before-update` |

---

## Plugin Management

```bash
ddev exec bin/console plugin:refresh
ddev exec bin/console plugin:install --activate PluginName
ddev exec bin/console plugin:update PluginName        # also installs resources (custom fields, etc.)
ddev exec bin/console plugin:deactivate PluginName
ddev exec bin/console plugin:uninstall PluginName
ddev exec bin/console plugin:list
```

---

## Theme & Storefront

```bash
# Compile theme (SCSS → CSS, required after SCSS changes)
ddev exec bin/console theme:compile

# Assign theme to sales channel
ddev exec bin/console theme:change --all

# Dump theme variables
ddev exec bin/console theme:dump

# Build storefront assets (JS/CSS bundle)
ddev exec shopware-cli project storefront-build     # legacy: bin/build-storefront.sh (deprecated)
```

---

## Administration

```bash
# Full admin build (6.6 and 6.7)
ddev exec shopware-cli project admin-build

# Only extensions in custom/static-plugins
ddev exec shopware-cli project admin-build --only-custom-static-extensions

# Legacy script (deprecated, still works): skip the core build, only plugin/app admin code
ddev exec env SHOPWARE_ADMIN_BUILD_ONLY_EXTENSIONS=1 bin/build-administration.sh
```

> Since May 2026 the Flex recipes mark `bin/build-administration.sh`, `bin/build-storefront.sh`, `bin/watch-administration.sh` and `bin/watch-storefront.sh` as deprecated (they still run and print a notice); the replacements are `shopware-cli project admin-build|storefront-build|admin-watch|storefront-watch`. `shopware-cli` must be installed in the web
> container (`.ddev/web-build/Dockerfile.shopware-cli`, see `shopware-cli`). Without `bundle:dump` the build fails ("var/plugins.json could not be found" / "paths[0] must be of type
> string"). 6.7 builds with Vite — details in `shopware-administration`.

---

## Asset Watching (HMR / Dev Server)

In a project (production template) the storefront watcher is `shopware-cli project storefront-watch` (legacy:
`bin/watch-storefront.sh`, deprecated) — webpack hot proxy on port 9998 (assets 9999, `STOREFRONT_PROXY_PORT` /
`STOREFRONT_ASSETS_PORT`). Since 6.7.11 core also offers a Vite-based `composer run storefront:dev-server` (port 5175,
`STOREFRONT_VITE_PORT`) for the Shopware source code (platform checkout), serving theme JS/SCSS without the proxy. DDEV must expose the port so the browser can reach it.

### 1. Expose ports in `.ddev/config.yaml`

```yaml
web_extra_exposed_ports:
  - name: storefront-watch
    container_port: 9998
    http_port: 9997
    https_port: 9998
```

Then apply: `ddev restart`

### 2. Start the watcher

```bash
ddev exec shopware-cli project storefront-watch     # legacy: bin/watch-storefront.sh
```

The watcher is now reachable at: `https://<project>.ddev.site:9998`

Shopware automatically injects the hot-reload script when `APP_ENV=dev` and the webpack dev server responds on port 9998.

### Administration watcher

| Shopware | Ports |
|---|---|
| 6.6 (webpack) | 8080 |
| 6.7 (Vite) | core `ADMIN_PORT` (default **5173**), each plugin with admin code one more port (5174, 5175, …) |

```yaml
# 6.7: one entry per Vite server (core + plugins with admin code)
  - name: admin-vite
    container_port: 5173
    http_port: 5172
    https_port: 5173
  - name: admin-vite-plugin-1
    container_port: 5174
    http_port: 5176
    https_port: 5174
```

```bash
ddev exec shopware-cli project admin-watch     # legacy: bin/watch-administration.sh
```

Admin HMR URL (6.7): `https://<project>.ddev.site:5173`. The watch script binds to `HOST` (default `localhost`) and
the per-plugin Vite servers default to `127.0.0.1` — behind the DDEV router that means 502. Start with
`HOST=0.0.0.0` and, if a plugin server still answers 502, check its bind address in
`vendor/shopware/administration/Resources/app/administration/build/` for your version (not verified across 6.7.x). The 6.7 storefront Vite dev server for the new component
build (`composer storefront:dev-server`) uses port 5175 (`STOREFRONT_VITE_PORT`) — pick another `ADMIN_PORT` range or
plugin port if both run.

### Notes

- Put `web_extra_exposed_ports` into `.ddev/config.yaml` or an own overlay such as `.ddev/config.watch.yaml` — never into a `.ddev/` file that still carries `#ddev-generated` (DDEV or an add-on regenerates those).
- Every exposed port needs all three fields (`container_port`, `http_port`, `https_port`); the watcher must bind `0.0.0.0`, otherwise the router answers 502.
- Both watchers require `APP_ENV=dev` in `.env.local`.
- `ddev describe` shows all exposed ports after restart.

---

## Cache

```bash
ddev exec bin/console cache:clear              # object caches only (not the HTTP cache since 6.7)
ddev exec bin/console cache:clear:http         # HTTP cache / reverse proxy (6.6.10+)
ddev exec bin/console cache:clear:all          # everything (6.6.8+)
ddev exec bin/console cache:clear:delayed      # flush pending delayed invalidations (6.7)
ddev exec bin/console cache:warmup
```

---

## Database & Migrations

```bash
# Run pending core migrations (plugin migrations run via plugin:install / plugin:update)
ddev exec bin/console database:migrate --all

# Create new migration for a plugin
ddev exec bin/console database:create-migration --plugin PluginName --name MigrationName

# Create new migration for an AdditionalBundle (dustin/shopware-utils)
ddev exec bin/console database:create-migration --bundle BundleName --name MigrationName

# Run destructive migrations (never run by plugin install/update)
ddev exec bin/console database:migrate-destructive --all
```

---

## Scheduled Tasks

```bash
ddev exec bin/console scheduled-task:list                     # tasks and their status
ddev exec bin/console scheduled-task:run --no-wait             # dispatch due tasks once (without --no-wait it loops)
ddev exec bin/console messenger:consume async low_priority -vv  # execute dispatched messages
ddev exec bin/console scheduled-task:run-single <task.name>    # run one task directly
ddev exec bin/console scheduled-task:register                  # register tasks of a new/updated plugin
```

---

## Search & Indexing

```bash
ddev exec bin/console es:index                    # reindex OpenSearch/Elasticsearch
ddev exec bin/console dal:refresh:index           # rebuild DAL indexes (--use-queue for large shops)
```

---

## Import / Export

```bash
ddev exec bin/console import:entity --help        # CSV import with an import/export profile (there is no export command)
# Production data locally: shopware-cli project dump --anonymize (see shopware-cli)
```

---

## User & Sales Channel

```bash
# Create admin user
ddev exec bin/console user:create --admin --firstName="Max" --lastName="Muster" --email="max@example.com" --password="secret" admin

# List sales channels
ddev exec bin/console sales-channel:list

# Point all sales channel domains to the DDEV host (replaces the host, keeps the port)
ddev exec bin/console sales-channel:update:domain <project>.ddev.site
```

---

## Composer (inside container)

```bash
ddev composer install
ddev composer require vendor/package
ddev composer update vendor/package
ddev composer dump-autoload
```

---

## Debugging

```bash
ddev exec bin/console debug:container              # list all services
ddev exec bin/console debug:router                 # list all routes
ddev exec bin/console debug:event-dispatcher       # list event listeners
ddev exec bin/console debug:config PluginName      # show plugin config
ddev logs                                          # web container logs
ddev logs -s db                                    # database logs
ddev exec php -i | grep memory_limit               # check PHP settings
```

---

## Running PHPUnit Tests

When running tests inside DDEV, `DATABASE_URL` using `localhost` resolves to a Unix socket (which doesn't exist). Set the TCP address **inside** the container — a host-side prefix is not forwarded by `ddev exec`:

```bash
ddev exec env DATABASE_URL='mysql://db:db@db:3306/db' vendor/bin/phpunit tests/unit/...
```

Test setup in general: `shopware-testing`.

---

## Full Reset (when things break)

```bash
ddev exec bin/console cache:clear:all
ddev exec bin/console plugin:refresh
ddev exec bin/console plugin:update PluginName
ddev exec bin/console theme:compile
ddev restart
```