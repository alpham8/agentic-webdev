---
name: shopware-troubleshooting
description: Use when a Shopware 6 change does not take effect or behaves unexpectedly — Twig overrides that do nothing, JS plugins that fail to initialise, admin assets not rebuilding, cache and performance problems, installation and upgrade failures, plus cross-cutting gotchas and the dev tools and bin/console commands used to diagnose them. Triggers on any "why isn't this working" Shopware question, unexplained cache behaviour, or .env.local and console command lookups.
---

# Shopware 6 — Troubleshooting and Gotchas

See the `shopware` skill for the map of Shopware skills.

## Common Gotchas

1. **SW6 DAL — never use raw SQL** for entity data. Use repositories. Direct DBAL only for reporting/aggregations.
2. **SW6 context** — always pass `Context` or `SalesChannelContext` down; never instantiate `Context::createDefaultContext()` in production code (bypasses ACL).
3. **SW5 cache** — call `$context->scheduleClearCache()` in install/update/activate or changes won't appear.
4. **SW6 Twig** — use `{% sw_extends %}` not `{% extends %}` for storefront templates.
5. **SW6 JS** — `PluginBaseClass` comes from `window`, not from an import path.
6. **Don't call `.first()` on aggregation results** — you need the `EntitySearchResult` object.
7. **Upsert requires an ID** — without an ID, every `upsert()` call creates a new record.
8. **ManyToMany updates** — update through the owning entity, not through the mapping repository.
9. **Custom entity tag** — `shopware.entity.definition` entity attribute must match `ENTITY_NAME` constant.
10. **CMS `initElementConfig()`** — must be called in both component AND config; skipping causes undefined config values.
11. **Store API routes** — since 6.7.16 new routes publish an `Extension` via `ExtensionDispatcher`; extend existing routes through their extension events (`onPre`/`onPost`) and decorate only routes without events. Decorators must not repeat `#[Route]` attributes — see `shopware-services`.
12. **ArrayStruct + Twig `.count`** — `ArrayStruct` implements `\Countable`. In Twig, `.count` resolves to the `count()` method (returns number of keys), not to a key named `count`. Use a different key name like `total` to avoid collision: `new ArrayStruct(['total' => $value])`.
13. **CMS slot `getData()` types** — `$slot->getData()` for a `category-navigation` CMS element returns a `Tree` object, not a generic `Struct`. Use `$data->getTree()` (returns `TreeItem[]`), not `$data->get('tree')`.
14. **Sidebar filter styles must scope to desktop** — Custom SCSS for `.is--sidebar` and `.cms-element-sidebar-filter .filter-panel-wrapper` must be wrapped in `@include media-breakpoint-up(lg)`. Without this, the mobile offcanvas filter panel breaks because `display: block` overrides the offcanvas hidden state.
15. **`.nav-main` is a sibling of `.header-main`** — The main navigation bar is outside the header element in the DOM. It can be made `position: sticky` independently without affecting the header (logo, search, cart).

---

## Common Problems & Solutions (SW6)

### Plugin / Service Issues

| Symptom | Cause | Fix |
|---------|-------|-----|
| Plugin not visible in admin after upload | `plugin:refresh` not run | `bin/console plugin:refresh` |
| "Service X does not exist" | Service not registered or container not rebuilt | `bin/console cache:clear`, check `Resources/config/services.php` (XML config is deprecated, removed in 6.8) |
| Entity definition not found | Missing service tag | Tag the definition `shopware.entity.definition` (attribute entities: `shopware.entity`) |
| Subscriber not firing | Not registered / not autoconfigured | `autoconfigure()` in `services.php` or tag `kernel.event_subscriber`; check `bin/console debug:event-dispatcher <event>` |
| `foreach() argument must be of type array` on plugin:refresh | `manufacturerLink` / `supportLink` set as plain string | Use locale-keyed object: `{"de-DE": "...", "en-GB": "..."}` |
| Custom field not in admin | Plugin not updated after adding field | `bin/console plugin:update PluginName` (`Resources/config/custom-fields.xml` is synced on install/update, 6.7.13+) |
| Plugin migration not executed | Plugin migrations run on `plugin:install` / `plugin:update`, not via `database:migrate --all` (core only) | `bin/console plugin:update PluginName`; `updateDestructive()` never runs on plugin install/update |

### Template / Frontend Issues

| Symptom | Cause | Fix |
|---------|-------|-----|
| Twig override has no effect | Wrong path, or using `{% extends %}` instead of `{% sw_extends %}` | Mirror path from `vendor/shopware/storefront/Resources/views/`, use `{% sw_extends %}` |
| JS plugin not initialising | Selector not matching, or JS not built (`theme:compile` compiles SCSS only) | Check `data-*` attribute; build JS with `shopware-cli project storefront-build` (legacy `bin/build-storefront.sh`) and ship `Resources/app/storefront/dist/` |
| Admin changes not visible | Admin assets not rebuilt | `shopware-cli project admin-build` (legacy `bin/build-administration.sh`) — see `shopware-administration` |
| Custom data undefined in template | Data not attached to the page | In the `*PageLoadedEvent` subscriber call `$event->getPage()->addExtension('my_key', $struct)` (a `Struct`); read `page.extensions.my_key` in Twig. Header/footer (ESI, 6.7) see no page data |

### Cache & Performance Issues

| Symptom | Cause | Fix |
|---------|-------|-----|
| Stale data in storefront | HTTP cache not purged, or delayed invalidation not processed | `bin/console cache:clear:http` (reverse proxy or `http` pool); `cache:clear:delayed` flushes pending invalidations; `cache:clear:all` clears everything |
| Config changes not active | `cache:clear` clears only object caches (not HTTP cache, since 6.7); from 6.8 config writes invalidate only `cache-relevant="true"` fields | `bin/console cache:clear:all`; mark storefront-relevant `config.xml` fields `cache-relevant="true"` |
| Cache never invalidates (6.7) | Delayed invalidation runs via scheduled task `shopware.invalidate_cache` — scheduler/worker not running | Run scheduler and worker; check with `bin/console cache:watch:delayed` |
| Scheduled tasks not running | `scheduled-task:run` only dispatches due tasks; a consumer must execute them | Cron `scheduled-task:run --no-wait` plus a `messenger:consume` worker; new task: `scheduled-task:register`; one task now: `scheduled-task:run-single <name>` |

### Installation / Upgrade Issues

| Symptom | Cause | Fix |
|---------|-------|-----|
| `JSON_OVERLAPS` SQL error on SW 6.6 | MariaDB below 10.11 | Upgrade MariaDB to 10.11+ (snapshot first!) |
| `APP_SECRET` missing error | Not set for this environment | Set it in `.env.local` / server env (≥ 32 chars, `bin/console system:generate-app-secret`); `.env` is committed, `.env.dist` belongs to the old ZIP template |
| White page / 500 after update | Plugin incompatible with new SW version | Deactivate plugins one by one; check `var/log/` |
| 500 "Unknown column …" or missing config values after update | `plugin:update` never ran (composer brings code, not schema) | `plugin:update <Name> -n` per plugin until `plugin:list` shows 0 upgradeable — see `shopware-upgrade` |
| Plugin admin module missing after 6.7 update | Plugin ships only a 6.6 webpack build; 6.7 reads `.vite/entrypoints.json` | Rebuild with 6.7 (`shopware-cli project admin-build`), `assets:install` — see `shopware-administration` |
| "non-existent parameter shopware.service_registry.url", `assets:install` exit 255 (6.7.16+) | Services bundle missing in `config/bundles.php` (old Flex recipes) | Register `Shopware\Core\Service\Service::class` or `composer recipes:update` |
| `srcset=""` / empty attributes after 6.7 update | Copied core block uses renamed variables (`srcsetValue` → `srcsetValues`) | Re-copy the block from the target version — see `shopware-upgrade` |
| `composer update` fails: "… conflicts with shopware/conflicts" | A third-party release is blocked for this core version (intended) | Keep the allowed version or update Shopware; never work around it — see `shopware-deployment` |
| Broken third-party release installed although Shopware blocks it | `shopware/conflicts` resolved from Packagist (stale, no re-tags) | Add the `https://shopware.github.io/conflicts/` repository, then `composer update shopware/conflicts` — see `shopware-deployment` |
| Build fails: `paths[0] must be of type string` / "var/plugins.json could not be found" | `bundle:dump` not run before admin build | Run `bin/console bundle:dump` first |
| `FRAMEWORK__APP_URL_FAILED_VERIFICATION` / apps fail to register | Container cannot reach its own `APP_URL`, or `/api` behind basic auth / IP allowlist | Make `APP_URL` reachable from the server, exclude `/api` from auth; `bin/console app:url:status` / `app:url:verify` — see `shopware-apps` |
| Staging copy talks to the live shop's apps | Copied app identity (shop ID) | `bin/console app:shop-id:check`, `app:shop-id:change reinstall-apps`; `system:setup:staging` |


## Frequently Used Dev Tools & Plugins (SW6)

| Tool | Purpose |
|------|---------|
| **FroshDevelopmentHelper** | Debug bar, Twig block name overlay, DAL query log |
| **FroshTools** | Admin UI for cache, queue, feature flags, log viewer |
| **Symfony Profiler** | HTTP request profiler (`/_profiler`), available in `APP_ENV=dev` |
| **SwagPlatformDemoData** | Demo products, categories, customers for fresh installs |

### `.env.local` for Development

```dotenv
APP_ENV=dev
APP_DEBUG=1
APP_SECRET=your-generated-secret
DATABASE_URL="mysql://db:db@db:3306/db"          # DDEV defaults
SHOPWARE_HTTP_CACHE_ENABLED=0
SHOPWARE_HTTP_DEFAULT_TTL=0       # deprecated, removed in 6.8 (http_cache policies)
```

### Useful `bin/console` Commands

```bash
bin/console debug:container | grep product          # Find services by keyword
bin/console debug:event-dispatcher | grep cart      # Find events by keyword
bin/console debug:router                             # All registered routes
bin/console feature:list                             # Show feature flags (feature:enable / feature:disable <FLAG>)
bin/console system:config:get SwagExample.config.myKey
bin/console system:config:set SwagExample.config.myKey value
bin/console sales-channel:list
bin/console user:change-password admin
```
