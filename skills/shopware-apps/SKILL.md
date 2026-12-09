---
name: shopware-apps
description: Use when deciding between a Shopware 6 plugin and an app, or when building, installing or debugging a Shopware app — manifest.xml, custom/apps, app registration handshake, app secret and shop-secret, webhooks, action buttons, admin modules, Meteor Admin SDK, app scripts (Twig hooks, custom endpoints under /api/script, /store-api/script, /storefront/script), app payments, shipping methods, tax providers, checkout/context/in-app-purchase gateways, flow actions and triggers, rule conditions, custom entities, custom fields, apps as themes, Shopware Cloud/SaaS compatibility. Triggers on app:install, app:refresh, app:url:verify, app:secret:rotate, app:shop-id:change, FRAMEWORK__APP_URL_FAILED_VERIFICATION, shopware-app-signature, shopware-shop-signature, app-php-sdk, app-bundle.
---

# Shopware 6 — Apps

> Related skills: `shopware` (map of Shopware skills) · `shopware-themes` (theme.json, also for app themes) ·
> `shopware-storefront` · `shopware-administration` (plugin admin, Meteor components).
>
> Heavy reference: [references/manifest.md](references/manifest.md) (manifest elements, permissions, CLI) and
> [references/scripts-and-gateways.md](references/scripts-and-gateways.md) (app script hooks and services, gateway
> commands, payment URLs).
>
> Docs: <https://developer.shopware.com/docs/guides/plugins/apps/> · reference:
> <https://developer.shopware.com/docs/resources/references/app-reference/>

## Plugin or App?

| Task | Plugin (incl. theme) | App | Note |
|---|---|---|---|
| Change storefront appearance (Twig, SCSS, JS) | ✅ | ✅ | apps are the way for Cloud themes |
| Admin modules | ✅ | ✅ | apps: iframe modules, action buttons, Meteor Admin SDK |
| **Override/extend admin components** | ✅ | ❌ | JS in an app's `Resources/administration` is ignored |
| Webhooks / external integrations | ✅ | ✅ | apps are webhook-first, any backend language |
| Custom entities | ✅ | ✅ | apps: `Resources/entities.xml`, prefix `custom_entity_` or `ce_` |
| **Change the database schema** (migrations) | ✅ | ❌ | |
| Payment, shipping, tax providers | ✅ | ✅ | apps via app server URLs |
| Logic inside Shopware | ✅ (PHP) | ⚠️ | apps: sandboxed **app scripts** (Twig) for cart, data loading, custom endpoints |
| Symfony services, decoration, subscribers, routes, CLI commands, scheduled tasks | ✅ | ❌ | |
| Install in **Shopware Cloud** | ❌ | ✅ | plugins, incl. theme plugins, cannot run in Cloud |
| Install self-hosted | ✅ | ✅ | apps since 6.4.0.0 |
| Shopware Store | ✅ | ✅ | |

**Rule of thumb:** self-hosted customer project with deep logic → plugin. Anything for Cloud merchants, a reusable
integration across many shops, or pure design work → app. Heavy logic in an app belongs on the app server (webhooks,
gateways), not in app scripts. Source: `guides/plugins/index.md` ("Which type to build?").

An **app backend is optional**: themes, templates, app scripts and admin UI apps need no registration. Registration is
required as soon as the app uses admin modules served from a backend, payment methods, tax providers or webhooks.

## Layout and Lifecycle

```text
custom/apps/MyExampleApp/          # folder name == <meta><name>
├── manifest.xml
└── Resources/
    ├── views/                     # Twig (storefront)
    ├── app/storefront/src/        # SCSS/JS (built by the shop)
    ├── theme.json                 # makes the app a theme
    ├── scripts/<hook>/*.twig      # app scripts
    ├── config/config.xml          # app configuration
    ├── config/custom-fields.xml   # custom fields (6.7.13+)
    ├── entities.xml               # custom entities
    ├── flow.xml                   # flow actions/triggers
    └── mcp.xml                    # MCP tools, prompts, resources
```

```bash
bin/console app:refresh                       # read manifests from custom/apps
bin/console app:install --activate MyExampleApp
bin/console app:list
bin/console app:validate                      # manifest validation
bin/console cache:clear                       # plus cache:clear:http / cache:clear:all if needed
```

- `<author>` and `<copyright>` are **required** — empty values make `app:refresh` fail.
- Without `--activate` the app is installed inactive (`app:activate MyExampleApp`).
- `--no-validate` on `app:install` only while debugging.
- Remote shops: `shopware-cli project extension upload . --activate` — add `--increase-version` whenever
  `manifest.xml` changed, otherwise Shopware does not pick the changes up.
- Config: `Resources/config/config.xml` like plugins; mark fields that change cached storefront output with
  `cache-relevant="true"` (from 6.8, config writes no longer invalidate caches otherwise).

## Registration and Security (Apps with a Backend)

1. Shopware first verifies its own `APP_URL` (see Troubleshooting).
2. `GET <registrationUrl>?shop-id=…&shop-url=…&timestamp=…` with header `shopware-app-signature` = HMAC-SHA256 of the
   query string with the **app secret** (Store-provided; `<secret>` in the manifest only for local development and
   private apps — Store uploads with a hard-coded secret are rejected). Re-registrations also carry
   `shopware-shop-signature`.
3. Response: `proof` = HMAC-SHA256 of `shopId . shopUrl . appName` with the app secret, a per-shop **shop-secret**
   (64–255 chars) and a `confirmation_url`.
4. Shopware POSTs Admin API credentials (`apiKey`, `secretKey`) to the confirmation URL.
5. Every later request from the shop (webhooks, action buttons, payment calls) carries `shopware-shop-signature`
   (HMAC of the body with the shop-secret) — **verify it**. Requests to the app time out after 5 seconds.

```php
// App PHP SDK: verify a registration request (also handles re-registration signatures)
$verifier = new \Shopware\App\SDK\Authentication\DualSignatureRequestVerifier();
$verifier->authenticateRegistrationRequest($request, $appConfiguration, $shop);
```

SDKs: `composer require shopware/app-php-sdk` (framework-agnostic), `shopware/app-bundle` (Symfony; Doctrine or
DynamoDB shop storage), `npm install @shopware-ag/app-sdk-server` (JavaScript). Use one instead of hand-rolling the
handshake.

Client-side calls to the app backend: get a JWT via `POST /store-api/app-system/{name}/generate-token`.

## Extension Points (Overview)

| Need | Mechanism | Docs |
|---|---|---|
| React to data changes | `<webhooks><webhook name url event onlyLiveVersion>` | `lifecycle/webhook.md` |
| Button in admin list/detail | `<admin><action-button action entity view url>` | `administration/add-custom-action-button.md` |
| Own admin page | `<admin><module>` (iframe), `<main-module source>`; nav id `app-<appName>-<moduleName>` | `administration/add-custom-modules.md` |
| Admin UI without backend | Meteor Admin SDK app served locally with Vite | `create-admin-extension.md` |
| Logic inside Shopware | app scripts | `app-scripts/` |
| Payment / shipping / tax | `<payments>`, `<shipping-methods>`, `<tax>` + app server URLs | `checkout/` |
| Filter payment/shipping in checkout | checkout gateway (6.6.3.0+) | `gateways/checkout/` |
| Change customer context (login, address, currency…) | context gateway (6.7.1.0+) | `gateways/context/` |
| Sell features in-app | in-app purchase gateway | `gateways/in-app-purchase/` |
| Flow Builder | `Resources/flow.xml` `<flow-actions>` / `<flow-events>` | `flow-builder/` |
| Rule Builder | `<rule-conditions>` + script in `Resources/scripts/rule-conditions/` | `rule-builder/` |
| Custom data | `Resources/entities.xml`, `Resources/config/custom-fields.xml` | `custom-data/` |
| SEO URLs for script pages | `<seo-url>`, `<entity-seo-url>` (6.7.16.0+) | `storefront/seo-urls.md` |
| Cookie consent | `<cookies>` | `storefront/cookies-with-apps.md` |
| MCP tools/prompts/resources | `Resources/mcp.xml` (names prefixed with the app name) | `mcp-server.md` |

- **Payments from 6.7.0.0:** the app server **must return a payment state** whenever it wants to change the
  transaction state.
- **Custom fields:** inline `<custom-fields>` in `manifest.xml` is deprecated since 6.7.13.0 and removed in 6.8 — use
  `Resources/config/custom-fields.xml`. Set and field names are global: always use a vendor prefix.
- **Rule condition and shipping identifiers must never change** — a new identifier creates a new condition and loses
  existing uses.
- `<requirements><public-access/>` (6.7.10.0+) refuses installation unless the shop is publicly reachable via HTTPS.

## App Scripts (Short)

Twig files in `Resources/scripts/<hook-name>/`, executed in a sandbox inside Shopware. Reusable macros in
`Resources/scripts/include/`. Custom endpoints:

| Folder | URL | Methods | Cache |
|---|---|---|---|
| `api-<name>` | `/api/script/<name>` | POST | never |
| `store-api-<name>` | `/store-api/script/<name>` | GET, POST | GET with a `cache_key` block |
| `storefront-<name>` | `/storefront/script/<name>` | GET, POST | — |

```twig
{# Resources/scripts/store-api-swag-topseller/topseller.twig → GET /store-api/script/swag/topseller #}
{% block cache_key %}
    {% set cachePayload = hook.query|merge({'script': 'topseller'}) %}
    {% do hook.setCacheKey(cachePayload|md5) %}
{% endblock %}

{% block response %}
    {% set criteria = {
        aggregations: [{
            name: 'orderedProducts',
            type: 'terms',
            field: 'order.lineItems.productId'
        }]
    } %}
    {% set result = services.repository.aggregate('order', criteria) %}
    {% do hook.setResponse(services.response.json(result.first.jsonSerialize)) %}
{% endblock %}
```

- Put the app name into the hook name (`store-api-swag-my-app-…`) to avoid collisions.
- Without a response the endpoint returns `204`. `hook.stopPropagation()` stops later scripts of the same hook.
- Debug with `{% do debug.dump(hook.page) %}` and the Symfony profiler (`APP_ENV=dev`).
- Services and hooks: [references/scripts-and-gateways.md](references/scripts-and-gateways.md).

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `FRAMEWORK__APP_URL_FAILED_VERIFICATION`, admin warning about APP_URL | Shopware calls `GET {APP_URL}/api/app-system/shop/verify` on itself. The container must reach its own `APP_URL`; behind basic auth/IP allowlist exclude `/api/app-system/shop/verify` (or `/api`); in clusters share `cache.app` (pool `cache.app_url_verification`). `bin/console app:url:status`, `app:url:verify` after fixing. `APP_URL_CHECK_DISABLED=1` only hides the warning. |
| Staging copy talks to the apps of production | Same shop id after a DB copy. `bin/console app:shop-id:check`, then `app:shop-id:change reinstall-apps` on the copy. |
| Secret out of sync after an interrupted install/rotation | Re-run `bin/console app:install <Name>` or `app:secret:rotate <Name>`; `FRAMEWORK__APP_SECRET_RECOVERY_FAILED` → `app:shop-id:change reinstall-apps`. |
| `app:refresh` fails | Empty `<author>`/`<copyright>`, folder name ≠ `<meta><name>`; check with `app:validate`. |
| Manifest change not applied on a remote shop | Upload with `--increase-version`. |
| Admin JS of the app does nothing | Apps cannot override admin components — use modules, action buttons or the Meteor Admin SDK. |
