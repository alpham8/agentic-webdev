---
name: shopware-content-seo
description: Use when a Shopware 6 plugin adds or changes SEO URLs (static or for custom entities), sitemap entries (add, modify, exclude), robots.txt directives, mail templates or mail data, allowed media file extensions, media that must not be purged, remote/CDN thumbnails, stock reading/writing or an external stock source, or the agentic files /llms.txt and /agents.md. Triggers on SeoUrlRouteInterface, SeoUrlUpdater, shopware.seo_url.route, AbstractUrlProvider, SitemapQueryEvent, shopware.sitemap.excluded_urls, RobotsDirectiveParsingEvent, AbstractMailService, MediaFileExtensionWhitelistEvent, UnusedMediaSearchEvent, remote_thumbnails, AbstractStockStorage, sales-channel:file:enable.
---

# Shopware 6 — SEO URLs, Sitemap, robots.txt, Mail, Media, Stock

See the `shopware` skill for the map of Shopware skills. DI examples use `services.php` (XML is removed in 6.8).
Docs: <https://developer.shopware.com/docs/guides/plugins/plugins/content/>

## SEO URLs

**Static page** (own storefront controller route): insert `seo_url` rows in a plugin migration (sales channel,
language, `route_name`, `path_info`, `seo_path_info`, `is_canonical`).

**Dynamic SEO URLs for own entities:**

```php
final class ExamplePageSeoUrlRoute implements SeoUrlRouteInterface
{
    public const ROUTE_NAME = 'frontend.example.page';
    public const DEFAULT_TEMPLATE = '{{ example.name }}';

    public function __construct(private readonly ExampleDefinition $exampleDefinition) {}

    public function getConfig(): SeoUrlRouteConfig
    {
        return new SeoUrlRouteConfig($this->exampleDefinition, self::ROUTE_NAME, self::DEFAULT_TEMPLATE, true);
    }

    public function prepareCriteria(Criteria $criteria, SalesChannelEntity $salesChannel): void {}

    public function getMapping(Entity $example, ?SalesChannelEntity $salesChannel): SeoUrlMapping
    {
        return new SeoUrlMapping(
            $example,
            ['exampleId' => $example->getId()],    // route parameters
            ['example' => $example->jsonSerialize()],    // template variables
        );
    }
}
```

```php
$services->set(ExamplePageSeoUrlRoute::class)
    ->args([service(ExampleDefinition::class)])
    ->tag('shopware.seo_url.route');
```

- Regenerate on writes: subscribe to the entity's `EntityWrittenEvent` and call
  `SeoUrlUpdater::update(ExamplePageSeoUrlRoute::ROUTE_NAME, $event->getIds())`; on `<entity>.deleted`
  (`EntityDeletedEvent`) call `update()` again — it marks the URLs `is_deleted`.
- The template (`DEFAULT_TEMPLATE`) can be changed by merchants in SEO settings once the route exists.

## Sitemap

| Goal | Mechanism |
|---|---|
| Add URLs | class extending `AbstractUrlProvider` (`getName()`, `getUrls(SalesChannelContext, int $limit, ?int $offset): UrlResult`, `getDecorated()`), tag `shopware.sitemap_url_provider` |
| Filter core entries by entity data (recommended) | subscribe to `SitemapQueryEvent`; for products the name is `ProductUrlProvider::QUERY_EVENT_NAME` (`sitemap.query.product`), modify `$event->query` |
| Change a core provider's output | decorate the provider (`AbstractUrlProvider`) |
| Exclude single records | config `shopware.sitemap.excluded_urls` with `salesChannelId`, `resource` (entity class, e.g. `Shopware\Core\Content\Product\ProductEntity`), `identifier` (record ID) |

Generate: `bin/console sitemap:generate`. On large shops disable the scheduled task
(`shopware.sitemap.scheduled_task.enabled: false`, 6.7.1+) and run the command via cron (see `shopware-hosting`).

## robots.txt (6.7.1+, events 6.7.5+)

Full `robots.txt` support with directives and user-agent blocks is configured by the merchant. Plugins extend it
with event listeners:

- `RobotsDirectiveParsingEvent` — after parsing: modify the result, validate, inject dynamic directives.
- `RobotsUnknownDirectiveEvent` — handle or silence known non-standard directives.

## Mail

- **New template:** migration inserting into `mail_template_type` (technical name), `mail_template` and
  `mail_template_translation` per language (look up languages by locale, never assume IDs).
- **Additional template data:** decorate `AbstractMailService` (`send(array $data, Context $context,
  array $templateData = [])`, `getDecorated()`), add your variables to `$templateData`, call the decorated service.
- For flow-triggered mails prefer providing data on the triggering event (see `shopware-flow-rules`).

## Media

| Need | Mechanism |
|---|---|
| Allow another file extension | subscriber on `MediaFileExtensionWhitelistEvent`: `getWhitelist()`, add, `setWhitelist()` |
| Keep media referenced without foreign key (JSON, config) from being purged | subscriber on `UnusedMediaSearchEvent` (dispatched in batches by `UnusedMediaPurger`) — mark the IDs you still use (6.5.1+) |
| Thumbnails from an external CDN (6.6.4+) | `shopware.media.remote_thumbnails.enable: true`, `pattern` (default `{mediaUrl}/{mediaPath}?width={width}&ts={mediaUpdatedAt}`); custom URLs via the extension point `ResolveRemoteThumbnailUrlExtension` (`remote_thumbnail_url.resolve`, 6.7.1+) |

With remote thumbnails enabled Shopware stops generating thumbnail files and records itself.

## Stock

- Read and write the current stock through **`product.stock`** (real-time value) via the product repository.
- External source of truth: decorate `Shopware\Core\Content\Product\Stock\AbstractStockStorage` —
  `load()` to provide stock from a third-party system, `alter(array $changes, Context $context)` to forward stock
  changes (order placed, cancelled, deleted,
  reopened, line items changed) — call the decorated `alter()` as well.

## Agentic Files (6.7.12+)

Per sales channel Shopware can serve `/llms.txt`, `/agents.md` and `/.well-known/ai-catalog.json`, generated from
Twig templates under `Resources/views/files/agentic/` (`llms.txt.twig`, `agents.md.twig`,
`.well-known/ai-catalog.json.twig`). Plugins extend the default templates like any storefront template.

- Enable in the Administration per sales channel, or `bin/console sales-channel:file:enable [ids...] --all`
  (6.7.17+; enables `/llms.txt` and `/AGENTS.md`, not the AI catalog; always exits 0, safe in deployment hooks).

Cookie consent and cookie groups belong to the storefront (`shopware-storefront`).
