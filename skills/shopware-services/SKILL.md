---
name: shopware-services
description: Use when wiring Shopware 6 backend code in a plugin — services.php dependency injection, event subscribers, extension points (ExtensionDispatcher, .pre/.post/.error), Store API routes, service decoration rules, plugin lifecycle (install, update, uninstall, keepUserData), message queue, scheduled tasks, plugin configuration via config.xml, domain exceptions, logging channels, and the @internal/@final public-API rules. Triggers on services.php, services.xml migration, EventSubscriberInterface, Extension::NAME, AbstractRoute, getDecorated, DecorationPatternException, ScheduledTaskHandler, AsMessageHandler, config.xml, cache-relevant, HttpException, or plugin lifecycle methods.
---

# Shopware 6 — Services, Events and Configuration

PHP conventions come from `rules/`, not from this skill. See the `shopware` skill for the map of Shopware skills.
Docs: <https://developer.shopware.com/docs/guides/plugins/plugins/>.

## Dependency Injection: `services.php`

Plugin **XML** service, route and package configuration is **deprecated in 6.7** (deprecation log naming bundle and
file), **throws with the 6.8 major flag** and is **removed in 6.8**. `services.php`, `routes.php` and PHP package
config work on every supported 6.x version — migrate every `src/Resources/config/*.xml` now.

```php
// src/Resources/config/services.php
use Symfony\Component\DependencyInjection\Loader\Configurator\ContainerConfigurator;

use function Symfony\Component\DependencyInjection\Loader\Configurator\service;

return static function (ContainerConfigurator $configurator): void {
    $services = $configurator->services()
        ->defaults()
            ->autowire()
            ->autoconfigure();

    $services->load('Swag\\Example\\', '../../')
        ->exclude('../../{Resources,Migration,*.php}');

    $services->set(ExampleService::class)
        ->args([service('product.repository')]);   // explicit where autowiring cannot resolve IDs
};
```

- Repositories and many core services have string IDs (`product.repository`) — wire them explicitly.
- Storefront controllers: `->public()->call('setContainer', [service('service_container')])`.
- `shopware-cli extension fix` converts XML to **YAML** (`symfony-xml` fixer); this repository prefers PHP — run it with
  `--exclude symfony-xml` and migrate by hand.

## Public API: What You May Use

| Marker | Meaning for plugins |
|---|---|
| `@internal` | not public API — do not use, extend, decorate or reference; changes in any release. **All Storefront controllers, migrations, message handlers, compiler passes and bundles in core are `@internal`** |
| `@final` / `final class` | use it, but do not extend it; extend structs via `Struct::addExtension()` |
| `@experimental feature:X stableVersion:v6.8.0` | no BC promise until stable |
| `@deprecated tag:v6.8.0` | removed in 6.8 — deprecation notices are your upgrade to-do list |
| BC-change attributes (`Shopware\Core\Framework\Deprecation\BCChange\*`, e.g. `#[NewRequiredParameter]`, `#[BecomesFinal]`, `#[ClassMoved]`) | announced breaking changes for the next major; check with `shopware-cli extension validate --check-against next-major --only phpstan` |

Guidelines: <https://developer.shopware.com/docs/resources/guidelines/code/core/internal.html>.

## Choosing an Extension Mechanism

| Goal | Use |
|---|---|
| React to something that happened | event subscriber (`EventSubscriberInterface`) |
| Change inputs, enrich or replace the result of a core operation that publishes an extension point | **extension point** subscriber (`<NAME>.pre` / `.post` / `.error`) — preferred |
| Replace a service without an extension point | decoration of the **abstract** class |
| Add data to entities, pages, results | `Struct` extensions (`addExtension()`), EntityExtension |

## Event Subscribers

```php
final class ProductSubscriber implements EventSubscriberInterface
{
    public static function getSubscribedEvents(): array
    {
        return [
            ProductEvents::PRODUCT_LOADED_EVENT => 'onProductsLoaded',
            'product.written' => 'onProductWritten',
        ];
    }

    public function onProductsLoaded(EntityLoadedEvent $event): void
    {
        foreach ($event->getEntities() as $product) {
            // ...
        }
    }
}
```

With `autoconfigure()` the `kernel.event_subscriber` tag is added automatically; otherwise tag it.

- `EntityWrittenEvent` (`<entity>.written`) runs in **system scope** — see `shopware-dal`.
- `PageLoadedEvent` subtypes — add page data (see `shopware-storefront`).
- Route events: `{route}.request`, `{route}.response`, `{route}.render`, `{route}.encode` (Store API),
  `{route}.controller` (6.6.11+).
- Business events feed the Flow Builder; with `FLOW_EXECUTION_AFTER_BUSINESS_PROCESS` (default in 6.8) flows run
  deferred after the request/message — flow actions must not assume synchronous execution.

Custom events implement `ShopwareEvent` / `ShopwareSalesChannelEvent` (and `SalesChannelAware`); dispatch via the
injected `EventDispatcherInterface`.

## Extension Points (`ExtensionDispatcher`)

Core operations publish an `Extension` object around their default implementation:

| Phase | Listener can |
|---|---|
| `<NAME>.pre` | change public input properties; set `$extension->result` + `stopPropagation()` to replace the operation |
| `<NAME>.post` | inspect/enrich `$extension->result` |
| `<NAME>.error` | read `$extension->exception`, set a fallback `result` (otherwise the exception is rethrown) |

Known points: `ResolveListingExtension` (`listing-loader.resolve`), `ProductPriceCalculationExtension`
(`product.calculate-prices`), `CheckoutPlaceOrderExtension` (`checkout.place-order`), CMS
`CmsSlotsDataCollectExtension` / `CmsSlotsDataEnrichExtension` / `CmsSlotsDataResolveExtension`, and **Store API
route extensions from 6.7.16** (e.g. `ProductSearchRouteExtension`). Check the `NAME` constant in core before
subscribing by string; the classes offer `::onPre()` / `::onPost()` helpers.

```php
final class ProductSearchSubscriber implements EventSubscriberInterface
{
    public static function getSubscribedEvents(): array
    {
        return [ProductSearchRouteExtension::onPre() => 'onPre'];
    }

    public function onPre(ProductSearchRouteExtension $extension): void
    {
        $extension->criteria->setLimit(10);
    }
}
```

Listener priorities replace decorator order. Docs:
<https://developer.shopware.com/docs/guides/plugins/plugins/framework/extension/>.

## Store API Routes

**New routes (6.7.16+):** a plain route class that publishes its own extension — no abstract class.

```php
/** @extends Extension<ExampleRouteResponse> */
final class ExampleRouteExtension extends Extension
{
    public const NAME = 'example-route.load';

    /** @internal The route owns construction; the properties are public API. */
    public function __construct(
        public readonly Criteria $criteria,
        public readonly SalesChannelContext $context,
    ) {
    }
}
```

```php
#[Route(defaults: [PlatformRequest::ATTRIBUTE_ROUTE_SCOPE => [StoreApiRouteScope::ID]])]
class ExampleRoute
{
    public function __construct(
        private readonly EntityRepository $exampleRepository,
        private readonly ExtensionDispatcher $extensions,
    ) {
    }

    #[Route(path: '/store-api/example', name: 'store-api.example.search', methods: ['GET'], defaults: ['_entity' => 'swag_example'])]
    public function load(Criteria $criteria, SalesChannelContext $context): ExampleRouteResponse
    {
        return $this->extensions->publish(
            name: ExampleRouteExtension::NAME,
            extension: new ExampleRouteExtension($criteria, $context),
            function: $this->_load(...),
        );
    }

    private function _load(Criteria $criteria, SalesChannelContext $context): ExampleRouteResponse
    {
        return new ExampleRouteResponse($this->exampleRepository->search($criteria, $context->getContext()));
    }
}
```

```php
// src/Resources/config/routes.php
return static function (RoutingConfigurator $routes): void {
    $routes->import('../../Core/**/*Route.php', 'attribute');
    $routes->import('../../Storefront/**/*Controller.php', 'attribute');
};
```

`ExampleRouteResponse extends StoreApiResponse` (`@property EntitySearchResult<ExampleCollection> $object`).

**Changing an existing core route:** subscribe to its route extension (6.7.16+). For plugins that also support older
versions, decorate the route's abstract class — and **do not copy `#[Route]` attributes into the decorator**.

## Service Decoration

Only for services with an abstract decorator contract (`Abstract*` with `getDecorated()`).

```php
class ExampleServiceDecorator extends AbstractExampleService
{
    public function __construct(private readonly AbstractExampleService $decorated)
    {
    }

    public function getDecorated(): AbstractExampleService
    {
        return $this->decorated;
    }

    public function doSomething(): string
    {
        return $this->decorated->doSomething() . ' decorated';
    }
}
```

```php
$services->set(ExampleServiceDecorator::class)
    ->decorate(ExampleService::class)
    ->args([service('.inner')]);
```

Rules (enforced in core by `DecorationPatternRule`):

- The core implementation throws `DecorationPatternException` from `getDecorated()`.
- A decorator **must call the inner service** unless it deliberately replaces it — otherwise every other plugin's
  decorator and the core logic silently disappear. Debug chains with
  `bin/console debug:container --show-arguments <service-id>`.
- Implementations must not add public methods and **must not be event subscribers**.
- Type-hint the abstract class in constructors, never the concrete one (bypasses the chain).
- Never branch on the concrete class (`$service::class === Foo::class`).
- New methods on your own abstract classes start as non-abstract methods delegating to `getDecorated()`.

## Plugin Lifecycle

| Method | Runs | Notes |
|---|---|---|
| `install()` / `postInstall()` | install / after successful install | schema via migrations, not here |
| `update()` / `postUpdate()` | update / after successful update | DB changes belong in migrations |
| `activate()` / `deactivate()` | (de)activation | deactivation fails if active plugins depend on it |
| `uninstall()` | uninstall | clean up only if `!$context->keepUserData()` |

On uninstall **without** keepUserData Shopware also: deletes the plugin's rows in `migration` (before your hook — a
reinstall re-runs migrations, so keep them re-runnable), removes `system_config` keys declared in `config.xml`,
removes custom field sets from `custom-fields.xml`, deletes the plugin's theme. Shopware never drops plugin tables —
do it in `uninstall()`. CLI: `bin/console plugin:uninstall SwagExample --keep-user-data`; the Admin API treats a
missing `keepUserData` as `false`.

## Message Queue

```php
final class SmsNotification implements AsyncMessageInterface   // LowPriorityMessageInterface → low_priority queue (6.5.7+)
{
    public function __construct(public readonly string $content)
    {
    }
}

#[AsMessageHandler]
final class SmsHandler
{
    public function __invoke(SmsNotification $message): void
    {
        // ...
    }
}
```

Dispatch via injected `Symfony\Component\Messenger\MessageBusInterface` (`messenger.default_bus`). Messages without
the async interface are handled synchronously. Messages larger than 256 KB are rejected (6.7). A worker
(`messenger:consume async low_priority`) must run.

## Scheduled Tasks

```php
class ExampleTask extends ScheduledTask
{
    public static function getTaskName(): string { return 'swag.example_task'; }
    public static function getDefaultInterval(): int { return 300; }
}

#[AsMessageHandler(handles: ExampleTask::class)]
class ExampleTaskHandler extends ScheduledTaskHandler
{
    public function run(): void
    {
        // task logic
    }
}
```

```php
$services->set(ExampleTask::class)->tag('shopware.scheduled.task');
$services->set(ExampleTaskHandler::class)
    ->args([service('scheduled_task.repository'), service('logger')])
    ->tag('messenger.message_handler');
```

- `bin/console scheduled-task:register` registers new tasks without reinstalling; `scheduled-task:run` dispatches due
  tasks to the queue — a `messenger:consume` worker executes them.
- Next run from your own data: implement `DynamicallyScheduledTaskHandler::getNextExecutionTime()` (6.7.13+).
- 6.6 removed `getHandledMessages()`; 6.7 requires the logger argument.

## Plugin Configuration (`config.xml`)

```xml
<!-- src/Resources/config/config.xml -->
<config xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xsi:noNamespaceSchemaLocation="https://raw.githubusercontent.com/shopware/shopware/trunk/src/Core/System/SystemConfig/Schema/config.xsd">
    <card>
        <title>Basic Configuration</title>
        <title lang="de-DE">Grundeinstellungen</title>

        <input-field type="bool" cache-relevant="true">
            <name>showBadge</name>
            <label>Show badge in storefront</label>
            <defaultValue>true</defaultValue>
        </input-field>

        <input-field type="password">
            <name>apiKey</name>
            <label>API key</label>
        </input-field>

        <component name="sw-media-field">
            <name>badgeImage</name>
            <label>Badge image</label>
        </component>
    </card>
</config>
```

| Element | Values |
|---|---|
| `<input-field type>` | `text`, `textarea`, `text-editor`, `url`, `password`, `int`, `float`, `bool`, `checkbox`, `datetime`, `date`, `time`, `colorpicker`, `single-select`, `multi-select` |
| `<component name>` | only `sw-entity-single-select`, `sw-entity-multi-id-select`, `sw-media-field`, `sw-text-editor`, `sw-snippet-field` |
| `<tab>` (6.7.16+) | groups cards: `<name>` + `<title>` |
| `cache-relevant="true"` (6.7.12+) | for values that change cached storefront output — **from 6.8 config writes no longer invalidate caches without it**; leave it off for credentials and internal values |

Read: `SystemConfigService::get|getString|getBool|getInt('SwagExample.config.showBadge', $salesChannelId)`; Twig:
`config('SwagExample.config.showBadge')`.

## Domain Exceptions

One exception class per domain, created via static factories (`Shopware\Core\Framework\HttpException`):

```php
class SwagExampleException extends HttpException
{
    public const EXAMPLE_NOT_FOUND = 'SWAG_EXAMPLE__EXAMPLE_NOT_FOUND';

    public static function exampleNotFound(string $id): self
    {
        return new self(
            Response::HTTP_NOT_FOUND,
            self::EXAMPLE_NOT_FOUND,
            'Example with id "{{ id }}" not found',
            ['id' => $id]
        );
    }
}
```

Error-code constant, specific HTTP status, parameterised message; give catchable cases their own subclass.

## Logging, Rate Limiting, System Checks

- **Own log channel:** load `Resources/config/packages/*.yaml` in the plugin's `build()`, declare
  `monolog: channels: ['swag_example']`, inject `monolog.logger.swag_example`.
- **Rate limiter for own routes:** `Resources/config/rate_limiter.yaml` merged by a compiler pass; enforce with
  `RateLimiter::ensureAccepted($route, $key)` (policies incl. `time_backoff`).
- **Custom health check:** extend `Shopware\Core\Framework\SystemCheck\BaseCheck`, tag `shopware.system_check`.
- **Services with request state** implement `Symfony\Contracts\Service\ResetInterface` and the `kernel.reset` tag so
  long-running workers start clean.
