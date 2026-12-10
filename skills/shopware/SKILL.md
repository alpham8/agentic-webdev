---
name: shopware
description: Use when working on Shopware 5 or Shopware 6 — entry point that explains the architecture, the plugin concept, and which focused Shopware skill covers a given task. Triggers on any Shopware plugin, theme, app or store question, on Shopware project setup, and on choosing between Shopware 5 and Shopware 6 approaches.
---

# Shopware Plugin Development

Entry point for Shopware work. This skill carries what applies to every Shopware
task; the detail lives in the focused skills listed below.

## Coding conventions come from `rules/`, not from this skill

The Shopware Core writes `<?php declare(strict_types=1);` on a single line. This
project does not: per PER-CS/PSR-12 and `rules/01-coding-standard.md`, `<?php` stands
alone, then a blank line, then `declare(strict_types=1);` on its own line. Where
a Shopware example conflicts with `rules/`, the rules win — they are binding,
skills are recommendations.

## Which skill for which task

| Task | Skill |
|------|-------|
| Entities (incl. attribute entities), criteria, associations, custom fields, migrations | `shopware-dal` |
| Services (`services.php`), extension events, decoration, Store API routes, events, message queue, scheduled tasks, `config.xml`, lifecycle | `shopware-services` |
| Controllers, pages, Twig blocks, storefront JavaScript, HTTP cache, cookies, storefront components | `shopware-storefront` |
| Themes: `theme.json`, theme config, SCSS variables, inheritance, assets | `shopware-themes` |
| Apps: manifest, app scripts, webhooks, gateways, plugin vs. app decision | `shopware-apps` |
| Cart collectors/processors, payment handlers, state machine, documents | `shopware-checkout` |
| Flow Builder actions/triggers, Rule Builder conditions | `shopware-flow-rules` |
| SEO URLs, sitemap, robots.txt, mail templates, media, stock | `shopware-content-seo` |
| Administration Vue components, modules, overrides, 6.7 Vite build, Meteor components | `shopware-administration` |
| Custom CMS elements and blocks (Erlebniswelten) | `shopware-cms-elements` |
| Where plugin code lives, Composer path repos, Store as repository, `shopware/conflicts` repository | `shopware-deployment` |
| `shopware-cli`: project create/dev/ci/upgrade/dump/validate, extension build/package/validate | `shopware-cli` |
| PHPUnit, Jest, acceptance tests (Playwright), fixtures, 6.8 test runs | `shopware-testing` |
| Version compatibility, support/EOL dates, breaking changes, 6.8 preview, Vue 2 to Vue 3 admin migration | `shopware-versions` |
| Performing an update: checklist, composer, plugin updates, storefront regressions, deployment | `shopware-upgrade` |
| Server stack, php.ini, security hardening, incident response, Deployment Helper, cluster/Redis/cache/queue config, PaaS | `shopware-hosting` |
| B2B Components, Commercial plugin, B2B Suite migration | `shopware-b2b` |
| Migrating Shopware 5 → 6 (Migration Assistant) | `shopware-migration-assistant` |
| Something does not take effect: Twig overrides, already-written JS plugins that don't run, cache, install and upgrade failures, gotchas | `shopware-troubleshooting` |
| Headless frontends | `shopware-composable-frontends` |
| Anything Shopware 5, incl. end of life, safefive, 5.7 updates | `shopware5` |
| DDEV commands for Shopware | `shopware-ddev` |
| `dustin/shopware-utils` library | `shopware-utils` |
| Security Plugin (SwagPlatformSecurity): install, update on security releases, advisories | `shopware-security-plugin` |

## Related Skills

| Need | Skill |
|------|-------|
| **PHP** (types, security, PSR standards) | `php` |
| **Symfony framework** (DI, events, routing, forms, serializer, etc.) | `symfony` |
| **Vue.js** (Shopware 6 Administration is built on Vue) | `vue` |
| **TypeScript** (type system, generics, utility types) | `typescript` |
| DDEV config, PHP/Node/DB version changes, port setup | `ddev` |
| Storefront/Admin E2E tests, browser automation | `playwright` |

> **Shopware 6 is built on Symfony.** All Symfony patterns (service container, event dispatcher, routing, console, forms, serializer, messenger, etc.) apply directly. See the `symfony` skill for the full Symfony reference.

---

## Overview

Shopware 5 (Enlight/Symfony 3, Smarty, ExtJS backend) and Shopware 6 (Symfony 4+, Twig, Vue.js admin) share the plugin concept but differ fundamentally in architecture. Both use a service-container-based DI and event-driven extension model.

---

## Shopware 6

### Architecture

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Core | Symfony | Business logic, DAL, APIs, rules |
| Storefront | Twig + SCSS + JS | Customer-facing shop |
| Administration | Vue.js (Meteor) | Merchant backend |

**Key objects:** `Context` (admin/background), `SalesChannelContext` (storefront, carries customer/currency/language state).

### Plugin vs. App

| Capability | Plugin | App |
|---|---|---|
| Runs in Shopware SaaS/Cloud | No | Yes |
| Database schema changes, migrations | Yes | No (custom entities `ce_*` only) |
| Symfony services, decoration, subscribers, routes, CLI commands, scheduled tasks | Yes | No |
| Logic inside Shopware | PHP | Sandboxed app scripts (cart, data loading, custom endpoints) |
| Storefront Twig/SCSS/JS, themes | Yes | Yes |
| Administration | Component overrides, Vue code | Modules (iframe), action buttons, Meteor Admin SDK — no component overrides |
| Payments, shipping, tax, flows, rules, webhooks | Yes | Yes (via HTTP / app scripts) |

Plugins are Symfony bundles with full system access, self-hosted only. Apps are manifest-based; a backend is optional
(webhooks, gateways). Details and decision guide: `shopware-apps`.

### Plugin Structure

```
custom/plugins/SwagExample/
├── src/
│   ├── SwagExample.php          # Plugin class
│   ├── Core/Content/Example/    # Custom entity domain
│   ├── Storefront/Controller/
│   ├── Subscriber/
│   └── Resources/
│       ├── config/
│       │   ├── services.php     # DI (XML deprecated in 6.7, removed in 6.8)
│       │   ├── routes.php       # route imports
│       │   ├── config.xml       # Plugin config form
│       │   └── plugin.png       # 128×128 plugin icon
│       ├── views/storefront/    # Twig overrides
│       ├── app/
│       │   ├── storefront/src/  # JS plugins + SCSS
│       │   └── administration/  # Vue.js
│       └── snippet/
└── composer.json
```

