# Manifest and CLI Reference

Source: <https://developer.shopware.com/docs/resources/references/app-reference/manifest-reference.html> and the
guides under `guides/plugins/apps/`. Schema: `manifest-3.0.xsd` (raw.githubusercontent.com/shopware/shopware/trunk/
src/Core/Framework/App/Manifest/Schema/).

## Elements

| Element | Required | Purpose / notes |
|---|---|---|
| `<meta>` | yes | `name` (= folder name, UpperCamelCase), `label`/`description` with `lang`, `author`, `copyright` (both required, non-empty), `version`, `icon`, `license` |
| `<setup>` | no | `registrationUrl`; `<secret>` only for local development and private apps — Store uploads with a secret are rejected. Omit when the app needs no backend communication. |
| `<requirements>` | no | 6.7.10.0+: `<public-access/>` checks `APP_URL` is HTTPS, not localhost/IP/reserved TLD (`.local`, `.test`, …), resolves to a public IP and `/api/_info/health-check` returns 200 |
| `<storefront>` | no | `template-load-priority` (default 0, higher = later); `<seo-url>` / `<entity-seo-url>` for script pages (6.7.16.0+) |
| `<permissions>` | no | `<read>`, `<create>`, `<update>`, `<delete>` per entity; `<crud>entity</crud>` shortcut since 6.7.3.0 (use single elements for older versions); `<permission>` for additional privileges (e.g. `system:cache:info`) |
| `<allowed-hosts>` | no | external hosts the app talks to (6.4.12.0+) |
| `<webhooks>` | no | `<webhook name url event onlyLiveVersion/>`; names unique |
| `<admin>` | no | `base-app-url`, `<module>` (iframe pages), `<main-module source>`, `<action-button action entity view url>` |
| `<custom-fields>` | no | **deprecated since 6.7.13.0, removed in 6.8** — use `Resources/config/custom-fields.xml` (same format, takes priority) |
| `<cookies>` | no | single cookies or cookie groups for the consent manager |
| `<payments>` | no | payment methods; identifier must stay stable; sync without `finalize-url`, async with it; no `pay-url` → payment stays open |
| `<shipping-methods>` | no | experimental since 6.5.7.0; identifier and app name must stay stable (missing methods are deactivated/deleted on update) |
| `<rule-conditions>` | no | `identifier` (stable), `name`, `script` in `Resources/scripts/rule-conditions/`, constraints |
| `<tax>` | no | tax providers, called by priority via their process URL until one returns taxes |
| `<gateways>` | no | `<checkout>`, `<context>`, `<inAppPurchases>` endpoint URLs |

## Files Next to the Manifest

| File | Purpose |
|---|---|
| `Resources/config/config.xml` | app configuration (same format as plugins; `cache-relevant="true"` for values that change cached storefront output) |
| `Resources/config/custom-fields.xml` | custom field sets (6.7.13.0+), vendor-prefixed names |
| `Resources/entities.xml` | custom entities (`entity-1.0.xsd`), names `custom_entity_<name>` or shorthand `ce_<name>` (6.4.15.0+), e.g. `custom-fields-aware="true" label-property="name"` |
| `Resources/flow.xml` | `<flow-actions>` / `<flow-events>`; custom triggers fired via `POST /api/_action/trigger-event/{eventName}` |
| `Resources/mcp.xml` | MCP tools, prompts and resources (prefixed with the app name, grouped into a toolset named after the app) |
| `Resources/theme.json` | makes the app a theme (see `shopware-themes`) |
| `Resources/scripts/<hook>/` | app scripts |

## CLI

| Command | Use |
|---|---|
| `app:refresh` | read `custom/apps` |
| `app:install [--activate] [--no-validate] <Name>` | install; re-run to recover a pending/unconfirmed secret |
| `app:activate <Name>` / `app:list` | |
| `app:validate [<Name>]` | validate manifests |
| `app:url:status` / `app:url:verify` | last / new `APP_URL` verification |
| `app:secret:rotate [<Name>]` | rotate the shop-secret (refuses on unfinished installs) |
| `app:shop-id:check` | compare stored and current shop fingerprint |
| `app:shop-id:change reinstall-apps\|move-shop-permanently` | resolve a changed shop identity (staging copy vs. moved shop) |
| `shopware-cli project extension upload . --activate [--increase-version]` | zip, upload and activate on the configured (remote) shop |

## Webhook and Request Security

- Registration: `shopware-app-signature` (query string HMAC with the app secret); re-registration additionally
  `shopware-shop-signature`.
- Everything afterwards: `shopware-shop-signature` = HMAC-SHA256 of the request body with the shop-secret.
- Timeout for requests to the app server: 5 seconds.
- `onlyLiveVersion="true"` suppresses webhooks for draft versions (e.g. orders being edited).
