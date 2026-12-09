---
name: shopware-cli
description: Use when running or configuring shopware-cli for a Shopware 6 project or extension — creating projects or plugins, building or packaging extensions for the Store, project ci builds for deployment, validate/fix/format, the upgrade wizard, database dumps with anonymization, the image proxy, admin/storefront build and watch replacements, Store uploads, or CI pipelines with the shopware-cli image or GitHub action. Triggers on shopware-cli, sw-cli, swx, .config/shopware-project.yml, .config/shopware-extension.yml, extension package, extension zip, project ci, project dump, SHOPWARE_PACKAGES_TOKEN.
---

# Shopware CLI

Official standalone CLI for Shopware 6 projects and extensions (<https://developer.shopware.com/docs/products/tools/cli/>,
source <https://github.com/shopware/shopware-cli>). It builds artifacts, validates and packages extensions, uploads to
the Store and drives CI. The deploy step itself belongs to the Deployment Helper (`shopware-hosting`).

> Related: `ddev` / `shopware-ddev` (local environment), `shopware-upgrade`, `shopware-administration` (Vite builds),
> `shopware-testing`. Full flag and config reference: [references/commands.md](references/commands.md).

## Install

| Where | How |
|---|---|
| **DDEV project (default here)** | `.ddev/web-build/Dockerfile.shopware-cli` with `COPY --from=ghcr.io/shopware/shopware-cli:bin /shopware-cli /usr/local/bin/shopware-cli`, then `ddev restart`; run as `ddev exec shopware-cli …` |
| Any Dockerfile | same `COPY --from=ghcr.io/shopware/shopware-cli:bin …` line |
| GitHub Actions | `uses: shopware/shopware-cli-action@v3` |
| GitLab CI | `image: { name: ghcr.io/shopware/shopware-cli:latest, entrypoint: ["/bin/sh", "-c"] }` |
| One-off via Docker | `docker run --rm -v $(pwd):$(pwd) -w $(pwd) -u $(id -u) ghcr.io/shopware/shopware-cli extension build <path>` |
| Host packages | Homebrew `brew install --cask shopware/tap/shopware-cli`; APT/RPM via cloudsmith (`friendsofshopware/stable`) |

The binary needs no PHP or Node. Verifiers (`validate` with phpstan/eslint/stylelint, `fix`) need PHP ≥ 8.2, Node ≥ 20,
Composer and npm — run them where those exist (DDEV web container or the Docker image), not on the host.

**Local environment:** the docs recommend `shopware-cli project dev` (Docker Compose, TUI) and call DDEV and Dockware
"community-maintained". In this repository **DDEV stays the default** (see `ddev`); `project dev` is the official
alternative. Do not mix both in one project.

## Configuration Files

| File | Purpose |
|---|---|
| `.config/shopware-project.yml` | project config: `build`, `dump`, `image_proxy`, `environments`, `validation`, `deployment` (Deployment Helper reads it too) |
| `.config/shopware-project.local.yml` | local override, secrets — gitignore |
| `.config/shopware-extension.yml` | extension config: `build`, `changelog`, `validation`, `anonymize` |

- Lookup order project: `.config/shopware-project.yml` → `.shopware-project.yaml` → `.shopware-project.yml` (root files
  are legacy; the preferred file wins). `--project-config <path>` overrides discovery.
- Lookup order extension: `.config/shopware-extension.yml` → `.shopware-extension.yml` → `.shopware-extension.yaml`.
- **`compatibility_date: 'YYYY-MM-DD'`** opts into newer CLI behaviour; missing → fallback `2026-02-11` with a warning.
  `project dev` requires ≥ `2026-03-01`.
- `shopware-cli project config init` writes URL and Admin API credentials under `environments.local` (top-level `url` /
  `admin_api` are deprecated). Schemas: `project config-schema`, `extension config-schema`.

## Project Commands (Quick Reference)

| Task | Command |
|---|---|
| New project | `shopware-cli project create <dir> [<version>\|latest]` (includes the Security Plugin) |
| **Build deployable artifact** | `shopware-cli project ci <path>` |
| Upgrade wizard | `shopware-cli project upgrade` / `--no-interaction --target latest-patch --dry-run` |
| Check custom code | `shopware-cli project validate [--check-against next-major --only phpstan]` |
| Auto-refactor | `shopware-cli project fix --exclude symfony-xml` (see warning below) |
| Plugins to Composer | `shopware-cli project autofix composer-plugins [--no-interaction --dry-run]` |
| Legacy (≤ 6.4) → Flex | `shopware-cli project autofix flex` |
| DB dump | `shopware-cli project dump [--anonymize\|--skip-customer-data] [--clean] [--compression=zstd]` |
| Production images locally | `shopware-cli project image-proxy [--url https://shop.example]` |
| Admin / storefront build | `shopware-cli project admin-build` / `storefront-build` (`--only-custom-static-extensions`) |
| Watchers | `shopware-cli project admin-watch` / `storefront-watch` (`--only-extensions a,b`, `--skip-extensions x`) |
| `bin/console` shortcut | `shopware-cli project console <cmd>` (alias `swx`; also runs `composer.json` scripts) |
| Admin API via curl | `shopware-cli project admin-api GET /_info/version` |
| SQL shell | `shopware-cli project sql` |
| Workers (dev) | `shopware-cli project worker 3` (production: systemd/supervisord) |
| Diagnose | `shopware-cli project doctor` |
| SBOM only | `shopware-cli project sbom` |

**In DDEV** prefix with `ddev exec` (e.g. `ddev exec shopware-cli project dump --anonymize --output var/dump.sql`).

### `project ci` — Build Once, Deploy the Artifact

Runs `composer install` (prod only; `--with-dev-dependencies` for dev), compiles only missing extension assets,
removes `node_modules` and asset sources, merges extension snippets and writes a CycloneDX `sbom.cdx.json`.

- **Modifies and deletes files** — run on a fresh checkout; outside CI it refuses a dirty Git tree (`--force`).
- Private packages: `SHOPWARE_PACKAGES_TOKEN` (packages.shopware.com), other repos via `auth.json` / `COMPOSER_AUTH`.
- Build settings live under `build:` in `.config/shopware-project.yml` (browserslist, exclude/force extensions, hooks
  `pre`, `pre-composer`, `post-composer`, `pre-assets`, `post-assets`, `post`, MJML compilation, custom bundles).
- Pattern: `shopware-cli project ci .` in CI → deploy artifact → `vendor/bin/shopware-deployment-helper run`.

### `project upgrade` — Local-First Upgrade Wizard

Prerequisites: `composer.lock`, clean Git (or `--disable-git`), **all extensions managed by Composer**, Deployment
Helper available. Steps: backup composer files → rewrite requirements → `composer update --with-all-dependencies` →
**`composer symfony:recipes:install --force --reset`** → `vendor/bin/shopware-deployment-helper run` → report in
`.shopware-cli/upgrade/report.md` (+ log). Composer files are restored on failure.

- Run it on a branch and **review the recipe diff** — the forced recipe reset can overwrite customised `.env`,
  `compose.yaml`, `config/packages/*.yaml` (see `shopware-upgrade`).
- `--no-audit` disables Composer's security-advisory block — only with an accepted, documented risk.
- It does not deploy anything and does not guarantee behaviour compatibility.

### `fix` — Read This First

`project fix` / `extension fix` rewrite files **in place, without preview or rollback** (rector shows nothing in
`validate`). Fixers: `rector`, `eslint`, `stylelint`, **`symfony-xml`**.

- **Always pass `--exclude symfony-xml`** in this repository: that fixer converts `services.xml` / `routes.xml` to
  **YAML**, while our rules (`rules/06-maintainability.md`) require PHP configuration (`services.php`, `routes.php`).
  Migrate XML to PHP by hand instead.
- Target version = **lowest** release matching the `shopware/core` constraint; an unresolved constraint silently
  falls back to 6.7.0.0; resolution needs network access.
- Requires `.git` in the target directory (`--allow-non-git` to override). Run on a clean branch.

## Extension Commands (Quick Reference)

| Task | Command |
|---|---|
| Scaffold plugin/theme (6.7.13+) | `shopware-cli extension create --type plugin --vendor Swag --name Example` |
| Add example code | `shopware-cli extension add event-subscriber` / `extension add entity Example Foo` |
| Build assets | `shopware-cli extension build <path>` |
| **Store ZIP** | `shopware-cli extension package <path> --release` (`extension zip` is a **deprecated alias**) |
| Validate | `shopware-cli extension validate <path-or-zip> [--only phpstan] [--check-against next-major]` |
| Format | `shopware-cli extension format <path>` |
| Standalone admin watcher | `shopware-cli extension admin-watch <path> <shop-url> [--listen :<port>] [--external-url …]` |
| Metadata | `extension get-version`, `get-name`, `get-changelog` |

- `extension build` builds against the **lowest** Shopware version allowed by `shopware/core`
  (`build.shopwareVersionConstraint` or `SHOPWARE_PROJECT_ROOT` to override) — matters for 6.6/6.7 admin builds
  (details in `shopware-administration`).
- `package` uses the **latest Git tag** by default (`--disable-git` for the working tree), writes `checksum.json`,
  and with `--release` strips secrets and generates a changelog (`changelog.enabled`).
- Validate the packaged ZIP, not only the directory, before a Store upload.

## Store / Account

```bash
shopware-cli account login                                   # interactive
shopware-cli account producer extension upload <zip> [--skip-for-review-result]
shopware-cli account producer extension info pull <extension-dir>
shopware-cli account producer extension info push <extension-dir>   # goes LIVE immediately
```

CI: set `SHOPWARE_CLI_ACCOUNT_CLIENT_ID` and `SHOPWARE_CLI_ACCOUNT_CLIENT_SECRET` instead of logging in.

## Tokens and Environment

| Variable | Used for |
|---|---|
| `SHOPWARE_PACKAGES_TOKEN` | packages.shopware.com during `project ci` and other dependency resolution |
| `SHOPWARE_PACKAGIST_TOKEN` | **only** `project autofix composer-plugins` headless — a different variable |
| `COMPOSER_AUTH` | other private Composer repositories |
| `SHOPWARE_CLI_STORE_COMPLIANCE=1` | store-compliance validation in CI |
| `SHOPWARE_CLI_NO_UPDATE_NOTIFICATION=true` | silence update hints |
| `DO_NOT_TRACK=1` | disable telemetry (CLI, Deployment Helper, Web Installer) |

Both tokens: Shopware Account → Shops → Licenses → "…" on any extension → Install via Composer.

## AI Agents

When the CLI detects an AI agent (`AI_AGENT`), it suggests `shopware-cli ai add` to install Shopware's own
`shopware-cli` agent skill. This skill already covers the CLI for this repository; installing the upstream skill too is
optional (`--no-ai-hint` silences the hint).

## Common Mistakes

| Mistake | Correct |
|---|---|
| `extension zip` in new scripts | `extension package` |
| `project fix` without `--exclude symfony-xml` | XML would become YAML instead of PHP config |
| `project ci` on a dirty working copy | fresh checkout in CI; it deletes files |
| `project upgrade` on `main` without reviewing recipes | branch + review diff of recipe reset |
| `SHOPWARE_PACKAGES_TOKEN` for `autofix composer-plugins` | needs `SHOPWARE_PACKAGIST_TOKEN` |
| `info push` to "test" metadata | changes go live immediately |
| Running verifiers on the host | inside DDEV or the `ghcr.io/shopware/shopware-cli` image |
| Relying on a deprecated flag in CI | deprecated items are removed 3 months after deprecation — watch stderr |
