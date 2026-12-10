---
name: shopware-versions
description: Use when checking Shopware 6 version compatibility, support or end-of-life dates, or planning an upgrade — the PHP, Node, MySQL/MariaDB, OpenSearch and admin build matrix, breaking changes from 6.4 through 6.7, the upcoming 6.8, and the Vue 2 to Vue 3 administration migration. Triggers on version compatibility questions, "which Shopware version supports", EOL or extended support questions, release schedule, or porting admin components.
---

# Shopware 6 — Versions and Compatibility

See the `shopware` skill for the map of Shopware skills. The upgrade procedure itself (checklist, plugin updates,
storefront regressions, deployment) lives in `shopware-upgrade`; the recommended production stack in
`shopware-hosting`.

Sources of truth: `releases.json`, `composer.json` and `UPGRADE-6.x.md` in
<https://github.com/shopware/shopware>, release notes at <https://developer.shopware.com/release-notes/>.

## Release Cadence and Support

Majors once a year, minors every first Monday of the month, patches on demand. The previous major enters Extended
Support only when the next major is released. After the end of regular support, security fixes come **only via the
Security Plugin**, not as patch releases (see `shopware-security-plugin`).

| Version | Released | Extended support until | Security fixes until |
|---|---|---|---|
| 6.4 | 2021-05 | — | 2025-05-14 (ended) |
| 6.5 (last: 6.5.8.x) | 2023-05 | 2025-05-14 (ended) | 2027-06-01 |
| 6.6 (last: 6.6.10.x) | 2024-03 | 2027-06-01 | 2029-06-01 |
| 6.7 | 2025-06-17 | 2029-06-01 (from 6.7.15) | 2031-06-01 (from 6.7.15) |
| 6.8 | planned 2027-06-01 | — | 2031-06-01 |

Only the last minor of a major receives long support (6.6.10.x, 6.7.15+). Stay on the newest patch of it.

## Compatibility Matrix

### PHP

| Shopware | PHP |
|---|---|
| 6.4 | `^7.4.3 \|\| ^8.0` |
| 6.5 | `~8.1 \|\| ~8.2 \|\| ~8.3` |
| 6.6.0 | `~8.2 \|\| ~8.3`; 8.4 and **8.5 (from 6.6.10.11)** added in later 6.6.10.x |
| 6.7.0 | `~8.2 \|\| ~8.3 \|\| ~8.4`; **8.5 from 6.7.6.0** |
| 6.8 | **min. 8.5** |

Recommended: PHP 8.4+ (driver-specific PDO SQL parsers mitigate some injection techniques). Upgrade PHP in a separate
step from the Shopware major (e.g. 6.6 on 8.2 → PHP 8.3 → 6.7 → PHP 8.5).

### Database

| Shopware | MySQL | MariaDB |
|---|---|---|
| 6.4 | 5.7+ / 8.0 | 10.3+ |
| 6.5 | 8.0 | 10.4–11.0 |
| 6.6 / 6.7 | **min. 8.0.22** (recommended 8.4) | **min. 10.11.6** (recommended 11.4) |
| 6.8 | **min. 8.4** | **min. 11.4** |

MySQL Innovation releases are not supported. `max_allowed_packet ≥ 32M`. MySQL 8.4 requires foreign keys to reference
a complete primary/unique key — for versioned entities that includes `version_id`.

### Node.js, Search, Libraries

| Shopware | Node (admin) | Storefront build | Symfony | Search |
|---|---|---|---|---|
| 6.4 | ≥ 12.21 | webpack | 5.4 | Elasticsearch 7 |
| 6.5 | ≥ 18 | webpack | 6.x | ES 7.8+ / OpenSearch 1+ |
| 6.6 | ≥ 20 (20–24), npm ≥ 10 | webpack 5 | 7.x (7.4 in late 6.6.10) | ES 7.8+ / OpenSearch 1+ |
| 6.7 | 20–24, **25 from 6.7.17**, npm ≥ 10 | webpack 5 + Vite for components | 7.2 → **7.4** (from 6.7.7) | OpenSearch 2.17 recommended, **3.x from 6.7.3.1** |

- **Storefront `engines` in 6.7.17:** Node `^20.19 || >=22.12`, **npm `>=11.8`** — stricter than the admin. Pin
  Node/npm in CI and deployment accordingly.
- php-redis **≥ 6.1** from 6.7.7 (Symfony 7.4).
- Redis 7+ or **Valkey 8** (recommended), RabbitMQ as recommended queue transport.

### Admin Build System

| Shopware | Vue | Admin build | Components | Bootstrap (storefront) |
|---|---|---|---|---|
| 6.4 / 6.5 | Vue 2 | webpack 4 | `sw-*` | 4 / 5 |
| 6.6 | **Vue 3** (compat layer) | **webpack 5** | `sw-*` | 5.3 |
| 6.7 | Vue 3, compat layer removed | **Vite** | **Meteor `mt-*`** | 5.3 |
| 6.8 | Vue 3 | **Vite 8** (Rolldown) | Meteor | — |

Builds and watchers: `shopware-cli project admin-build|storefront-build|admin-watch|storefront-watch`. The recipe
scripts `bin/build-*.sh` / `bin/watch-*.sh` still exist in 6.6 and 6.7 but are deprecated since May 2026. Details of the Vite switch: `shopware-administration`.

---

## Breaking Changes by Version (Plugin and Project Impact)

### 6.4.0.0
- PHP minimum **7.4** (`sodium` required)
- Route annotations deprecated → Symfony route `defaults`
- `AbstractMessageHandler` deprecated → `MessageSubscriberInterface`

### 6.5.0.0
- `AbstractMessageHandler` removed
- **Bootstrap 5**: `data-toggle` → `data-bs-toggle`, JS plugins refactored, CSS classes changed
- Auto-loaded DAL associations removed — add explicitly: `order.stateMachineState`,
  `order_transaction.stateMachineState`, `order_delivery.stateMachineState`, `order_delivery.shippingOrderAddress`,
  `tax_rule.type`, `import_export_log.file`

### 6.6.0.0
- **Symfony 7**, **PHPUnit 10**, PHP 8.1 and MySQL 5.7 dropped
- **Vue 3** (`v-model` → `v-model:value` on custom components, `vue-meta` removed), **webpack 5**
- `ScheduledTaskHandler::getHandledMessages()` removed → `#[AsMessageHandler]`
- `EntityExtension::getDefinitionClass()` deprecated → `getEntityName()`
- HTTP cache classes `@internal` — use events

### 6.7.0.0

**Administration**
- **Vite replaces webpack.** Plugins extending the admin need a **separate 6.7 build** — 6.7 loads plugin admin code
  only from Vite output (`.vite/entrypoints.json`); a 6.6 webpack build is not loaded.
- **All admin components are async** — a `ref` to a child can be `undefined` at first.
- Vue 2 compat layer removed, **Vuex → Pinia**, vue-i18n 10.
- **Meteor components replace `sw-*` base components** (`sw-button` → `mt-button`, `sw-text-field` → `mt-text-field`,
  `sw-card` → `mt-card`, `sw-icon` → `mt-icon`, …) with standard `v-model`.
- Axios 1.x available next to 0.x (`CancelToken` → `AbortController`); 6.8 is 1.x only.

**Cache and storefront rendering**
- **Delayed cache invalidation** is the default (scheduled task `shopware.invalidate_cache`; the docs state 5 min in the caching guide and 20 s in the scheduled-task table — check `scheduled-task:list`).
  Immediate: header `sw-force-cache-invalidate: 1`, `bin/console cache:clear:delayed`.
- **Store API route caching removed** (`Cached*Route` classes gone), fine-grained cache tagging removed.
- **Header and footer rendered via ESI** (`frontend.header`, `frontend.footer`, templates
  `storefront/layout/header.html.twig` / `footer.html.twig`, blocks `base_esi_header` / `base_esi_footer`). Header
  extensions must extend the new templates; header data comes via `headerParameters`.
- **Varnish requires the XKey module**; Redis tag storage and `reverse_proxy.redis_url` removed.

**Core / PHP**
- All class properties have **native types** — subclasses must match.
- **Payment handlers:** single `AbstractPaymentHandler` replaces Async/Prepared/Sync/Refund/Recurring interfaces;
  handlers receive `orderTransactionId`, request and context; prepared-payment `capture` removed.
- `technicalName` required for payment and shipping methods; customer default payment method removed.
- **Plugin custom entities (`entities.xml`) removed.**
- **Admin API JWT signed with `APP_SECRET`** (≥ 32 chars); RSA JWT keys and `system:generate-jwt-secret` removed.
- `AccountService::login()` removed → `loginByCredentials()` / `loginById()`.
- DBAL 4, PHPUnit 11, Dompdf 3, oauth2-server 9; non-spec `/api/oauth/token` requests rejected.
- Messenger rejects messages **> 256 KB**; `ScheduledTaskHandler` requires a logger.
- Services bundle must be registered in `config/bundles.php` (Flex does this — missing →
  "non-existent parameter shopware.service_registry.url").
- Redis config keys `*.dsn` / `*.redis_url` deprecated → named `*.connection`.
- Twig `spaceless` filter removed.

**Storefront (accessibility, European Accessibility Act)**
- Base font size **0.875rem → 1rem**, `$paragraph-margin-bottom` 2rem, links underlined.
- Flyout navigation replaced by a Bootstrap navbar (`layout/navbar/*`, `.main-navigation` → `.nav-main`).
- Line items `div` → `ul/li`, pagination via anchors, modals open via `<button>`, `sw_icon` gets `aria-hidden`.
- Product box: duplicate image link removed, tile uses `stretched-link`.
- Image variables `srcsetValue`/`sizesValue` → arrays `srcsetValues`/`sizesValues`; `page.footer.*` → `footer.*`.
- `StorefrontController::setTwig()`, `ThemeFileImporter`, `query-string` npm package removed.

### Notable 6.7 Minor Releases

| Release | Change |
|---|---|
| 6.7.3.1 | OpenSearch 3.x support |
| 6.7.6.0 | PHP 8.5 support |
| 6.7.7 | Symfony 7.4 (php-redis ≥ 6.1), `Request::get()` deprecated, DBAL 4.4 |
| 6.7.11 | MCP server introduced behind the `MCP_SERVER` feature flag |
| 6.7.12 | opt-in dedicated `webhook` messenger transport |
| 6.7.14 | MCP server no longer behind a feature flag (still experimental until 6.8) |
| 6.7.15 | long-term branch (security fixes until 2031); document generation v2 |
| 6.7.16 | MCP integrations need an explicit allowlist (unset now means nothing allowed); services bundle required in `bundles.php` |
| 6.7.17 | Node 25 for admin; storefront requires npm ≥ 11.8; OAuth login for MCP clients on `/api/_mcp`; MCP tools return `McpToolResult` |

## Shopware 6.8 (planned 2027-06-01)

PHP **8.5**, MySQL **8.4** / MariaDB **11.4**, **Symfony 8**, **Twig 4**, PHPUnit 13, admin on **Vite 8**, Axios 1.x
only (source: `UPGRADE-6.8.md` in shopware/shopware). Further 6.8 changes:

- **Plugin XML container config removed** (`services.xml`, `routes.xml`, XML package config; deprecated in 6.7) →
  `services.php` / `routes.php`.
- `CACHE_REWORK` default: logged-in and cart pages cached, cache-control via policies, only `sw-cache-hash` relevant.
- System config writes invalidate caches only for `config.xml` fields with `cache-relevant="true"` (6.7.12+).
- `product.states` → `product.type` (`LineItemProductTypeRule`); document generation v2 default (v1 removed in 6.9).
- `sw-currency` / `sw-states` cookies removed; inline app `<custom-fields>` removed (use `custom-fields.xml`).
- Language Pack plugin removed (translations integrated in core, `translation:install`).

Prepare on 6.7 (full checklist in `shopware-upgrade`):

- Run with `V6_8_0_0=1` (not `FEATURE_ALL`), check with `shopware-cli project validate --check-against next-major`.
- Try the Vite 8 admin build: `ADMIN_VITE_8=1 composer watch:admin` (per `UPGRADE-6.8.md`, not in the docs site).
- `import.meta.glob` extglob patterns (`!(*.spec)`) must become negated array patterns:
  `bin/console administration:upgrade-extensions -- --only=YourPlugin --target=6.8 --write` (per `UPGRADE-6.8.md`).
- Check foreign keys to versioned tables include `version_id` (MySQL 8.4).

## Vue 2 → Vue 3 (6.5 → 6.6)

| Aspect | Vue 2 (≤ 6.5) | Vue 3 (≥ 6.6) |
|---|---|---|
| `v-model` on custom component | `v-model="val"` | `v-model:value="val"` |
| Template event name | `@change` | renamed to specific event |
| `vue-meta` | supported | removed |

Plugins supporting both ranges maintain two admin templates (or two plugin versions).
