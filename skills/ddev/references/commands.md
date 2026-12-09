# DDEV Command Reference (stable v1.25.x)

Source: https://docs.ddev.com/en/stable/users/usage/commands/ — every command accepts `-h` and `-j/--json-output`.

## Lifecycle

| Command | Notes |
|---|---|
| `ddev start [project…]` | `-a` all, `--no-cache` rebuild, `--profiles=a,b` optional services, `--reset-database` |
| `ddev restart` | same flags; `-s web` restarts one service only |
| `ddev stop [project…]` | keeps data; `-R/--remove-data` deletes volumes, `-S` snapshot first, `-U` unlist |
| `ddev poweroff` | stop all projects and the router |
| `ddev delete [project] [-O] [-y]` | remove containers and DB volume (`-O` = no snapshot) |
| `ddev delete images` | remove unused DDEV images |
| `ddev clean [--dry-run]` | remove DDEV-related caches and images |

## Information

| Command | Notes |
|---|---|
| `ddev describe` (`status`, `st`) | URLs, ports, services, DB credentials |
| `ddev list` | `-A` active only, `-t <type>` filter |
| `ddev logs` | `-f` follow, `-s <service>`, `--tail N`, `-t` timestamps |
| `ddev launch [path\|:port\|URL]` | `-m` Mailpit, `--print-url` print instead of open |
| `ddev tui` | interactive dashboard |
| `ddev version` | DDEV, Docker, Compose, Mutagen versions |

## Running Things

| Command | Notes |
|---|---|
| `ddev exec <cmd>` | `-s <service>`, `-u <user>`, `-d <dir>`, `--raw -- <argv>` |
| `ddev ssh` | `-s <service>`, `-u <user>`, `-d <dir>` |
| `ddev composer …` | `ddev composer create-project …` works in a non-empty project |
| `ddev npm …` · `ddev npx …` · `ddev yarn …` | `yarn --cwd <dir>` for subdirectories |
| `ddev php …` | PHP CLI |
| `ddev mysql` · `ddev mariadb` · `ddev psql` | DB shells |

## Configuration

```bash
ddev config --project-type=generic --webserver-type=generic --omit-containers=db
ddev config --php-version=8.3 --nodejs-version=22 --database=mariadb:11.8
ddev config --web-environment-add=APP_ENV=dev
ddev config --webimage-extra-packages=python3-venv
ddev config --additional-hostnames=api,admin
ddev config --corepack-enable
ddev config --disable-settings-management
ddev config --show-config-location
ddev config global --performance-mode=none
ddev config global --instrumentation-opt-in=false
ddev dotenv set .ddev/.env.web --my-key=value
```

## Database and Files

| Command | Notes |
|---|---|
| `ddev import-db --file=dump.sql.gz` | `.sql`, `.sql.gz`, `.zip`, `.tar*`, `.zst`; `-d <db>` other DB; `--no-drop`; stdin works |
| `ddev export-db --file=dump.sql.gz` | `--compression=gzip\|zstd\|xz\|bzip2\|none`; stdout works |
| `ddev snapshot --name=x` | `--list`, `--cleanup`, `--all` |
| `ddev snapshot restore x` | `--latest` |
| `ddev import-files --source=…` | into `upload_dirs` |
| `ddev utility migrate-database mysql:8.4` | MySQL/MariaDB only |

## Add-ons

| Command | Notes |
|---|---|
| `ddev add-on search <terms…>` | all terms must match |
| `ddev add-on list` | `--installed` |
| `ddev add-on get <owner/repo>` | also URL, tarball, local path; `--version <tag>`; re-run = update; dependencies install automatically |
| `ddev add-on update [name]` | `--dry-run` |
| `ddev add-on remove <name>` | removes files that still carry `#ddev-generated` |

GitHub rate limits: set `DDEV_GITHUB_TOKEN` (or `GH_TOKEN`/`GITHUB_TOKEN`).

## Debugging and Profiling

| Command | Notes |
|---|---|
| `ddev xdebug on\|off\|toggle\|status\|info` | IDE listens on 9003 |
| `ddev utility xdebug-diagnose` | `--interactive` |
| `ddev xhgui on` → `ddev xhgui launch` | needs `xhprof_mode: xhgui` |
| `ddev mutagen sync\|status\|reset\|logs` | macOS/Windows only by default |
| `ddev share` | `--provider=cloudflared` needs no account |

## `ddev utility` (formerly `ddev debug`)

`diagnose`, `dockercheck`, `test`, `rebuild` (`-s <service>`, `--cache`), `compose-config`, `configyaml`,
`check-custom-config`, `fix-commands`, `delete-volume`, `download-images`, `migrate-database`, `mutagen-diagnose`,
`port-diagnose`, `tls-diagnose`, `xdebug-diagnose`, `get-volume-db-version`, `check-db-match`.

## Custom Commands

```bash
#!/usr/bin/env bash
## Description: Run the test suite inside the web container
## Usage: test [args]
## Example: "ddev test --filter=Checkout"
## ExecRaw: true
## MutagenSync: true

set -euo pipefail
vendor/bin/phpunit "$@"
```

- `.ddev/commands/web/<file>` runs in web, `.ddev/commands/host/<file>` on the host, `.ddev/commands/<service>/`
  in that service. Global: `~/.ddev/commands/…`.
- Command name comes from `## Usage:`. Further headers: `## Aliases:`, `## Flags: [JSON]`, `## ProjectTypes:`,
  `## OSTypes:` (host), `## HostBinaryExists:` (host), `## HostWorkingDir: true` (container), `## DBTypes:`,
  `## CanRunGlobally: true`, `## AutocompleteTerms:`.
- Container scripts need LF line endings and an executable bit.
- Host scripts get `DDEV_APPROOT`, `DDEV_PROJECT`, `DDEV_PRIMARY_URL`, `DDEV_HOSTNAME`, `DDEV_DOCROOT`,
  `DDEV_PHP_VERSION`, `DDEV_DATABASE`, `DDEV_WEBSERVER_TYPE` and more.
