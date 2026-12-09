---
name: shopware-testing
description: Use when writing, running or setting up tests for Shopware 6 plugins and projects — PHPUnit unit and integration tests (TestBootstrapper, IntegrationTestBehaviour, KernelTestBehaviour, phpunit.xml), test doubles like StaticEntityRepository or StaticSystemConfigService, feature flags in tests (DisabledFeatures, FeatureFlagExtension), Jest for administration or storefront JavaScript, fixtures with the fixture bundle, E2E tests with the Shopware Acceptance Test Suite on Playwright, or CI runs preparing for Shopware 6.8. Triggers on tests/TestBootstrap.php, phpunit.xml in a plugin, @shopware-ag/acceptance-test-suite, fixture:load, V6_8_0_0.
---

# Shopware 6 — Testing Plugins and Projects

Sources: <https://developer.shopware.com/docs/guides/development/testing/> and the core unit-test guideline
<https://developer.shopware.com/docs/resources/guidelines/code/core/unit-tests.html>.

> Related: `content-testing` (what to assert), `playwright` (browser setup — **DDEV add-on only**), `shopware-cli`
> (validate, CI builds), `shopware-upgrade` (6.8 preparation).

All commands run inside DDEV (`ddev exec …`). The test database comes from `DATABASE_URL` of the test environment.

## Test Pyramid for Plugins

| Level | Tool | Use for |
|---|---|---|
| Static analysis | `shopware-cli extension validate` (PHPStan, ESLint, Stylelint, Twig) | every commit, fastest feedback |
| Unit | PHPUnit with stubs | services, rules, calculators, subscribers — no kernel, no DB |
| Integration | PHPUnit + `IntegrationTestBehaviour` | DAL definitions, migrations, SQL, container wiring |
| JS unit | Jest | admin components, storefront JS plugins |
| E2E | Acceptance Test Suite (Playwright) | checkout, account, admin flows |

## PHPUnit in a Plugin

`bin/console plugin:create` generates `phpunit.xml` and `tests/TestBootstrap.php`. Adapt them:

```xml
<!-- <plugin>/phpunit.xml (excerpt) -->
<phpunit bootstrap="tests/TestBootstrap.php" executionOrder="random">
    <php>
        <ini name="error_reporting" value="-1"/>
        <server name="KERNEL_CLASS" value="Shopware\Core\Kernel"/>
        <env name="APP_ENV" value="test"/>
        <env name="APP_DEBUG" value="1"/>
        <env name="SYMFONY_DEPRECATIONS_HELPER" value="weak"/>
    </php>
    <testsuites>
        <testsuite name="unit"><directory>tests/Unit</directory></testsuite>
        <testsuite name="integration"><directory>tests/Integration</directory></testsuite>
    </testsuites>
</phpunit>
```

```php
<?php

declare(strict_types=1);

use Shopware\Core\TestBootstrapper;

$loader = (new TestBootstrapper())
    ->addCallingPlugin()
    ->addActivePlugins('SwagExample')
    ->setForceInstallPlugins(true)      // install/activate even if the test DB already exists
    ->bootstrap()
    ->getClassLoader();

$loader->addPsr4('Swag\\Example\\Tests\\', __DIR__);
```

```bash
ddev exec vendor/bin/phpunit --configuration=custom/plugins/SwagExample
ddev exec vendor/bin/phpunit --configuration=custom/plugins/SwagExample --testsuite unit
ddev exec vendor/bin/phpunit --configuration=custom/plugins/SwagExample --filter MyServiceTest
```

- Project (Flex template): `composer require --dev shopware/dev-tools` (`dev-tools` pack) for PHPUnit and friends.
- Integration tests: `use IntegrationTestBehaviour;` (kernel, container, DB transaction per test).
  Migration tests: `use KernelTestBehaviour;` and run the migration against the connection.
- Static plugins under `custom/static-plugins/` work the same — point `--configuration` there.

## Unit Test Rules (Shopware Guideline)

- **One `#[CoversClass(Foo::class)]` per test class**; test the public behaviour, including failure cases.
- **`createStub()` unless the test sets `->expects()`** — a `createMock()` without expectations is a stub.
- Prefer, in this order: the real object → a hand-written fake → PHPUnit mocks.
- **No reflection** to call private/protected methods; **no traits** in test classes; **no process isolation**; code
  under test must never call `exit()` / `die()`.
- **Data providers** with named cases instead of near-duplicate tests; `expectExceptionObject()` for exact exceptions.
- Do not behaviour-mock the DBAL `Connection` — test SQL adapters as integration tests.
- Clean up everything a test registers (listeners, files, config).

**Fakes shipped with `shopware/core`** (6.7: namespace `Shopware\Core\Test\Stub\…`):

| Fake | Replaces |
|---|---|
| `DataAbstractionLayer\StaticEntityRepository` | `EntityRepository` — constructor takes the search results/collections to return |
| `SystemConfigService\StaticSystemConfigService` | `SystemConfigService` — constructor takes a config array |
| `EventDispatcher\CollectingEventDispatcher` | event dispatcher — `getEvents()`, `getEventsOfClass()` to assert dispatched events |

```php
#[CoversClass(ExampleService::class)]
final class ExampleServiceTest extends TestCase
{
    public function testDispatchesEventForActiveProducts(): void
    {
        $products = new ProductCollection([/* entities */]);
        $repository = new StaticEntityRepository([$products]);
        $dispatcher = new CollectingEventDispatcher();
        $config = new StaticSystemConfigService(['SwagExample.config.enabled' => true]);

        (new ExampleService($repository, $dispatcher, $config))->run(Context::createDefaultContext());

        static::assertCount(1, $dispatcher->getEventsOfClass(ExampleEvent::class));
    }
}
```

## Feature Flags in Tests

- Unit suite: `#[DisabledFeatures(['v6.8.0.0'])]` asserts the behaviour **before** a major flag. It only works for
  namespaces known to the feature-flag extension — register yours in `phpunit.xml` via the bootstrap extension
  `Shopware\Core\Test\PHPUnit\Extension\FeatureFlag\FeatureFlagExtension` and call
  `FeatureFlagExtension::addTestNamespace('Swag\\Example\\Tests\\Unit\\')` in the bootstrap (the ADR text says
  `addNamespace()`, the code in 6.7 has `addTestNamespace()`).
- Integration tests: `Feature::skipTestIfActive('v6.8.0.0', $this)` / `Feature::skipTestIfInActive(…)`.
- **6.8 preparation run:** a CI job with `V6_8_0_0=1` (activates the major's declared sub-flags such as
  `CACHE_REWORK`) — **not `FEATURE_ALL=1`**, which also enables unrelated experimental features. Rebuild the
  container cache (separate `APP_BUILD_DIR` per flag set) and restart workers after changing flags.
- Static check for the next major: `shopware-cli extension validate <path> --check-against next-major --only phpstan`.

## Jest

The documented Jest commands (`composer run admin:unit`, `admin:unit:watch`, `admin:create:test`,
`composer run storefront:unit`) belong to the **Shopware platform repository** (`shopware/shopware` checkout), not to a
project created from the template. For plugin JS, set up Jest inside the plugin (`src/Resources/app/administration`,
`src/Resources/app/storefront`) with its own `package.json` and run it via `ddev exec -d <dir> npx jest`. Admin Jest
tests need one admin build first (Meteor component library path) — see `shopware-administration`.

## Fixtures (Test and Demo Data)

```bash
ddev composer require --dev shopware/fixture-bundle
ddev exec bin/console fixture:list
ddev exec bin/console fixture:load --group=test-data
```

A fixture class implements the bundle's `FixtureInterface` and carries `#[Fixture(priority: 0, dependsOn: [...],
groups: ['default'])]`; order = dependencies first, then higher priority. Keep plugin fixtures inside the plugin,
never depend on project data.

## E2E: Shopware Acceptance Test Suite (Playwright)

`@shopware-ag/acceptance-test-suite` (ATS) extends Playwright with Shopware fixtures (`AdminApiContext`,
`DefaultSalesChannel`, page objects, actor pattern, `TestDataService`), working against any instance via the Admin API.

**Browsers come from the DDEV Playwright add-on — never from the host.** The docs' `npx playwright install` /
`npx playwright install-deps` are **not** run (see `playwright` skill and `rules/10-environment.md`):

```bash
ddev add-on get Lullabot/ddev-playwright                      # once, see playwright skill
ddev exec -d /var/www/html/test/playwright npm init playwright@latest -- --quiet --lang=ts --no-browsers
ddev exec -d /var/www/html/test/playwright npm install --save-dev @shopware-ag/acceptance-test-suite
ddev install-playwright                                       # bakes browsers into the image
```

```dotenv
# test/playwright/.env — integration credentials from Settings → System → Integrations
APP_URL="https://<project>.ddev.site"
SHOPWARE_ACCESS_KEY_ID="<integration access key>"
SHOPWARE_SECRET_ACCESS_KEY="<integration secret>"
MAILPIT_BASE_URL="<Mailpit URL reachable from the web container>"
```

```typescript
// test/playwright/BaseTestFile.ts — package.json needs "type": "module"
import { test as base } from '@shopware-ag/acceptance-test-suite';
import type { FixtureTypes } from '@shopware-ag/acceptance-test-suite';

export * from '@shopware-ag/acceptance-test-suite';
export const test = base.extend<FixtureTypes>({});
```

- `playwright.config.ts`: `use: { baseURL: process.env['APP_URL'] }` (inside DDEV `process.env.DDEV_PRIMARY_URL`
  works too; certificates are trusted by the add-on).
- Run: `ddev playwright test`, report `ddev playwright show-report` → `https://<project>.ddev.site:9324`.
- Testing an already deployed storefront: ATS ≥ 12.27.0, project `existing-storefront` with
  `SHOPWARE_STOREFRONT_URL` (see the docs page "existing storefront").
- Never run ATS against production: it creates data via the Admin API.
- Store plugins: the Store review checklist lives under `guides/development/testing/store/`.

## CI Checklist

1. `shopware-cli extension validate` / `project validate` (fail fast).
2. PHPUnit unit suite, then integration suite against a real DB.
3. Jest for plugin JS.
4. Build the artifact once (`shopware-cli extension package` / `project ci`) and promote it.
5. E2E smoke tests with ATS against a staging instance.
6. Scheduled job with `V6_8_0_0=1` and `--check-against next-major` until the project is on 6.8.

## Common Mistakes

| Mistake | Fix |
|---|---|
| `createMock()` without `expects()` | `createStub()` |
| Mocking `EntityRepository::search()` by hand | `StaticEntityRepository` |
| Calling private methods via reflection | test through the public API |
| `FEATURE_ALL=1` for 6.8 prep | `V6_8_0_0=1` |
| `#[DisabledFeatures]` ignored in plugin tests | register the test namespace with `FeatureFlagExtension::addTestNamespace()` |
| `npx playwright install` for ATS | DDEV add-on + `ddev install-playwright` |
| Tests depending on demo/project data | fixtures inside the plugin |
