# Upgrading Symfony (6.3 → 8.2)

Load this file when updating a project to a newer Symfony patch, minor or major version, when fixing deprecation
notices, or when planning an upgrade path. New features per version: [whats-new.md](whats-new.md).

## Release Model

- **Patch** releases roughly monthly: bug and security fixes only. Upgrade as soon as possible.
- **Minor** releases every six months, in **May and November**: new features and new deprecations, no BC breaks
  (rare exceptions are marked `[BC BREAK]` in `UPGRADE-X.Y.md`).
- **Major** every two years in **November of odd years** (2023: 7.0, 2025: 8.0): removes everything deprecated.
- A branch has at most five minors (X.0–X.4). **X.4 is LTS**: bug fixes for 3 years, security fixes for 4 years.
  Standard minors get 8 months.
- **X.4 and (X+1).0 are released together with the same features.** X.4 keeps all deprecated code, (X+1).0 removes it.
  A project that runs X.4 without deprecation notices moves to (X+1).0 with little effort.
- The minimum PHP version is set per major; a minor may raise it in rare cases.

| Version | Min PHP | Released | Bug fixes until | Security until | LTS |
|---------|---------|----------|-----------------|----------------|-----|
| 6.3 | 8.1 | 05/2023 | 01/2024 | 01/2024 | |
| 6.4 | 8.1 | 11/2023 | 11/2026 | 11/2027 | yes |
| 7.0 | 8.2 | 11/2023 | 07/2024 | 07/2024 | |
| 7.1 | 8.2 | 05/2024 | 01/2025 | 01/2025 | |
| 7.2 | 8.2 | 11/2024 | 07/2025 | 07/2025 | |
| 7.3 | 8.2 | 05/2025 | 01/2026 | 01/2026 | |
| 7.4 | 8.2 | 11/2025 | 11/2028 | 11/2029 | yes |
| 8.0 | 8.4 | 11/2025 | 07/2026 | 07/2026 | |
| 8.1 | 8.4 | 05/2026 | 01/2027 | 01/2027 | |
| 8.2 | 8.4 | 11/2026 | 07/2027 | 07/2027 | |

Check the live state at https://symfony.com/releases before choosing a target. A project on a standard minor whose
support has ended (e.g. 7.2, 7.3, 8.0) gets no security fixes: move it to the current minor or to the LTS.

## Before You Start

1. **Clean git state.** Commit or stash everything, including untracked files. `composer recipes:update` creates a
   patch on top of the working tree.
2. **PHP version** on the dev machine *and* the server meets the target. Raise PHP first, while still on the old
   Symfony version (6.4 runs on PHP 8.2+, 7.4 on PHP 8.4+). If local and server PHP differ, set `config.platform.php`
   in `composer.json` to the server version and run `composer check-platform-reqs` on deploy.
3. **Third-party packages.** Find what blocks the target:
   ```bash
   composer prohibits symfony/framework-bundle 8.0    # alias: composer why-not
   composer prohibits php 8.4
   ```
   Deprecations raised inside a bundle are fixed by upgrading that bundle, not by patching vendor code.
4. **Be on the last minor (X.4) without deprecations** before any major jump.
5. **Read the `UPGRADE-X.Y.md`** of every version crossed (`https://github.com/symfony/symfony/blob/X.Y/UPGRADE-X.Y.md`).

## Patch Upgrade (8.2.0 → 8.2.1)

The constraints (`8.2.*`) already allow patches:

```bash
composer update "symfony/*"
```

## Minor Upgrade (8.1 → 8.2)

1. Change every `symfony/*` constraint **and** `extra.symfony.require`:
   ```diff
    "require": {
   -    "symfony/console": "8.1.*",
   +    "symfony/console": "8.2.*",
    },
    "extra": {
        "symfony": {
   -        "require": "8.1.*"
   +        "require": "8.2.*"
        }
    }
   ```
   Packages with their own versioning (`symfony/monolog-bundle`, `symfony/ux-*`, `symfony/maker-bundle`) keep their
   constraints.
2. `composer update "symfony/*"`; on dependency conflicts add `--with-all-dependencies`.
3. Read `UPGRADE-8.2.md`, especially `[BC BREAK]` entries, and fix the code.
4. `composer recipes:update` (see below).
5. Run tests, check the deprecation log, commit.

## Major Upgrade (7.4 → 8.x)

1. Be on **7.4** (the last minor) and run the app and tests until **no deprecation notice** is left.
2. Bump the constraints. Recommended: set the individual `symfony/*` constraints to `"*"` and let
   `extra.symfony.require` decide:
   ```diff
    "require": {
   -    "symfony/console": "7.4.*",
   +    "symfony/console": "*",
    },
    "extra": {
        "symfony": {
   -        "require": "7.4.*"
   +        "require": "8.2.*"
        }
    }
   ```
   A newer minor of the target major may be targeted directly (7.4 → 8.2 without stopping at 8.0).
3. `composer update "symfony/*"` (add `--with-all-dependencies` on conflicts).
4. **Delete the cache**: `rm -rf var/cache/*`. `cache:clear` itself may fail while the app does not boot yet.
5. `composer recipes:update`.
6. Work through `UPGRADE-8.0.md` (and `UPGRADE-8.1.md`, `UPGRADE-8.2.md`) for what remains.
7. Run all tests, click through the app with the profiler open, then commit.

## `extra.symfony.require`

- Restricts **all** Symfony packages to one constraint in Flex apps; it also speeds up Composer resolution.
- Use a range (`8.2.*` or `^8.2`), **never an exact version** like `8.2.1`: the update then fails when a package has
  no such release or a security advisory blocks it.
- A `require` constraint that does not intersect wins and triggers the warning
  `Version constraint "6.3.*" for "symfony/console" has no intersection with "6.4.*", keeping the package unrestricted`.
- Dependabot and similar bots ignore this setting.

## Recipe Updates

```bash
composer recipes                               # installed recipes, flags available updates
composer recipes --outdated                    # only outdated ones
composer recipes symfony/framework-bundle      # details and post-install notes
composer recipes:update                        # pick one outdated recipe interactively
composer recipes:update symfony/framework-bundle
```

`recipes:update` diffs the installed recipe version against the latest, applies the patch and leaves git conflicts to
resolve. Files the new recipe dropped are deleted unless you changed them. Review every hunk: recipes overwrite
config you may have customised. Commit per recipe.

## Finding and Fixing Deprecations

| Tool | Use |
|------|-----|
| Web debug toolbar / profiler, Logs panel | Deprecations triggered by the requests you click through |
| `bin/console debug:container --deprecations` | Deprecations raised while compiling and warming up the container |
| Test suite | PHPUnit 10+: enable `failOnDeprecation` (`SYMFONY_DEPRECATIONS_HELPER` only works with PHPUnit ≤ 9) |
| PHPUnit 13.1+ with Symfony 8.2 | Register `Symfony\Bridge\PhpUnit\DebugClassLoaderIssueTriggerResolver` under `<source><issueTriggerResolvers>` so load-time deprecations (extending `@final` classes, missing return types) count as direct |
| `vendor/bin/patch-type-declarations` | 6.4 → 7.0: adds the native return types 7.0 requires (`composer dump-autoload -o` first) |
| Rector | Automates many fixes; read the log anyway |

PHPUnit ≤ 9 with `symfony/phpunit-bridge`:

```xml
<!-- phpunit.dist.xml -->
<php>
    <env name="SYMFONY_DEPRECATIONS_HELPER" value="max[direct]=0"/>
</php>
```

`max[total]=0` fails on any deprecation, `max[direct]=0` only on deprecations your own code triggers,
`generateBaseline=true` / `baselineFile=` records the current state so only new ones fail.

### Rector

```bash
composer require --dev rector/rector
```

```php
// rector.php
use Rector\Config\RectorConfig;

return RectorConfig::configure()
    ->withPaths([__DIR__ . '/src', __DIR__ . '/tests'])
    ->withPreparedSets(symfonyCodeQuality: true)
    ->withComposerBased(symfony: true);
```

rector-symfony no longer has per-version set lists. `withComposerBased(symfony: true)` reads the installed version
from `vendor/composer/installed.json` and enables the matching rules (up to 8.2). `vendor/bin/rector composer-based`
shows which rules are active. Some rules need the dumped container:
`->withSymfonyContainerXml(__DIR__ . '/var/cache/dev/App_KernelDevDebugContainer.xml')`.

## Upgrade Path 6.3 → 8.2

| Step | Type | Action |
|------|------|--------|
| 1 | minor | 6.3 → 6.4 (`6.4.*` in `require` and `extra.symfony.require`), `composer update "symfony/*"`, recipes |
| 2 | prepare | PHP ≥ 8.2, upgrade bundles, fix all 6.4 deprecations (profiler, tests, Rector, `patch-type-declarations`) |
| 3 | major | 6.4 → 7.4 directly, `rm -rf var/cache/*`, recipes, `UPGRADE-7.0.md` |
| 4 | prepare | PHP ≥ 8.4, upgrade bundles, fix all 7.4 deprecations: **XML config, fluent config builders**, annotations leftovers |
| 5 | major | 7.4 → 8.2 directly, `rm -rf var/cache/*`, recipes, `UPGRADE-8.0.md`, `UPGRADE-8.1.md`, `UPGRADE-8.2.md` |

Staying on 7.4 LTS (supported until 11/2029) is a valid alternative to step 5 for projects that do not need 8.x features.

## BC Breaks 6.4 → 7.0 (application-facing)

- **Annotations removed** in FrameworkBundle, Routing and Serializer: use PHP attributes; `enable_annotations` →
  `enable_attributes`. SensioFrameworkExtraBundle is gone (`#[IsGranted]`, `#[Cache]`, `#[Template]` are core).
- **Native return and property types everywhere**: overriding methods must declare them.
- **Console:** `$defaultName` / `$defaultDescription` removed → `#[AsCommand]`.
- **DI:** `ContainerAwareInterface`/`ContainerAwareTrait` removed; `@required` → `#[Required]`;
  `#[MapDecorated]` → `#[AutowireDecorated]`.
- **FrameworkBundle:** `AbstractController::renderForm()` removed (use `render()`); `translation:update` →
  `translation:extract`. New defaults: `http_method_override: false`, `handle_all_throwables: true`,
  `session.cookie_secure: auto`, `session.cookie_samesite: lax`, `uid.default_uuid_version: 7`,
  `validation.email_validation_mode: html5`.
- **HttpKernel:** `MASTER_REQUEST` → `MAIN_REQUEST`; `ArgumentValueResolverInterface` → `ValueResolverInterface`.
- **Security:** `enable_authenticator_manager` removed (always on); SecurityBundle without any firewall is an error.
- **Form:** date/time `widget` defaults to `single_text`.
- **Serializer:** normalizers implement `getSupportedTypes()`; `CacheableSupportsMethodInterface` and `ContextAware*`
  interfaces removed.
- **Templating component removed** (use Twig).

## BC Breaks 7.4 → 8.0 (application-facing)

- **PHP 8.4 required.** Doctrine can use PHP 8.4 native lazy objects instead of generated proxies.
- **XML configuration removed** for services and routes (deprecated in 7.4). Use YAML or PHP. Framework routing files
  like `errors.xml`, `webhook.xml`, `profiler.xml`, `wdt.xml` → their PHP equivalents (a recipe update fixes the
  imports).
- **Fluent PHP config builders removed** for bundle configuration (`$framework->router()->...`). Use YAML or the
  array-based PHP format introduced in 7.4 (`App::config([...])`, array shapes in the generated
  `config/reference.php`). Service definitions with `ContainerConfigurator` (`config/services.php`) are unaffected.
- **PHP config files:** no `$this`/internal loader scope; use `$loader`.
- **DI:** `#[TaggedIterator]`/`#[TaggedLocator]` → `#[AutowireIterator]`/`#[AutowireLocator]`; YAML `!tagged` →
  `!tagged_iterator`.
- **Console:** `Application::add()` → `addCommand()`; `getDefaultName()`/`getDefaultDescription()` removed; `AsCommand`
  is `final`.
- **Security:** `UserInterface::eraseCredentials()` removed; `hide_user_not_found` → `expose_security_errors`;
  callable firewall listeners removed; autowire `RateLimiterFactoryInterface` instead of `RateLimiterFactory`.
- **Many classes are `final`** (e.g. `Router`, `Translator`, cache warmers): decorate instead of extending.
- **Routing:** `Annotation` namespace aliases removed (use `Symfony\Component\Routing\Attribute\Route`).
- **Form:** `UrlType` `default_protocol` defaults to `null` instead of `'http'`.

## Minor-Release Notes 8.1 / 8.2

- **8.1:** Console argument/option `$default` is typed `mixed`; passing both `InputArgument::REQUIRED|OPTIONAL` or
  several `InputOption::VALUE_*` modes is deprecated.
- **8.2:** `#[AutowireCallable]`/`#[AutowireMethodOf]` instantiate the target lazily (`lazy: false` restores the old
  behaviour); `$priority` of `AsDecorator`, `AsTagDecorator`, `AsEventListener`, `AsMessageHandler` is `?int` defaulting
  to `null`; `ServicesResetterInterface::reset()` takes `bool $shutdown`; AssetMapper `missing_import_mode` is `strict`
  in debug; BrowserKit `CookieJar` follows browser domain rules.
- **8.2:** calling `addListener()`/`addSubscriber()` on the shared `event_dispatcher` at runtime is deprecated, also in
  functional tests (compiled event dispatcher).
- **8.2:** one bundle per component: configuration may drop the `framework:` root (`asset`, `translation` and
  `workflow` keys are renamed); enabling forms no longer enables validation implicitly;
  `debug:config framework mailer` → `debug:config mailer`.
- **8.2:** new recipes no longer add the `when@test` password hasher / `not_compromised_password` config; it can be
  removed.

## Testing a Beta or RC

```diff
-"minimum-stability": "stable",
+"minimum-stability": "beta",
 "prefer-stable": true,
 "extra": { "symfony": { "require": "8.3.*" } }
```

Then `composer update "symfony/*"`. Use `dev` instead of `beta` for unreleased branches. Never deploy this.

## Typical Pitfalls

- A forgotten `require` constraint overrides `extra.symfony.require` (Flex "no intersection" warning).
- Exact version in `extra.symfony.require` breaks the next update.
- Skipping X.4 before a major: some deprecations only appear on the last minor.
- `SYMFONY_DEPRECATIONS_HELPER` is silently ignored on PHPUnit 10+.
- Uncommitted work gets mixed into the `recipes:update` patch.
- Loose constraints (`dev-master`, `*` on non-Symfony packages) plus `composer update` pull in unrelated BC breaks.
- Composer blocks versions with active security advisories by default (`config.policy.advisories.block`); an update
  can stop because of that. Run `composer audit` after every upgrade.
- 7.4 → 8.0 fails at container compile time if XML service/route files or config builders are left over.
- `cache:clear` fails after a major bump: delete `var/cache/*` by hand.
- Deploy scripts that run `composer install --no-dev` need the new PHP on the server **before** the deploy.

## SymfonyCasts Courses

Course outlines are public; chapter scripts and videos need a login or subscription.

- **Upgrading to Symfony 8** — https://symfonycasts.com/screencast/symfony8-upgrade (PHP 8.4 and recipes → 7.4 →
  Doctrine native lazy objects → deprecations → 8.0 → `composer audit`).
- **Upgrading & What's in Symfony 7** — https://symfonycasts.com/screencast/symfony7-upgrade (6.4 → recipes →
  remove SensioFrameworkExtraBundle → deprecations → 7.0 → AssetMapper, `#[MapQueryParameter]`, Scheduler).
- **Upgrading & What's New in Symfony 6** — https://symfonycasts.com/screencast/symfony6-upgrade (5.4 → Rector →
  recipes → authenticators → deprecations → 6.0).

All three follow the same order as the official docs: last minor, recipes, deprecations, then the major.

## Sources

- https://symfony.com/doc/current/setup/upgrade_minor.html
- https://symfony.com/doc/current/setup/upgrade_major.html
- https://symfony.com/doc/current/contributing/code/releases.html
- https://symfony.com/releases
- https://github.com/symfony/symfony/blob/7.0/UPGRADE-7.0.md
- https://github.com/symfony/symfony/blob/8.0/UPGRADE-8.0.md
- https://github.com/symfony/symfony/blob/8.2/UPGRADE-8.2.md
- https://symfony.com/doc/current/components/phpunit_bridge.html
- https://getrector.com/documentation/composer-based-sets
