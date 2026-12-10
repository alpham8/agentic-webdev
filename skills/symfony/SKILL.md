---
name: symfony
description: Use when developing with the Symfony framework or any of its components - service container, forms, serializer, messenger, mailer, security, validator, routing, console commands, Twig, Doctrine integration - or when updating/upgrading Symfony (patch, minor, major 6.x → 7.x → 8.x, deprecations, recipes:update, UPGRADE files) and checking which features a version (6.3 – 8.2) offers. Triggers on Symfony bundles, DI configuration, kernel events, PHP attributes for routing/messenger/security, composer.json symfony/* constraints, extra.symfony.require.
---

# Symfony Framework

## Related Skills

| Need | Skill |
|------|-------|
| PHP language reference (types, security, PSR standards) | `php` |
| New Symfony project setup (scaffolding, config, Vite, DDEV, deploy) | `symfony-project-setup` |
| Svelte 5 + TypeScript components (in Symfony/Twig apps) | `svelte` |
| Shopware 5/6 plugin development (built on Symfony) | `shopware` |
| DDEV CLI commands for Symfony projects | `ddev` |
| Shopware DDEV commands (build, cache, plugins) | `shopware-ddev` |

**Symfony is the foundation of Shopware 6.** All Symfony patterns (DI, events, routing, console, etc.) apply directly inside Shopware plugins.

---

## Overview

Symfony is a set of reusable PHP components and a full-stack web framework. Key design principles: **explicit over magic**, **configuration over convention**, **decoupled components**.

### Versions

| Version | Min PHP | Status (Dec 2026) |
|---------|---------|-------------------|
| 6.4 LTS | 8.1 | Security fixes only, until 11/2027 |
| 7.4 LTS | 8.2 | Bug fixes until 11/2028, security until 11/2029 |
| 8.1 | 8.4 | Maintained until 01/2027 |
| 8.2 | 8.4 | Current stable, maintained until 07/2027 |

6.3, 7.0–7.3 and 8.0 are end of life. Check https://symfony.com/releases for the live state.

- **Which features exist in which version** (6.3 – 8.2, with examples): [references/whats-new.md](references/whats-new.md)
- **Updating or upgrading a project** (patch, minor, major, deprecations, recipes, Rector, BC breaks of 7.0 and 8.0):
  [references/upgrading.md](references/upgrading.md)

Before suggesting an API, check the project's version (`composer show symfony/framework-bundle` or
`extra.symfony.require` in `composer.json`). Examples below note the minimum version where it matters.

---

## Service Container & Dependency Injection

The heart of every Symfony application. All services are autowired by default.

### Configuration (`services.yaml` / `services.php`)

```yaml
# config/services.yaml
services:
    _defaults:
        autowire: true
        autoconfigure: true

    App\:
        resource: '../src/'
        exclude:
            - '../src/DependencyInjection/'
            - '../src/Entity/'
            - '../src/Kernel.php'
```

```php
// config/services.php
use Symfony\Component\DependencyInjection\Loader\Configurator\ContainerConfigurator;

return function (ContainerConfigurator $container): void {
    $services = $container->services()
        ->defaults()
            ->autowire()
            ->autoconfigure();

    $services->load('App\\', '../src/')
        ->exclude('../src/{DependencyInjection,Entity,Kernel.php}');
};
```

**Configuration formats by version:**

- **XML** service and route files are deprecated in 7.4 and **removed in 8.0**. Never add new XML config.
- **Fluent config builders** for bundle configuration (`return static function (FrameworkConfig $framework) {...}`)
  are deprecated in 7.4 and removed in 8.0.
- **Array-based PHP config** (7.4+): `return App::config(['framework' => [...]]);` in `config/packages/*.php` and
  `Routes::config([...])` in `config/routes.php`, checked against array shapes in the generated `config/reference.php`
  (commit it). Flex recipes still write YAML, so YAML remains the default for bundle configuration.
- **Service definitions** with `ContainerConfigurator` (`config/services.php`, above) are not affected and stay valid in 8.x.
- **8.2:** every component has its own bundle, so bundle config may drop the `framework:` root.

---

## Where to Find What

Load the reference file for the task at hand; each one holds the full examples.

| Task | Reference |
|------|-----------|
| Named autowiring, `#[Target]`, tags, `#[AutowireIterator]`, decoration, compiler passes, event subscribers/listeners, kernel events | [references/di-and-events.md](references/di-and-events.md) |
| Routes, `#[MapEntity]`, `#[MapRequestPayload]` / `#[MapQueryString]` / `#[MapQueryParameter]`, authenticators, voters, `#[IsGranted]`, HttpClient, cache pools | [references/http.md](references/http.md) |
| Form types, data transformers, form events, Serializer (groups, normalizers, context builders), Validator constraints, Doctrine entities/repositories/migrations | [references/forms-and-data.md](references/forms-and-data.md) |
| Messenger, Mailer, Notifier, Scheduler (`#[AsCronTask]`), Workflow, Lock | [references/async-and-messaging.md](references/async-and-messaging.md) |
| Console commands (invokable 7.3+ and classic), Twig extensions (attributes 7.3+ and classic), templates, AssetMapper | [references/console-twig-assets.md](references/console-twig-assets.md) |
| MCP servers with `symfony/mcp-bundle`, Shopware's MCP server, when MCP is worth it | [references/mcp.md](references/mcp.md) |
| Production patterns: attribute-driven Doctrine listeners, custom encoders, cache warmers, multi-layer caching, login authenticator, security headers, Process, background rendering, Vite | [references/real-world-patterns.md](references/real-world-patterns.md) |
| Features per version 6.3 – 8.2 | [references/whats-new.md](references/whats-new.md) |
| Patch/minor/major upgrades, deprecations, recipes, BC breaks | [references/upgrading.md](references/upgrading.md) |

---

## MCP: When It Pays Off

| Situation | Use |
|-----------|-----|
| Shopware 6.7 project | Shopware's built-in MCP server (`/api/_mcp`, `/store-api/_mcp`) plus plugin or app tools. Never add a second bundle server or the bundle's `/mcp` route |
| Plain Symfony app with real AI-agent consumers | `symfony/mcp-bundle` (Symfony 7.3+), pinned tightly, HTTP route behind a firewall, narrow `registry` |
| Local agent tooling | Bundle with STDIO transport (`bin/console mcp:server`) |
| Frontends, ERP, PIM, apps | REST / Store API, not MCP |

Everything in this stack is pre-1.0 (`mcp/sdk` experimental, Symfony AI BC promise from 1.0.0 final, Shopware MCP
experimental until 6.8). The Flex recipe creates an **unauthenticated** `/mcp` route with `registry: '*'`. Details,
config, security and Shopware specifics: [references/mcp.md](references/mcp.md).

---

## Useful Console Commands

```bash
# Debug
bin/console debug:container                # list all services
bin/console debug:container --tag=kernel.event_subscriber
bin/console debug:router                   # list all routes
bin/console debug:event-dispatcher         # list all listeners
bin/console debug:config framework         # show framework config
bin/console debug:autowiring               # list autowirable types
bin/console debug:messenger                # show message routing

# Cache
bin/console cache:clear
bin/console cache:pool:clear cache.app

# Database
bin/console doctrine:schema:validate
bin/console doctrine:query:sql "SELECT COUNT(*) FROM product"
bin/console make:migration

# Messenger
bin/console messenger:consume async -vv
bin/console messenger:failed:show
bin/console messenger:failed:retry
bin/console messenger:stop-workers

# Profiler
bin/console server:dump     # dump server for dump() output
```

---

## Common Gotchas

1. **Autowiring ambiguity** — When multiple classes implement the same interface, define named aliases or use `#[Target]`.
2. **Circular references** — Use `#[Lazy]` attribute (Symfony 6.3+) or inject `ContainerInterface` as last resort.
3. **Serializer circular refs** — Set `circular_reference_handler` in context, or use serialization groups to avoid cycles.
4. **Form CSRF in API** — Disable CSRF for JSON API endpoints: `'csrf_protection' => false` in form options.
5. **Messenger retry loop** — Always configure `failure_transport` and `max_retries`. Unhandled messages retry infinitely by default.
6. **Doctrine lazy loading** — Use `JOIN` fetches or `addSelect()` in QueryBuilder to avoid N+1 queries. Never access lazy-loaded associations outside the request scope.
7. **Event priority** — Higher priority = earlier execution. Default is 0. Kernel subscribers often use high values (e.g. 255).
8. **Cache stampede** — Use `cache.adapter.redis` with `lock_factory` or the built-in locking in CacheContracts.
9. **Validator groups** — If you specify groups, `Default` group is NOT included automatically. Add it explicitly if needed.
10. **Service decoration order** — Decorators wrap in registration order. The last registered decorator is the outermost.
11. **Predis over phpredis** — Use `predis/predis` (pure PHP) instead of the phpredis C extension when stability matters. The C extension can cause segfaults in long-running workers.
12. **Twig `{% set %}` in child templates** — Variables set with `{% set %}` outside blocks in child templates cannot access parent template variables. Use `app.request.locale` or pass data via controller instead.
13. **Double encryption** — When using Doctrine lifecycle listeners for encryption, guard against double-encrypting on `preUpdate` if the entity was already encrypted. Check if the value looks encrypted before re-encrypting.
14. **Cache warmup without RequestStack** — Twig templates accessing `app.request.locale` fail during CLI cache warmup. Push a synthetic `Request` onto the `RequestStack` (see [references/real-world-patterns.md](references/real-world-patterns.md)).
15. **Messenger worker shutdown** — Suppress curl/HTTP warnings on `WorkerRunningEvent` with `$event->getWorker()->stop()` for graceful shutdown. Long-running workers need `--time-limit` or `--memory-limit`.
16. **`Request::get()`** — Deprecated in 7.4, removed in 8.0. It searched attributes, query and body in an order nobody remembers. Use the explicit bag or `#[MapQueryParameter]` / `#[MapRequestPayload]`.
17. **XML config and config builders in 7.4 projects** — Deprecated; they break the 8.0 upgrade at container compile time. Migrate to YAML or array-based PHP config before bumping (see [references/upgrading.md](references/upgrading.md)).
18. **Runtime `addListener()` (8.2)** — Adding listeners or subscribers to the shared `event_dispatcher` at runtime is deprecated, also in functional tests. Register them via `#[AsEventListener]` or service tags.
19. **Using a feature newer than the project** — Invokable commands (7.3), Twig attribute extensions (7.3), `#[MapInput]` (7.4), array PHP config (7.4) do not exist in 6.4/7.2 projects. Check the version first.

---

## Documentation References

| Resource | URL |
|----------|-----|
| Official Docs | https://symfony.com/doc/current/index.html |
| Components | https://symfony.com/doc/current/components/index.html |
| Best Practices | https://symfony.com/doc/current/best_practices.html |
| Cookbook | https://symfony.com/doc/current/the-fast-track/en/index.html |
| SymfonyCasts | https://symfonycasts.com/ |
| API Reference | https://api.symfony.com/ |
| Releases and support dates | https://symfony.com/releases |
| Upgrading (minor / major) | https://symfony.com/doc/current/setup/upgrade_minor.html, https://symfony.com/doc/current/setup/upgrade_major.html |
| "New in Symfony" blog series | https://symfony.com/blog/category/living-on-the-edge |