# DDEV Configuration Reference (stable v1.25.x)

Source: https://docs.ddev.com/en/stable/users/configuration/config/ — scope **P** = project `.ddev/config.yaml`,
**G** = global `~/.ddev/global_config.yaml` (set with `ddev config global --<key>=…`).

## `config.yaml` Keys

| Key | Scope | Default | Values / notes |
|---|---|---|---|
| `name` | P | directory name | project name → `<name>.ddev.site` |
| `type` | P | `php` | see project types in SKILL.md; `generic` does nothing |
| `docroot` | P | auto-detected | relative path; `""` = project root |
| `php_version` | P | `8.4` | `5.6` … `8.6`, major.minor only |
| `webserver_type` | P | `nginx-fpm` | `nginx-fpm`, `apache-fpm`, `generic` (no web server, bring your own daemon) |
| `nodejs_version` | P | `24` | `""` = image version; `22`, `20.2`, `18.19.2`; `auto`/`engine` = read `.nvmrc`, `.node-version`, `.n-node-version`, `package.json` engines |
| `nodejs_root` | P | — | directory holding the Node version file |
| `corepack_enable` | P | `false` | enables yarn/pnpm via corepack |
| `composer_version` | P | `2` | `2`, `2.2` (LTS), exact `2.9.3`, `stable`, `preview`, `snapshot`, `""` (latest); cached at build time |
| `composer_root` | P | — | directory with `composer.json`, relative to project root |
| `database` | P | `mariadb:11.8` | `type` + `version`; MariaDB 5.5–10.8, 10.11, 11.4, 11.8, 12.3 · MySQL 5.5–8.0, 8.4, 9.7 · Postgres 9–18 |
| `omit_containers` | P/G | `[]` | project: `db`, `ddev-ssh-agent`; global: `ddev-router`, `ddev-ssh-agent` |
| `webimage_extra_packages` | P | `[]` | Debian packages for web, e.g. `["php${DDEV_PHP_VERSION}-tidy", "python3-venv"]` |
| `dbimage_extra_packages` | P | `[]` | Debian packages for db |
| `web_environment` | P/G | `[]` | `- KEY=value`, or `- KEY` to pass the host value (re-read on each `ddev exec`) |
| `web_extra_daemons` | P | `[]` | `name`, `command` (foreground!), `directory` (absolute container path) |
| `web_extra_exposed_ports` | P | `[]` | `name`, `container_port`, `http_port`, `https_port` — all required |
| `additional_hostnames` | P | `[]` | `["api", "*.shop"]` → `api.<name>.ddev.site` |
| `additional_fqdns` | P | `[]` | non-`ddev.site` names (hosts file); public FQDNs need `use_dns_when_possible: false` |
| `project_tld` | P/G | `ddev.site` | |
| `use_dns_when_possible` | P | `true` | `false` forces `/etc/hosts` entries |
| `router_http_port` / `router_https_port` | P/G | `80` / `443` | change when the host already uses 80/443 |
| `host_webserver_port`, `host_https_port`, `host_db_port`, `host_mailpit_port` | P | automatic | fixed localhost ports (rarely needed) |
| `mailpit_http_port` / `mailpit_https_port` | P | — | router ports for Mailpit |
| `bind_all_interfaces` | P | `false` | expose ports on all host interfaces |
| `performance_mode` | P/G | — | `global`, `none`, `mutagen` (Mutagen default on macOS/Windows; Linux/WSL2 need none) |
| `upload_dirs` | P | type-specific | relative to docroot; excluded from Mutagen, target of `ddev import-files` |
| `disable_upload_dirs_warning` | P | `false` | |
| `xdebug_enabled` | P | `false` | prefer `ddev xdebug on/off` |
| `xhprof_mode` | P/G | `xhgui` | `global`, `prepend`, `xhgui` |
| `timezone` | P | host/UTC | e.g. `Europe/Berlin` |
| `hooks` | P/G | — | see SKILL.md |
| `fail_on_hook_fail` | P/G | `false` | abort `ddev start` on a failing hook |
| `skip_global_hooks` | P | `false` | |
| `disable_settings_management` | P | `false` | DDEV stops writing CMS settings files / `.env` DB credentials |
| `no_project_mount` | P | `false` | do not mount the code into web |
| `working_dir` | P | — | `{ web: /var/www/html/app, db: /etc }` for `ddev exec`/`ddev ssh` |
| `default_container_timeout` | P | `120` | seconds until start is considered failed |
| `ddev_version_constraint` | P | — | e.g. `'>= v1.24.10'` |
| `override_config` | P/G | `false` | `config.*.yaml` replaces instead of merging |
| `share_default_provider` / `share_provider_args` | P/G | `ngrok` | `ngrok`, `cloudflared` (no account needed), custom |
| `webimage` | P | `ddev/ddev-webserver` | do not change |

Global-only (excerpt): `instrumentation_opt_in`, `router_bind_all_interfaces`, `use_letsencrypt`, `letsencrypt_email`,
`no_bind_mounts`, `simple_formatting`, `table_style`, `use_hardened_images`, `ssh_agent_upstream`.

## Merging `config.*.yaml`

- Loaded in lexicographic order after `config.yaml`.
- Scalars: later wins. String lists (`additional_hostnames`, `omit_containers` …): merged. `web_environment`: merged
  per key (later wins). `hooks`: merged.
- `config.local.yaml` and `config.*.local.yaml` are gitignored.
- `override_config: true` in one file → its values replace (e.g. `hooks: { post-start: [] }` clears hooks).
- Inspect: `ddev utility configyaml --full-yaml`.

## `.ddev/` Layout

| Path | Purpose | Owner |
|---|---|---|
| `config.yaml`, `config.*.yaml` | project config, overlays (add-ons use `config.<addon>.yaml`) | you / add-on |
| `docker-compose.*.yaml` | extra services or web overrides | you / add-on |
| `.ddev-docker-compose-base.yaml`, `-full.yaml` | generated result | DDEV — never edit |
| `web-build/Dockerfile*`, `pre.Dockerfile*`, `prepend.Dockerfile*` | web image customization | you / add-on |
| `db-build/` | db image customization | you |
| `php/*.ini` | PHP config (CLI + FPM) | you |
| `nginx_full/`, `apache/` | web server config | DDEV until `#ddev-generated` removed |
| `mysql/`, `postgres/` | DB server config | you |
| `commands/web/`, `commands/host/`, `commands/<service>/` | custom commands | you / add-on |
| `homeadditions/` | copied into `$HOME` of web on start (`bin/` lands in `PATH`) | you |
| `web-entrypoint.d/*.sh` | run at web container start, before daemons | you / add-on |
| `.env`, `.env.<service>`, `.env.<service>.<label>`, `*.local` | container env vars | you / add-on |
| `addon-metadata/` | installed add-on manifests | DDEV |
| `db_snapshots/` | `ddev snapshot` output | DDEV |
| `mutagen/mutagen.yml` | Mutagen sync config (`ddev mutagen reset` after changes) | DDEV until marker removed |

## Environment Variable Files

- Pattern `.ddev/.env[.<service>[.<label>]][.local]`. `.env` → all containers, `.env.web` → web only.
- They are also used for `${VAR}` expansion in `docker-compose.*.yaml`.
- Write values with `ddev dotenv set .ddev/.env.web --my-key=value` (→ `MY_KEY=value`).
- Secrets for add-ons: `.ddev/.env.<addon>.local` (gitignored).
- Changes need `ddev restart`. The project-root `.env` is the application's file and is never injected.
- DDEV forwards `CI`, `TERM`/`COLORTERM` and AI-agent identity variables (`CLAUDECODE`, `AI_AGENT`, …) into
  `ddev exec`; they do not reach daemons.

## Web Image Build Order

1. `prepend.Dockerfile*` (above `FROM`, only `$BASE_IMAGE` declared)
2. DDEV `FROM $BASE_IMAGE`, user creation
3. `pre.Dockerfile*`
4. DDEV steps (PHP, `webimage_extra_packages`, Composer)
5. `Dockerfile`, `Dockerfile.*` — alphabetical; global (`~/.ddev/web-build/`) before project
6. DDEV permission fixes

Force rebuild: `ddev utility rebuild` or `ddev restart --no-cache`.

## Custom Docker Compose Service Template

```yaml
# .ddev/docker-compose.mailcatcher.yaml
services:
    mailcatcher:
        container_name: "ddev-${DDEV_SITENAME}-mailcatcher"
        image: example/mailcatcher:1.2.3
        expose:
            - "1080"
        environment:
            - VIRTUAL_HOST=$DDEV_HOSTNAME
            - HTTP_EXPOSE=1079:1080
            - HTTPS_EXPOSE=1080:1080
        labels:
            com.ddev.site-name: ${DDEV_SITENAME}
            com.ddev.approot: ${DDEV_APPROOT}
        volumes:
            - ".:/mnt/ddev_config"
```

- Reachable from other containers as `mailcatcher`, from the host at `https://<project>.ddev.site:1080`.
- Use `ports:` only for non-HTTP services (only one project can bind a host port).
- `profiles: [name]` → optional service, start with `ddev start --profiles=name`.
