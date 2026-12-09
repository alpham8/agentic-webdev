# App Scripts and Gateways Reference

Sources: <https://developer.shopware.com/docs/guides/plugins/apps/app-scripts/>,
`resources/references/app-reference/script-reference/*` and `guides/plugins/apps/gateways/**` in the developer docs.

## Hooks

| Group | Hooks (folder name under `Resources/scripts/`) |
|---|---|
| Data loading | `<page>-page-loaded` / `<widget>-widget-loaded` / `<pagelet>-pagelet-loaded`, e.g. `product-page-loaded`, `checkout-cart-page-loaded`, `checkout-confirm-page-loaded`, `navigation-page-loaded`, `cms-page-loaded`, `search-page-loaded`, `header-pagelet-loaded`, `footer-pagelet-loaded`; also `document-generation`, `payment-method-route-request`, `shipping-method-route-request`, `cookie-group-collect` |
| Cart manipulation | `cart` |
| Custom endpoints | `api-{hook}`, `store-api-{hook}`, `storefront-{hook}`, plus `cache-invalidation` |
| App lifecycle | `app-installed`, `app-updated`, `app-activated`, `app-deactivated`, `app-deleted` |
| Product | `product-pricing` |
| Rule conditions | `rule-conditions/<script>.twig` (referenced from the manifest) |

Several scripts in one hook folder run in alphabetical order. Shared macros live in `Resources/scripts/include/` and
are imported with `{% import "include/<file>.twig" as … %}`.

**Interface hooks** (e.g. `store-api-{hook}`) are implemented in named blocks: `cache_key` and `response`.

## Services (`services.<name>`)

| Service | Purpose | Main methods |
|---|---|---|
| `repository` | read data (admin scope) | `search()`, `ids()`, `aggregate()` |
| `store` | read public Store API data | `search()`, `ids()`, `aggregate()` |
| `writer` | write data (custom endpoints) | `upsert()`, `delete()`, `sync()` |
| `cart` | manipulate the cart (`cart` hook) | `products.add/get`, `items`, `discount()`, `surcharge()`, `remove()`, `has()`, `price.create()`, `states`, `errors` |
| `price` | price helpers | `create()` |
| `config` | shop and app config | `get()`, `app()` |
| `acl` | check granted privileges | `can()` |
| `request` | current request | `query()`, `request()`, `headers()`, `cookies()`, `method()`, `uri()`, `ip()` |
| `response` | build responses | `json()`, `redirect()`, `render()` |
| `cache` | invalidate cache tags | `invalidate()` |

Full method signatures: `resources/references/app-reference/script-reference/*-script-services-reference.md`.

Rule condition scripts use the `compare(operator, value, comparable)` helper.

## Gateways

Shopware calls the app server synchronously at a defined point and applies the commands it returns.

| Gateway | Since | Manifest | Commands |
|---|---|---|---|
| Checkout | 6.6.3.0 | `<gateways><checkout>URL</checkout></gateways>` | `remove-payment-method`, `remove-shipping-method`, `add-cart-error` (level, blocking) |
| Context | 6.7.1.0 | `<gateways><context>URL</context></gateways>`, triggered from the storefront via a JS client | `context_add-customer-message`, `context_change-billing-address`, `context_change-shipping-address`, `context_change-currency`, `context_change-language`, `context_change-payment-method`, `context_change-shipping-method`, `context_change-shipping-location`, `context_login-customer`, `context_register-customer` |
| In-App Purchases | 6.6.9.0 | `<gateways><inAppPurchases>URL</inAppPurchases></gateways>` | filters purchasable in-app features |

Plugins can hook into the same gateways via `CheckoutGatewayCommandsCollectedEvent` and `InAppPurchasesGatewayEvent`.

## Payments, Shipping, Tax, Documents

- **Payments:** synchronous (no `finalize-url`), asynchronous (with `finalize-url`), prepared, refund and recurring
  capture flows — each enabled by the URLs given per payment method (see `guides/plugins/apps/checkout/payment.md`).
  **From 6.7.0.0 the app server must return a payment state whenever it changes the transaction state.**
- **Shipping methods:** experimental since 6.5.7.0; never change the identifier or the app name.
- **Tax providers:** called by priority until one returns taxes for the cart.
- **Documents (v2):** behind the `DOCUMENT_GENERATION_REWORK` feature flag, experimental until it becomes the default
  in 6.8 — the API may still change.
