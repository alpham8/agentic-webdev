---
name: shopware-storefront
description: Use when building the Shopware 6 storefront in a plugin — custom controllers and pages, page loaders, adding data to pages and pagelets, header/footer via ESI (6.7), HTTP cache for custom routes, cookies in the consent manager, Twig template blocks and overrides, storefront JavaScript plugins and their build, and storefront components (6.7.11+). Triggers on StorefrontController, PageLoader, PageLoadedEvent, addExtension, sw_extends, block overrides, base_esi_header, _httpCache, CookieGroupCollectEvent, window.PluginManager, storefront-build, <twig:…> components.
---

# Shopware 6 — Storefront

PHP conventions come from `rules/`, not from this skill. Twig attribute formatting follows `rules/01`: all
attributes on one line. Themes (`theme.json`, SCSS variables, theme config): `shopware-themes`. See the `shopware`
skill for the map of Shopware skills. Docs: <https://developer.shopware.com/docs/guides/plugins/plugins/storefront/>.

## Custom Controller + Page

Pattern: controller → page loader (data via **Store API routes**, not repositories) → page → `*PageLoadedEvent`.

```php
#[Route(defaults: [PlatformRequest::ATTRIBUTE_ROUTE_SCOPE => [StorefrontRouteScope::ID]])]
class ExampleController extends StorefrontController
{
    public function __construct(private readonly ExamplePageLoader $pageLoader)
    {
    }

    #[Route(path: '/example', name: 'frontend.example.page', methods: ['GET'], defaults: ['_httpCache' => true])]
    public function index(Request $request, SalesChannelContext $context): Response
    {
        return $this->renderStorefront('@SwagExample/storefront/page/example/index.html.twig', [
            'page' => $this->pageLoader->load($request, $context),
        ]);
    }
}
```

```php
class ExamplePageLoader
{
    public function __construct(
        private readonly GenericPageLoaderInterface $genericLoader,
        private readonly AbstractExampleRoute $exampleRoute,
        private readonly EventDispatcherInterface $eventDispatcher,
    ) {
    }

    public function load(Request $request, SalesChannelContext $context): ExamplePage
    {
        $page = ExamplePage::createFrom($this->genericLoader->load($request, $context));
        $page->setExamples($this->exampleRoute->load(new Criteria(), $context)->getExamples());

        $this->eventDispatcher->dispatch(new ExamplePageLoadedEvent($page, $context, $request));

        return $page;
    }
}
```

| Topic | Rule |
|---|---|
| Registration | `routes.php`: `$routes->import('../../Storefront/**/*Controller.php', 'attribute')`; controller service `->public()->call('setContainer', [service('service_container')])` |
| Route names | must start with `frontend.`, `widgets.` or `payment.`; other names need `storefront.router.allowed_routes` in `Resources/config/packages/storefront.yaml` (6.7.2+, load packages in `build()`) |
| AJAX routes | `defaults: ['XmlHttpRequest' => true]`, return `JsonResponse` or a rendered fragment |
| Writes | call a Store API route, respond with `createActionResponse()` |
| Parity | every storefront feature should also exist as a Store API route (headless) |
| Core controllers | all Storefront controllers are `@internal` — never extend them; use events or your own routes |

## Adding Data to Existing Pages

Add a **`Struct`** as extension on the page or pagelet — not `assign()` with scalars:

```php
public function onFooterPageletLoaded(FooterPageletLoadedEvent $event): void
{
    $count = $this->productCountRoute->load($event->getSalesChannelContext())->getProductCount();   // Store API route
    $event->getPagelet()->addExtension('product_count', $count);   // $count is a Struct
}
```

Twig: `{{ footer.extensions.product_count.count }}` / `{{ page.extensions.my_key.value }}`.

**Header and footer (6.7): rendered via ESI** as separate requests (`frontend.header`, `frontend.footer`) — page data
is **not** available there.

```twig
{% block base_esi_header %}
    {% set headerParameters = headerParameters|merge({ 'swagExample': { 'activeRoute': activeRoute } }) %}
    {{ parent() }}
{% endblock %}
```

Read in `layout/header.html.twig` as `headerParameters.swagExample.activeRoute`. Only scalar parameters (they travel
as query parameters). In PHP: `StorefrontRenderEvent` → `getParameter('headerParameters')` / `setParameter(...)`.
Template extensions for header/footer content must extend `storefront/layout/header.html.twig` /
`footer.html.twig`.

## HTTP Cache for Custom Routes

- Cacheable: `defaults: ['_httpCache' => true]` on GET routes; pages identical for everyone should be cacheable.
- Invalidation: add tags (`CacheTagCollector::addTag()`) so entity writes invalidate your pages; invalidation is
  **delayed** (scheduled task, ~5 min) unless forced (`sw-force-cache-invalidate: 1`, `cache:clear:delayed`).
- Cache variation by own state: `HttpCacheCookieEvent` / `HttpCacheKeyEvent`; the key is the `sw-cache-hash` cookie.
- **6.8 (`CACHE_REWORK` default):** pages for logged-in customers and filled carts are cached too — keep personal
  data out of cacheable responses (load it via ESI/AJAX); caching behaviour comes from configurable policies; only
  `RuleAreas::PRODUCT_AREA` rules affect the cache hash by default. Do not rewrite cache headers in listeners.
- Plugin config values that change storefront output need `cache-relevant="true"` (see `shopware-services`).

Docs: <https://developer.shopware.com/docs/guides/plugins/plugins/storefront/advanced/add-caching-to-custom-controller.html>.

## Cookies (Consent Manager)

```php
final class CookieListener
{
    public function __invoke(CookieGroupCollectEvent $event): void
    {
        // add CookieEntry objects to an existing or new CookieGroup
    }
}
```

```php
$services->set(CookieListener::class)
    ->tag('kernel.event_listener', ['event' => CookieGroupCollectEvent::class]);
```

Since 6.7.3 cookies are `CookieEntry` / `CookieGroup` objects (array format and `CookieProviderInterface`
deprecated). React in JS to the `COOKIE_CONFIGURATION_UPDATE` event; load tracking scripts only after consent.

## Templates (Twig)

Override by mirroring the path under `Resources/views/storefront/`:

```twig
{# Resources/views/storefront/layout/header/logo.html.twig #}
{% sw_extends '@Storefront/storefront/layout/header/logo.html.twig' %}

{% block layout_header_logo_link %}
    <h2>Hello world!</h2>
    {{ parent() }}
{% endblock %}
```

- `{% sw_extends %}` / `sw_include` / `sw_embed` (multi-inheritance across plugins), not plain `extends`.
- `{{ parent() }}` keeps the original content. Block names: `vendor/shopware/storefront/Resources/views/`.
- Core may not move, rename or remove blocks, variables, selectors or snippet keys in a minor — overrides are safe
  within a major. Deprecated blocks carry `{# @deprecated tag:vX #}`; re-check overrides on every major
  (`shopware-upgrade`).
- Plugin templates apply to every sales channel; theme templates only where the theme is assigned.
- 6.7 removed the price asterisk (`*`) in favour of the text "Prices incl. VAT plus shipping costs" — do not
  reintroduce it.
- Snippets: `src/Resources/snippet/<domain>.<locale>.json` with 2-letter locales (e.g. `swag-example.de.json`);
  `<domain>.<locale>.base.json` for complete base translations of a new language.

## JavaScript Plugins

```javascript
// Resources/app/storefront/src/my-plugin/my-plugin.plugin.js
const { PluginBaseClass } = window;

export default class MyPlugin extends PluginBaseClass
{
    init()
    {
        this.el.addEventListener('click', this._onClick.bind(this));
    }

    _onClick(event)
    {
        // ...
    }
}
```

```javascript
// Resources/app/storefront/src/main.js
window.PluginManager.register('MyPlugin', () => import('./my-plugin/my-plugin.plugin'), '[data-my-plugin]');
```

- `init()` is the entry point; `this.el` is the matched element. Override core plugins with
  `PluginManager.override()`.
- **Build:** `bin/console theme:compile` compiles SCSS only — JavaScript needs a storefront build:
  `shopware-cli project storefront-build`; watcher `shopware-cli project storefront-watch` (legacy, deprecated:
  `bin/build-storefront.sh` / `bin/watch-storefront.sh`; platform checkout 6.7.11+: `composer storefront:dev-server`, Vite).
- Output `src/Resources/app/storefront/dist/storefront/js/<plugin-name>/<plugin-name>.js` — **ship it with the
  plugin**; shops do not build plugin JS on install.
- `iterator.helper.js` is deprecated for 6.8 — use native loops.

## Storefront Components (6.7.11+)

Reusable Twig components based on Symfony UX Twig Components in `Resources/views/components/`:

```twig
<twig:SwagExample:Button:Primary label="Buy now!" size="lg" />
```

- Anonymous (template-only) components work in plugins and apps; PHP-class components only in plugins.
- Component SCSS/JS is built by a **separate Vite build at build time**, not by `theme:compile`; use CSS custom
  properties (`var(--sw-color-brand-primary)`) instead of `$sw-*` SCSS variables.
- Extensions must **ship the built component artifacts** (they land in the bundle's public directory). Optional
  `Resources/app/storefront/vite.components.config.mts` via `createComponentBuildConfig()`.

Docs: <https://developer.shopware.com/docs/concepts/framework/storefront-components.html>.
