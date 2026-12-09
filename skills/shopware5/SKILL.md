---
name: shopware5
description: Use when working on Shopware 5 — Enlight architecture, SW 5.2+ plugin structure, the Enlight event and hook system, Smarty templates, end of life and security support via safefive, updating 5.5/5.6 to 5.7.20, PHP 8 compatibility, and the key differences from Shopware 6. Triggers on Enlight, Smarty, SW5 hooks, ExtJS backend, Shopware 5 EOL, safefive, sw:plugin:update, post-update.sh, or migration questions between SW5 and SW6.
---

# Shopware 5

See the `shopware` skill for the map of Shopware skills.

## Shopware 5

### Architecture

Built on **Enlight** (custom MVC framework) + Symfony DIC + Zend components. Backend uses ExtJS.

| Layer | Technology |
|-------|-----------|
| Frontend | Smarty templates (`.tpl`) |
| Backend | ExtJS 4 |
| Framework | Enlight (MVC + event bus) |
| DI | Symfony DIC via `services.xml` |

### Plugin Structure (SW 5.2+)

```
SwagExample/
├── Resources/
│   ├── services.xml
│   ├── config.xml
│   └── views/frontend/
├── Subscriber/
├── Components/
├── plugin.xml
└── SwagExample.php
```

**Plugin class** (extends `Shopware\Components\Plugin`):
```php
class SwagExample extends Plugin
{
    public function install(InstallContext $context): void
    {
        $context->scheduleClearCache(InstallContext::CACHE_LIST_ALL);
    }

    public function uninstall(UninstallContext $context): void
    {
        if ($context->keepUserData()) { return; }
        // drop custom tables/attributes here
    }
}
```

### Enlight Event System

```php
public static function getSubscribedEvents(): array
{
    return [
        'Enlight_Controller_Action_PostDispatchSecure_Frontend_Detail' => 'onProductDetail',
        'Enlight_Controller_Action_PreDispatch_Frontend'               => 'onFrontendPreDispatch',
        'Shopware_Modules_Basket_AddArticle_Start'                     => 'onAddToCart',
    ];
}

public function onProductDetail(\Enlight_Event_EventArgs $args): void
{
    $view = $args->getSubject()->View();
    $view->assign('myVariable', 'value');
}
```

### Hook System (SW5)

Hooks intercept specific class methods. Use when no event exists.

```php
// services.xml: tag="shopware.hook"
class ArticleListHook extends \Enlight_Hook_HookHandler
{
    public function afterGetArticleById(\Enlight_Hook_HookArgs $args): void
    {
        $return = $args->getReturn();
        // modify $return
        $args->setReturn($return);
    }
}
```

Hook types: `before`, `after`, `replace` (`replace` calls `executeParent()` to chain).

### Smarty Templates (SW5)

```smarty
{* Resources/views/frontend/detail/index.tpl *}
{extends file="parent:frontend/detail/index.tpl"}

{block name="frontend_detail_index_detail_inner"}
    <div class="custom-badge">Sale!</div>
    {$smarty.block.parent}
{/block}
```

## Status: End of Life, safefive

- **Shopware AG support ended July 2024.** There will be no 5.8. The last official release is **5.7.20**
  (2025-06-05), PHP `~7.4 || ~8.0 || ~8.1 || ~8.2` — **PHP 8.2 is the maximum**; PHP 8.2's upstream security support
  ends 2026-12-31 (distribution backports afterwards). Deprecations "removed in 5.8" will never take effect. The
  official repository (github.com/shopware5/shopware) is unmaintained since 2026-09.
- **safefive** (Paddox GmbH, official Shopware LTS partner) continues **security fixes and compatibility patches**
  for Shopware **5.5.0+** (5.5, 5.6, 5.7; also Professional/Enterprise) from August 2024 for at least five years.
  No bug fixes, no features.
  - Free "safefive Security Plugin" from the Shopware Store (5.5.0–5.7.20) + license key from the customer portal;
    fixes require a paid contract (price scales with annual online revenue; test/dev systems free). Updates via the
    plugin or as downloads from the portal.
  - Compatibility releases on <https://github.com/safefive/shopware> (`v5.7.20-safefiveN`, PHP up to 8.3 allowed by
    the fork's `composer.json`).
  - <https://safefive.de/>, FAQ <https://safefive.de/faq/>.
- **Developer documentation:** the original Shopware 5 devdocs (developer guides, events, hooks, REST API, themes,
  sysadmin guides) are mirrored unchanged by safefive at <https://devdocs.safefive.de/>. The content is the legacy
  5.6-era state (e.g. "PHP 7.2.0 or higher, MySQL 5.7" in the system requirements) — it contains nothing about
  5.7.20, PHP 8.x or safefive releases. Use it for APIs and concepts; take version facts from this skill.
- Options for an SW5 shop: stay on 5.7.20 + PHP 8.2 with distribution backports, **safefive**, or migrate to
  Shopware 6 — a new Shopware 6 project whose data is moved with the Migration Assistant (see
  `shopware-migration-assistant`; `shopware-upgrade` covers SW6 updates only).

## Updating 5.5 / 5.6 → 5.7.20

**Breaking changes that hit custom code:**

- Symfony 3.4 → 4.4: services are **private by default** — `container->get()` on own services needs `public="true"`.
- `s_articles_attributes.articleID` removed (5.6); implicit string→DateTime conversion in Doctrine entities gone;
  `Widgets_Listing` returns HTML instead of JSON.
- PHP 8: incompatible method signatures in subclasses/decorators are fatal.
- Plugins bundling Symfony 3.4 in their own `vendor/` collide.
- Copies of core classes (`custom/local`, `__Rewrite`, copied controllers) miss later core fixes — replace them, do
  not re-copy.
- Since 5.7.7 every customer has to log in again once.

**Runbook:**

1. DB dump, back up `files/` and `media/`.
2. Maintenance on (5.5 has no CLI for it: set `setoffline` via SQL; reload PHP-FPM if APCu caches config).
3. Uninstall plugins that will be dropped **while the old code is still there**.
4. `composer install --no-scripts` (migrations must not start early), deactivate all non-core plugins.
5. Delete orphaned order details (otherwise migration 1627 fails).
6. `PHP_BINARY=php8.2 app/bin/post-update.sh` (runs the migrations).
7. `bin/console sw:plugin:update <Plugin>` for plugins with a new major.
8. Rename legacy page group keys `gLeft` / `gBottom` → `left` / `bottom` — 5.6 dropped the runtime mapping without a
   migration (footer and menu render empty otherwise).
9. Reactivate plugins in dependency order, `bin/console sw:theme:cache:generate`, `bin/console sw:cache:clear`.
10. Maintenance off: `bin/console sw:config:set setoffline false -d`.

**Composer and dependencies:**

- 5.7.20 pins vulnerable `guzzlehttp/guzzle` (~7.7.0), `guzzlehttp/psr7` (2.5.0) and `setasign/fpdi` (2.3.7) and no
  core release will raise them — require patched versions of the same major via Composer inline aliases.
  Symfony 4.4 advisories have no fix.
- Composer 1 does not check platform requirements of locked packages; Composer 2 does and can reveal e.g. a locked
  package with `php <8.2`. Fix with a targeted update. DDEV ≥ 1.25 delivers Composer 2 even for
  `composer_version: "1"`.
- A committed but gitignored `vendor/` silently drops **new** files from updates (`Class … not found`). Stop
  committing `vendor/`, run `composer install --no-dev -o` on deploy; keep the `vendor/.htaccess` deny rule if
  `vendor/` sits under the docroot (gitignore exceptions must come after the broader rule).

**Plugins:**

- Store plugins still come from the Store / packages.shopware.com. Expired subscriptions only block new downloads;
  installed plugins keep running. Replace discontinued payment and badge plugins.
- Plugin updaters with per-column `ALTER TABLE` can be non-idempotent ("Duplicate column name") — back up before
  retrying, inspect the existence check.
- Check plugin import/export directories under `files/` for a missing `.htaccess` (web-reachable data).

---

## SW5 vs SW6 — Key Differences

| Aspect | Shopware 5 | Shopware 6 |
|--------|-----------|-----------|
| Framework | Enlight + Symfony DIC | Full Symfony |
| Templates | Smarty (`.tpl`) | Twig (`.html.twig`) |
| Backend | ExtJS 4 | Vue.js (Meteor) |
| Data layer | Doctrine ORM + direct SQL | DAL (no raw Doctrine) |
| Events | Enlight string-based | PHP class-based |
| Plugin entry | `Plugin.php` + `plugin.xml` | `Plugin.php` + `composer.json` |
| Hooks | Yes (Enlight Hook) | No — use DAL events or decoration |
| Context | `Shopware()->Shop()` | `Context` / `SalesChannelContext` |
| Assets | LESS + Grunt | SCSS + Webpack/Vite |
| API | REST (`/api/v1/`) | Store API + Admin API (JSON:API) |

---

### Common SW5 Problems

| Symptom | Cause | Fix |
|---------|-------|-----|
| Template override ignored | Cache not cleared or wrong file path | `bin/console sw:cache:clear`, verify path mirrors core |
| Event not firing | Wrong event name | Use `Enlight_Controller_Action_PostDispatchSecure_Frontend_<ControllerName>` |
| Plugin not appearing | Class name doesn't match directory | Both must be identical: `SwagExample/SwagExample.php` |
| Hook not called | `shopware.hook` tag missing | Add `<tag name="shopware.hook"/>` |

---

