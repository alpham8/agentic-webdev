---
name: ddev
description: Use when a project has a .ddev/ directory, when running PHP, Composer, Node, npm, Python or browser tooling for any project (web or not), when a tool is missing on the host, or when editing .ddev/config.yaml, config.*.yaml, docker-compose.*.yaml, web-build Dockerfiles, hooks, custom commands, add-ons, exposed ports, daemons, or when DDEV fails to start, a container rebuild fails, a change vanishes after ddev restart, or the router returns 502.
---

# DDEV

## Overview

DDEV runs a project's tooling in Docker containers. **The host only needs Git, Docker and `ddev`.** PHP, Composer,
Node/npm, Python, database clients and Playwright browsers live in the `web` container and are called via `ddev …`.

**Core principle:** if a project needs a runtime or a browser, it gets a DDEV environment — **also when it is not a
web project** (Node CLI, Python tool, library, test-only repo). Never install runtimes or browsers on the host instead.

> Related skills: `playwright` (browser tests and browser automation, DDEV add-on only) · `shopware-ddev`
> (Shopware CLI in DDEV) · `symfony-project-setup` (DDEV block of the Symfony blueprint).
>
> Heavy reference: [references/config.md](references/config.md) (all `config.yaml` keys, `.ddev/` layout, env files)
> and [references/commands.md](references/commands.md) (CLI, custom commands, add-on commands, utility commands).
> Authoritative docs: https://docs.ddev.com/en/stable/ — machine-readable: https://docs.ddev.com/en/stable/llms.txt

## First Steps in Any Project

| Observation | Action |
|---|---|
| `.ddev/config.yaml` exists | `ddev describe` (state, URLs, ports) → `ddev start` if stopped |
| No `.ddev/`, web project | `ddev config --project-type=<type> --docroot=<dir>` → `ddev start` |
| No `.ddev/`, **not** a web project | Generic setup below → `ddev start` |
| Tool missing ("php: command not found", no browser) | Do not install it on the host — run it via `ddev exec` / configure it in `.ddev/` |

Project types: `php` (default, no CMS magic), `generic` (does nothing, implies nothing), `drupal`, `drupal11`,
`wordpress`, `wp-bedrock`, `laravel`, `symfony`, `shopware6`, `magento2`, `typo3`, `craftcms`, `joomla`, `cakephp`,
`codeigniter`, `silverstripe`, `backdrop`, `magento`, `maho`, `modx`, `asterios`.

### Non-Web Projects (Node CLI, Python, Libraries, Test Repos)

```bash
ddev config --project-type=generic --webserver-type=generic --omit-containers=db
ddev start
ddev exec node --version
```

- `webserver_type: generic` = no nginx/php-fpm; you run only what you need.
- `--omit-containers=db` drops the database container if the project needs none.
- Node: set `nodejs_version` (`ddev config --nodejs-version=auto` reads `.nvmrc` / `.node-version` / `package.json`).
- Python: `--webimage-extra-packages=python3-venv`, build the venv in a `web-build` Dockerfile (see Customization).
- An HTTP process (dev server, API) is added via `web_extra_daemons` + `web_extra_exposed_ports` (see below).
- Browsers for tests or automation: add the Playwright add-on → `playwright` skill.

## Quick Reference

| Task | Command |
|---|---|
| Start / stop / restart | `ddev start` · `ddev stop` · `ddev restart` |
| Stop everything | `ddev poweroff` |
| Status, URLs, ports | `ddev describe` (`-j` for JSON) · `ddev list` |
| Run in web container | `ddev exec <cmd>` · `ddev exec -d /var/www/html/sub <cmd>` · `ddev exec -s db <cmd>` |
| Interactive shell | `ddev ssh` |
| Package managers | `ddev composer …` · `ddev npm …` · `ddev npx …` · `ddev yarn …` · `ddev php …` |
| Open in browser | `ddev launch` · `ddev launch :5173` · `ddev launch --print-url` |
| Logs | `ddev logs -f` · `ddev logs -s db` |
| DB dump / restore | `ddev export-db --file=dump.sql.gz` · `ddev import-db --file=dump.sql.gz` |
| Snapshot | `ddev snapshot --name=before-x` · `ddev snapshot restore before-x` |
| DB clients | `ddev mysql` · `ddev mariadb` · `ddev psql` |
| Add-ons | `ddev add-on search <term>` · `ddev add-on get <owner/repo>` · `ddev add-on list --installed` |
| Xdebug | `ddev xdebug on` · `ddev xdebug off` · `ddev xdebug status` |
| Rebuild image without cache | `ddev utility rebuild` (or `ddev restart --no-cache`) |
| Diagnose | `ddev utility diagnose` · `ddev utility compose-config` · `ddev utility configyaml` |

`ddev debug …` is the old name of `ddev utility …` — use `ddev utility`.

**Database from inside a container:** host `db`, port 3306 (MySQL/MariaDB) or 5432 (Postgres), user/password/database
`db`. From the host: `127.0.0.1:<port from ddev describe>`.

## What Runs Where

| Host | Web container (`ddev exec`) |
|---|---|
| `git`, `ddev`, `docker`, editor | PHP, Composer, Node, npm, yarn, pnpm, Python, DB clients, linters, test runners, Playwright |
| Project root | `/var/www/html` |
| `{docroot}` | `/var/www/html/{docroot}` |

Host-side variables are not visible in the container — pass them with `web_environment` (see config reference).

## Persistence: Why Changes Disappear

The web container is **recreated on every `ddev restart`, `ddev stop` and `ddev poweroff`.** Anything installed
interactively (`apt-get install`, `npm install -g`, `n install`, `composer self-update`, `playwright install`) is gone.

| Want to persist | Use |
|---|---|
| Debian package | `webimage_extra_packages: [pkg]` in `config.yaml` |
| Global npm tool, binary, browser | `RUN …` in `.ddev/web-build/Dockerfile.<name>` |
| Node version | `nodejs_version` |
| Composer version | `composer_version` |
| PHP version / ini | `php_version` / `.ddev/php/*.ini` |
| Dotfiles (`.gitconfig`, `.bashrc`, `bin/`) | `.ddev/homeadditions/` |
| Startup script | `.ddev/web-entrypoint.d/*.sh` |
| Env variable | `web_environment` or `.ddev/.env.web` |

Only the project code mount, the project cache volume and `ddev-global-cache` survive.

## Configuration Essentials

Every change to `.ddev/` needs `ddev restart`. Full key list: [references/config.md](references/config.md).

```yaml
name: my-project
type: symfony
docroot: public
php_version: "8.4"             # 5.6 … 8.6, major.minor only; default 8.4
webserver_type: nginx-fpm      # nginx-fpm (default), apache-fpm, generic
nodejs_version: "24"           # default 24; "auto" reads .nvmrc/.node-version/package.json engines
corepack_enable: false         # true → yarn and pnpm via corepack
composer_version: "2"
database:
    type: mariadb              # mariadb, mysql, postgres
    version: "11.8"
omit_containers: []            # [db] for projects without a database
webimage_extra_packages: []    # Debian packages, e.g. ["php${DDEV_PHP_VERSION}-tidy"]
web_environment: []            # ["KEY=value"], or ["KEY"] to pass the host value through
timezone: Europe/Berlin
```

- **Overrides:** `.ddev/config.*.yaml` merge in lexicographic order (scalars replaced, lists and hooks merged).
  `config.local.yaml` / `config.*.local.yaml` are gitignored — use them for machine-specific settings.
  `override_config: true` in a file replaces instead of merging. Verify with `ddev utility configyaml`.
- **CLI equals file:** `ddev config --php-version=8.3`, `--nodejs-version=22`, `--database=mysql:8.4`,
  `--omit-containers=db`, `--web-environment-add=KEY=value`, `--webimage-extra-packages=…`.
- **Database change:** `ddev snapshot --name=before-db-change` first — data is not portable across engines/major
  versions. MySQL/MariaDB → other MySQL/MariaDB: `ddev utility migrate-database mysql:8.4`.
- **Composer:** `composer self-update` in the container does not persist — set `composer_version`, then
  `ddev restart --no-cache`.

## Customization

### Web Image (`.ddev/web-build/`)

Use `Dockerfile.<purpose>` files (several are allowed, concatenated alphabetically after DDEV's own steps).
Build args: `$BASE_IMAGE`, `$username`, `$uid`, `$gid`, `$DDEV_PHP_VERSION`, `$TARGETARCH`. The image is Debian —
use `apt-get`.

```dockerfile
# .ddev/web-build/Dockerfile.tools
ARG TOOL_VERSION=1.2.3
RUN apt-get update \
    && apt-get install -y --no-install-recommends make \
    && rm -rf /var/lib/apt/lists/*
USER $username
RUN npm install -g "some-cli@${TOOL_VERSION}"
USER root
```

- The project is **not mounted at build time** — `npm install` in `/var/www/html` inside a Dockerfile is useless.
- Install into the home directory as `$username` (`USER $username` … `USER root`), never as root.
- Pin versions as `ARG` so a version bump invalidates the cache.
- Fragments: `prepend.Dockerfile*` (before `FROM`), `pre.Dockerfile*` (before DDEV steps), `Dockerfile*` (after).

**PECL extensions** (only if no `php${DDEV_PHP_VERSION}-<ext>` apt package exists — then prefer
`webimage_extra_packages`):

```dockerfile
RUN apt-get update \
    && apt-get install -y --no-install-recommends php${DDEV_PHP_VERSION}-dev php-pear libbrotli-dev make \
    && pecl install brotli \
    && echo "extension=brotli.so" > /etc/php/${DDEV_PHP_VERSION}/mods-available/brotli.ini \
    && phpenmod brotli \
    && rm -rf /var/lib/apt/lists/*
```

Missing `make`, `php-pear` (`pecl: command not found`) or `php*-dev` (`phpize: command not found`) are the usual
build failures.

### PHP, nginx, Apache

- PHP ini: `.ddev/php/*.ini` (applies to CLI and FPM). An empty `.ddev/php/20-xdebug.ini` disables an extension.
- nginx: `.ddev/nginx_full/nginx-site.conf` — remove the `#ddev-generated` line, otherwise DDEV overwrites it.
  Extra `.conf` files in `.ddev/nginx_full/` are loaded too. Apache: `.ddev/apache/`.
- **`#ddev-generated` rule:** any file in `.ddev/` carrying this line belongs to DDEV or an add-on and is
  regenerated. Remove the line to take ownership. `config.yaml` itself is yours and carries no such marker.

### Python Example (Non-Web or Generic)

```yaml
# .ddev/config.yaml (excerpt)
type: generic
webserver_type: generic
omit_containers: [db]
webimage_extra_packages: [python3-venv]
```

```yaml
# .ddev/docker-compose.python.yaml — gives the build access to requirements.txt
services:
    web:
        build:
            additional_contexts:
                project: ${DDEV_APPROOT}
```

```dockerfile
# .ddev/web-build/Dockerfile.python
COPY --from=project --chmod=644 requirements.txt /tmp/requirements.txt
RUN install -d -o "$username" /opt/venv \
    && runuser -u "$username" -- python3 -m venv /opt/venv \
    && runuser -u "$username" -- /opt/venv/bin/pip install --no-cache-dir -r /tmp/requirements.txt \
    && echo 'export PATH="/opt/venv/bin:$PATH"' > /etc/bashrc/python-venv.bashrc
```

`ddev restart` rebuilds the venv when `requirements.txt` changes; `ddev exec pip install` lasts only until restart.

## Daemons and Exposed Ports (Vite, Node servers, Storybook)

1. Bind the server to **`0.0.0.0`** — `localhost`/`127.0.0.1` is unreachable from the router (symptom: **502**).
2. Expose it — **all three ports are required** (a missing `https_port` defaults to 0 and breaks `ddev-router`):

```yaml
web_extra_exposed_ports:
    - name: vite
      container_port: 5173
      http_port: 5172          # http://<project>.ddev.site:5172
      https_port: 5173         # https://<project>.ddev.site:5173
web_extra_daemons:             # optional: keep it running (supervisord), command must stay in the foreground
    - name: vite
      command: "npm run dev -- --host 0.0.0.0"
      directory: /var/www/html
```

Restart a daemon: `ddev exec supervisorctl restart webextradaemons:vite`. Logs: `ddev logs`.

Vite needs `server.host: '0.0.0.0'`, `strictPort: true`,
`origin: \`${process.env.DDEV_PRIMARY_URL_WITHOUT_PORT}:5173\`` and a CORS origin matching `*.ddev.site`.

For a Node/Python server as **the** primary web server: `webserver_type: generic` and map the daemon's port to
`http_port: 80`, `https_port: 443`.

## Environment Variables

| Location | Reaches | Note |
|---|---|---|
| `web_environment` in `config.yaml` | web | `KEY=value`; bare `KEY` passes the host value |
| `.ddev/.env` | all containers | also used for `${VAR}` in compose files |
| `.ddev/.env.web` / `.ddev/.env.<service>` | one service | `.local` suffix → gitignored (secrets) |
| Project-root `.env` | **nobody** | the app reads it itself; DDEV does not inject it |

Useful in-container variables: `DDEV_PRIMARY_URL`, `DDEV_PRIMARY_URL_WITHOUT_PORT`, `DDEV_HOSTNAME`,
`DDEV_PROJECT`, `DDEV_APPROOT`, `DDEV_DOCROOT`, `DDEV_PHP_VERSION`.

## Hooks

```yaml
hooks:
    post-start:
        - exec: "composer install"           # in web (service: <name> for others)
        - exec-host: "echo started"          # on the host, in the project root
        - composer: "install"
```

Names: `pre-`/`post-` + `start`, `stop`, `import-db`, `import-files`, `composer`, `snapshot`, `config`, `exec`,
`describe`, `share`, `pull`, `push`, `delete`. Only `exec-host` works in `pre-start`, `post-stop`, `post-delete`.
`fail_on_hook_fail: true` aborts `ddev start` on errors. Hooks must not be interactive.

## Custom Services, Commands, Add-ons

- **Services:** `.ddev/docker-compose.<name>.yaml`, `container_name: "ddev-${DDEV_SITENAME}-<svc>"`, HTTP via
  `expose` + `VIRTUAL_HOST=$DDEV_HOSTNAME`, `HTTP_EXPOSE`, `HTTPS_EXPOSE`. Never edit `.ddev-docker-compose-*.yaml`.
- **Commands:** script in `.ddev/commands/web/<name>` (container) or `.ddev/commands/host/<name>` (host) with
  `## Description:`, `## Usage:`, `## Example:` headers; LF line endings. Details: references/commands.md.
- **Add-ons** (https://addons.ddev.com): `ddev add-on get ddev/ddev-redis` → `ddev restart`. Customize via
  `.ddev/.env.<addon>` or an extra `docker-compose.<addon>_extra.yaml` instead of editing generated files.
  Commit `.ddev/` including add-on files.

## Inter-Project and Host Communication

| Target | Hostname from inside a container |
|---|---|
| Service in the same project | `web`, `db`, `<service>` |
| Other project's container | `ddev-<project>-web`, `ddev-<project>-db` (project must be running) |
| Other project via router | `https://<project>.ddev.site` |
| Host machine | `host.docker.internal` (host service must listen on `0.0.0.0`) |

With settings management enabled, DDEV may reset `DB_HOST` to `db` — set `disable_settings_management: true` for a
persistent cross-project database connection.

## Common Mistakes

| Mistake | Fix |
|---|---|
| Running `php`, `composer`, `npm`, `node`, `python` on the host | `ddev exec …` / `ddev composer …` / `ddev npm …` |
| Installing a tool interactively in `ddev ssh` and relying on it | Persist it (table above) |
| `npm install -g` / browser install as root in Dockerfile | `USER $username` … `USER root` |
| Server bound to `127.0.0.1` → 502 | Bind `0.0.0.0` |
| `web_extra_exposed_ports` without `https_port` | Always set all three ports |
| Editing a file still containing `#ddev-generated` | Remove the marker first |
| Changing DB version without snapshot | `ddev snapshot` first |
| `ddev debug …` | `ddev utility …` |
| Ports 80/443 taken by another service | `router_http_port` / `router_https_port`, or `ddev utility port-diagnose` |
| "Multiple global DDEV configurations" | Keep only one of `~/.ddev` and `~/.config/ddev` |

## Troubleshooting

```bash
ddev utility diagnose           # first step, concise actionable output
ddev logs -s web                # container logs
ddev utility compose-config     # merged docker-compose
ddev utility configyaml         # merged config.*.yaml
ddev utility rebuild            # rebuild web image without cache, verbose
ddev utility tls-diagnose       # certificate trust issues
ddev utility port-diagnose      # who occupies 80/443
DDEV_DEBUG=true ddev start      # verbose start, prints failing container logs
ddev poweroff && ddev start     # reset router and containers
```
