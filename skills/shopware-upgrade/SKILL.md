---
name: shopware-upgrade
description: Use when planning, performing or debugging a Shopware 6 update — patch, minor or major (6.5 → 6.6 → 6.7 → 6.8) — including composer solver conflicts, plugins that break or keep their old schema after the update, "Unknown column" or 500 errors after an update, missing config defaults, storefront layout regressions, theme overrides that silently stop working, admin plugins not loading, Flex recipe updates, deployment and maintenance windows. Triggers on "Shopware Update", "Upgrade auf 6.7", system:update:finish, plugin:update, recipes:update, UPGRADE-6.x.md.
---

# Shopware 6 — Upgrade Playbook

Field-tested procedure for project updates. Version facts and breaking-change lists: `shopware-versions`. Admin Vite
details: `shopware-administration`. Composer repositories (`shopware/conflicts`): `shopware-deployment`.

**Core principle:** an update is three separate things — **code** (`composer update`), **core schema**
(`database:migrate`) and **plugin schema/config** (`plugin:update` per plugin). Each one is easy to forget, and every
forgotten step fails silently until a page, a queue message or a payment breaks.

## Phase 0 — Preparation

1. **Patch first, major second.** Bring the shop to the newest patch of its current minor (e.g. 6.6.10.x), verify,
   then do the major as a separate change.
2. **Record the reference state** before touching anything:
   - `bin/console plugin:list` (version, installed, active, upgradeable),
   - each plugin's `system_config` values,
   - a DB dump — and another one before **every** plugin update round,
   - live URLs per page type (the old live system is the only reliable layout reference).
3. **Plugin inventory:** source (Store, Packagist, own, vendor), current and target version, 6.x compatibility,
   drop/replace decision for plugins now covered by core. Vendors sometimes move a plugin to a different package
   source/name — check their docs before declaring it abandoned.
4. **Platform check** for the target: PHP version and extensions (`xmlreader` since 2026), php-redis ≥ 6.1 (6.7.7+),
   MariaDB ≥ 10.11.6 / MySQL ≥ 8.0.22 (6.7), Node/npm for the storefront build (6.7.17: npm ≥ 11.8). Upgrade PHP in
   its own step.
5. **Read `UPGRADE-6.x.md` and the minor changelogs — and do not stop there.** Many storefront changes (CSS defaults,
   moved Twig variables) are not listed. Verify every "action required" claim (also AI-generated impact reports)
   against the real template or code before acting.
6. **Grep your own code for direct calls into third-party plugin services** — plugin majors change signatures too.

## Phase 1 — Composer

**Option A — `shopware-cli project upgrade`** (officially recommended, see `shopware-cli`): needs `composer.lock`,
a clean Git tree and all extensions managed by Composer. Preflight with
`shopware-cli project upgrade --no-interaction --target latest-patch --dry-run`; it rewrites the requirements, runs
`composer update -W`, **resets the Flex recipes** (`symfony:recipes:install --force --reset`), runs the Deployment
Helper and writes `.shopware-cli/upgrade/report.md`; composer files are restored on failure. Run it on a branch and
review the recipe diff afterwards — it overwrites your recipe-managed files.

**Option B — manual:**

```bash
bin/console system:update:prepare                           # before the code update (production)
composer require "shopware/core:~6.7.17" --no-update      # or edit the constraint
composer update "shopware/*" -W --no-scripts                # all shopware/* packages together (+ shopware/commercial)
composer recipes:update                                     # review every recipe change, then commit
bin/console system:update:finish                            # migrations, cache, assets
```

The web updater is only meant for small shops. Renamed env vars from old setups: `MAILER_URL` → `MAILER_DSN`,
`SHOPWARE_ES_HOSTS` → `OPENSEARCH_URL`; `SHOPWARE_HTTP_DEFAULT_TTL` is deprecated (removed in 6.8, use
`shopware.http_cache.policies`).

- Raising only `shopware/core` while `administration`, `storefront`, `elasticsearch` stay locked and plugins still say
  `~6.6` produces dozens of solver conflicts. Make plugins compatible first, then update all `shopware/*` with `-W`.
- **Flex recipes:** run `composer recipes:update` for the shopware recipes and review every file. Keep your own
  `.env`/DDEV setup; reject recipe changes that do not fit (e.g. Docker `compose.yaml`). **Check new routes** — the
  `symfony/mcp-bundle` recipe (0.13+) adds `config/routes/mcp.yaml` and `config/packages/mcp.yaml` with an
  unauthenticated `/mcp` route and `registry: '*'`; in Shopware remove both files (`debug:router | grep mcp`).
  Shopware's own MCP endpoints are `/api/_mcp` and `/store-api/_mcp` (authenticated; Admin tools per integration
  via allowlist). Background: `symfony` skill, `references/mcp.md`.
- `"You have requested a non-existent parameter shopware.service_registry.url"` (6.7.16+, `assets:install` exits
  255): `config/bundles.php` lacks `Shopware\Core\Service\Service::class` — register it or update the recipes.
- **composer-patches against core:** re-check every patch on each update; drop it once upstream has the fix. With
  composer-patches 2, regenerate `patches.lock.json` (`composer patches-relock`) whenever `extra.patches` changes —
  a stale lock silently skips the patch.
- `shopware/conflicts` must come from Shopware's repository (see `shopware-deployment`).

## Phase 2 — Plugins

| Command | Does | Does not |
|---|---|---|
| `composer update` | brings new plugin **code** | touch the database |
| `plugin:refresh` | writes `upgrade_version` | run migrations or `update()` |
| `database:migrate --all` | core migrations | **plugin** migrations |
| `plugin:update <Name>` | plugin migrations + `update()` hook (config defaults) | — |
| `plugin:update:all` | all upgradeable **active** plugins | **skips inactive plugins** |

**Symptoms of a skipped `plugin:update`:** HTTP 500 "Unknown column …", missing config keys/defaults, broken payment
status updates in the queue consumer. Do not "fix" them with `system:config:set` — run the missing update.

- Run `plugin:update` **one plugin at a time with `-n`** (several names trigger an interactive prompt →
  `MissingInputException` without TTY). Order: base/foundation plugins before dependents, payment plugins early.
- Plugins without migrations still need it (`update()` sets defaults).
- Done means: `plugin:list` shows **0 upgradeable**. Cross-check migrations per namespace:
  `SELECT SUBSTRING_INDEX(class,'\\',2) ns, COUNT(*) FROM migration GROUP BY ns`.
- One plugin with a schema error → check **all** plugins for the same cause.
- Keep add-on plugins **active** through the deploy, even if a vendor changelog says to deactivate them —
  `plugin:update:all` skips inactive ones.
- Uninstall plugins that the target no longer ships **while their old code is still present**; otherwise orphaned
  theme and DB rows remain.
- Own and customer plugins: check changed core constructors (e.g. `DeliveryCalculator` gained an argument in 6.7) and
  admin entries importing prebuilt bundles (fail under Vite).
- **Non-idempotent plugin migrations** (bare `ADD COLUMN`, single-column FK to a versioned table) fail on stricter
  MySQL and then on retry with "Duplicate column". Repair with idempotent SQL (`information_schema` guard +
  `PREPARE`, composite FK incl. `version_id`, hex literal instead of `DEFAULT UNHEX()`), mark the migration as run,
  then continue.

## Phase 3 — Storefront and Theme

- **Dead template overrides fail silently** in two ways: the extended template was deleted (whole override ignored)
  or an overridden block was removed (that block ignored). Check every `{% sw_extends %}` / block against **all**
  `@Storefront` sources of the target version, top-level blocks only, excluding your own bundles (they appear as
  symlinks under `vendor/` via path repositories).
- **Renamed variables in copied core blocks render empty, not errors** (6.7: `srcsetValue` → `srcsetValues` gave
  `srcset=""` shop-wide; `page.footer.*` → `footer.*`; request attribute `navigationId` →
  `shopware.navigation.id`). Detector: count empty attributes (`attr=""`) per page, old vs. new.
- **6.7 CSS default changes** that caused regressions:
  - `.cms-section` / `.cms-block` lost `overflow:hidden` (margins collapse) — restore with `:where()` to keep
    specificity low; `.cms-element-text` got `overflow:auto`.
  - Base font 1rem, `$paragraph-margin-bottom` 2rem, links underlined.
  - Product tiles use `stretched-link`: without `position: relative` on `.product-box`, **every tile links to the
    last product**.
  - Rules relying on `--bs-card-spacer-y` break when `.card` is gone (undefined variable → `calc()` dropped).
  - Navigation rebuilt as Bootstrap navbar (`.main-navigation` → `.nav-main`) — SCSS nested under old selectors loses
    all styling. Header/footer now via ESI: extend `layout/header.html.twig` / `footer.html.twig`.
- Third-party base themes change defaults between majors too (e.g. no longer loading Google Fonts — self-host). Restore
  the old look in an intermediate child theme, not in the base theme.
- Check data the new version **shows for the first time** (e.g. manufacturer logos with missing files).

**Visual regression check:** diff computed styles as JSON rather than screenshots; per theme breakpoint (regressions
hide below `lg`); include logged-in states and modals; click several product tiles; remove debug toolbar and cookie
banner before measuring; wait for AJAX. Every diff hit is a hypothesis to verify. Debug mode sends
`X-Robots-Tag: noindex` — it breaks SEO crawls of local systems.

## Phase 4 — Administration

- 6.7 loads plugin admin code only from Vite builds. Missing `src/Resources/public/administration/.vite/entrypoints.json`
  → plugin silently absent. Rebuild with 6.7 (`shopware-cli project admin-build`), then `assets:install`.
- Admin build in a Node-only CI image is a green no-op — the job needs PHP and Composer.

## Phase 5 — Background Processing and Logs

- Damage often shows only in the background: run `bin/console messenger:consume --limit=50` and
  `bin/console scheduled-task:run --time-limit=60` deliberately once.
- Read logs filtered by level, not whole; log times are UTC. Find the **first** occurrence of an error to separate old
  problems from regressions. Deprecation counts are the to-do list for the next major.

## Phase 6 — Deployment

- **Deploy scripts often run `database:migrate`, `plugin:refresh`, `assets:install` — but not `plugin:update` or
  `theme:compile`.** Add `plugin:update:all` (or per plugin) after `plugin:refresh`, then `theme:compile` and
  `cache:clear`.
- **Migrations run before the release switch** in symlink deployments: the old release serves against the new schema.
  Majors need a maintenance window. Failure before migrate → fix and rerun; after migrate → restore the dump, retry.
- Moving Store plugins to Composer changes plugin paths in the DB on `plugin:refresh` — the old live release loses
  them until the switch; also a maintenance-window step.
- **`APP_SECRET` (6.7 signs Admin API tokens with it):** a value committed to the repository counts as leaked —
  generate one per environment (`openssl rand -hex 32`, ≥ 32 chars), store it as CI secret, fail the deploy if empty.
  All admin users must log in again.
- Two-level maintenance: web-server 503 in the old release (ends with the switch) plus
  `bin/console sales-channel:maintenance:enable --all` for checks after the switch. The admin IP allowlist field takes
  single IPs, but the runtime check understands CIDR (IPv6 /64 via SQL, then `cache:clear`).
- Clear OPcache after the symlink switch. Never copy plugins from the previous release instead of from Git.
- Pin Node/npm in the deployment to the target version's `engines`.

## Local Test Environment (DDEV)

- Match the production DB engine and version exactly (`database.version: "8"` is invalid — DDEV silently keeps the
  old container; use `8.0` / `8.4`).
- Sync `public/media` **and** `public/thumbnail` from the same moment as the DB dump.
- A production dump contains real payment/ERP credentials: switch payment methods to test mode or disable them
  before any test order. Create test customers via API, never by changing real customers' passwords.
- `ddev utility migrate-database` migrates only the default `db` and rewrites `config.yaml` (merging overlays) —
  restore the file and change only the version line.

## Patch Update (Same Minor)

```bash
bin/console sales-channel:maintenance:enable --all
bin/console system:update:prepare
composer update "shopware/*" -W --no-scripts
composer recipes:update                     # review
bin/console system:update:finish
bin/console plugin:update:all
bin/console sales-channel:maintenance:disable --all
```

Many pending destructive migrations after a patch are normal. Check the minor changelogs for project-relevant items
(e.g. 6.7.7–6.7.10: `Request::get()` deprecated, new FK name format `fk__table__column`,
`/api/_info/queue.json` → `message-stats.json`, `display_group` as SHA-256 → `dal:refresh:index`, custom fields
no longer searchable by default, cookie bar moved to the start of `<body>`).

## Preparing for 6.8 (on the latest 6.7)

1. **Static check:** `shopware-cli project validate --check-against next-major --only phpstan` (or
   `shopware-cli extension validate <path> …`) — uses the breaking-change attributes added in 6.7.14, so update to the
   newest 6.7 first.
2. **Run the shop with the major flag** `V6_8_0_0=1` in `.env.local`, not `FEATURE_ALL=1` (that also enables unrelated
   experimental features). Single flags can be overridden (`CACHE_REWORK=1`, `PROPORTIONAL_CART_TAXES=0`). Rebuild the
   container and restart workers after flag changes; use a separate `APP_BUILD_DIR` per flag set.
3. **Under the major flag deprecated services are removed from the container** — a plugin injecting one fails at
   compile time. Moved classes still work via runtime `class_alias` until removal: switch to the new FQCN now.
4. **Behaviour flags that become default in 6.8:** checkout (`PROPORTIONAL_CART_TAXES`,
   `DELETE_CART_AFTER_ORDER_CREATION`, `DEFERRED_CART_ERRORS`, `REPEATED_PAYMENT_FINALIZE`,
   `PERMANENT_AUTOMATIC_PROMOTIONS`, …), caching (`CACHE_REWORK` — pages for logged-in customers and filled carts get
   cached, keep personal data off cacheable responses), `JSON_LD_DATA`, `BREADCRUMB_REWORK`, `METEOR_TEXT_EDITOR`,
   `FLOW_EXECUTION_AFTER_BUSINESS_PROCESS`, `DOCUMENT_GENERATION_REWORK`, `WEBHOOKS_REWORK`.
5. **Code changes:** plugin XML service/route/package config is removed in 6.8 → `services.php` / `routes.php`;
   `product.states` → `product.type`; Twig 4, Symfony 8; admin Vite 8 (see `shopware-versions`).
6. Deprecation log entries are the to-do list. Source:
   <https://developer.shopware.com/docs/guides/upgrades-migrations/preparing-for-shopware-6-8.html>.

## Done Checklist

- [ ] `plugin:list`: 0 upgradeable, all intended plugins active
- [ ] Every page type of the reference list renders; computed-style diff reviewed per breakpoint
- [ ] No empty attributes (`srcset=""` …) where the old system had values
- [ ] Checkout with a test payment method, account pages, search, admin modules of all plugins
- [ ] `messenger:consume` and `scheduled-task:run` ran without new errors
- [ ] Deployment runs `plugin:update:all`, `theme:compile`, `cache:clear`; `APP_SECRET` per environment
