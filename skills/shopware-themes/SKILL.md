---
name: shopware-themes
description: Use when creating, configuring or debugging a Shopware 6 storefront theme — theme plugins and app themes, theme.json (views, style, script, asset, configInheritance, config fields), Theme Manager configuration and its snippet-key translations, SCSS variable overrides (overrides.scss, Bootstrap variables, $sw-color-brand-primary), @Storefront vs @StorefrontBootstrap, theme inheritance, breakpoints, assets and icons, building theme CSS/JS, assigning a theme to a sales channel. Triggers on theme.json, ThemeInterface, theme:compile, theme:refresh, theme:change, theme:create, theme:migrate-translations, sw_icon, "theme not applied", "SCSS change not visible", "theme JS not loaded".
---

# Shopware 6 — Themes

> Related skills: `shopware` (map of Shopware skills) · `shopware-storefront` (Twig, JS plugins, controllers) ·
> `shopware-administration` (admin snippets) · `shopware-apps` (themes inside apps, required for Shopware Cloud).
>
> Docs: <https://developer.shopware.com/docs/guides/plugins/themes/>

## What a Theme Is

A theme is a plugin or app that implements `Shopware\Storefront\Framework\ThemeInterface`. It contains no backend
logic and appears in the Theme Manager. **Scope differs from plugins:** a theme only affects the sales channels it is
assigned to; templates, SCSS and JS of a normal plugin or app apply globally.

## Create, Install, Assign

```bash
shopware-cli extension create --type theme --vendor Swag --name BasicExampleTheme
composer require swag/basic-example-theme       # static themes in custom/static-plugins need this
bin/console plugin:refresh
bin/console plugin:install --activate SwagBasicExampleTheme
bin/console theme:change                        # interactive: sales channel + theme, compiles
```

- Without `--store` the CLI creates the theme in `custom/static-plugins/` (Composer path repository); with `--store`
  in `custom/plugins/`.
- Fallback without Shopware CLI: `bin/console theme:create SwagBasicExampleTheme`.
- **After every `theme.json` change:** `bin/console theme:refresh`, then compile.

```text
src/
├── SwagBasicExampleTheme.php           # implements ThemeInterface
└── Resources/
    ├── theme.json
    └── app/storefront/
        ├── src/main.js                 # JS entry
        ├── src/scss/overrides.scss     # variables only, loaded BEFORE @Storefront
        ├── src/scss/base.scss          # styles, loaded after @Storefront
        ├── src/assets/
        └── dist/storefront/js/swag-basic-example-theme/swag-basic-example-theme.js   # built JS, ship it
```

## theme.json

```json
{
    "name": "SwagBasicExampleTheme",
    "author": "Swag",
    "description": { "en-GB": "My theme", "de-DE": "Mein Theme" },
    "previewMedia": "app/storefront/dist/assets/defaultThemePreview.jpg",
    "views": ["@Storefront", "@Plugins", "@SwagBasicExampleTheme"],
    "style": [
        "app/storefront/src/scss/overrides.scss",
        "@Storefront",
        "app/storefront/src/scss/base.scss"
    ],
    "script": ["@Storefront", "app/storefront/dist/storefront/js/swag-basic-example-theme/swag-basic-example-theme.js"],
    "asset": ["@Storefront", "app/storefront/src/assets"],
    "configInheritance": ["@Storefront"],
    "config": {
        "fields": {
            "sw-color-brand-primary": { "type": "color", "value": "#0042a0", "editable": true }
        }
    }
}
```

| Key | Meaning |
|---|---|
| `views` | template lookup order: `@Storefront` base, `@Plugins` (all plugin/app templates), then the theme's own `@<TechnicalName>` |
| `style` | SCSS compile order — `overrides.scss` before `@Storefront`, `base.scss` after it |
| `script` | JS files in load order (built `dist` files) |
| `asset` | asset directories copied by `theme:compile` to `public/theme/<theme-asset-uuid>/` |
| `configInheritance` | inherit config values from parent themes (6.4.8.0+) |
| `config.fields` | Theme Manager fields, injected as SCSS variables |

## Config Fields

| Property | Meaning |
|---|---|
| `type` | `color`, `text`, `number`, `fontFamily`, `media`, `checkbox`, `switch`, `url` |
| `value` | default value |
| `editable` | `false` hides it in the Administration |
| `tab` / `block` / `section` | grouping in the Theme Manager |
| `scss` | `false` = not injected as SCSS variable |
| `custom` | free data, not processed, available via API (e.g. `componentName`, `options`) |
| `fullWidth` | full-width admin component |
| `label` / `helpText` | **deprecated for 6.8** — use admin snippets instead |

**Translations via snippet keys** in `Resources/app/administration/src/app/snippet/en.json` / `de.json`
(locale files like `en-GB.json` override the language files):

```text
sw-theme.<technicalName>.<tab>.<block>.<section>.<field>.label
sw-theme.<technicalName>.<tab>.<block>.<section>.<field>.helpText
sw-theme.<technicalName>.<tab>.<block>.<section>.<field>.<optionIndex>.label
```

Unnamed tab/block/section become `default` (e.g. `sw-theme.justAnotherTheme.default.exampleBlock.exampleSection.my-field.label`).
Snippets are inherited from parent themes.

**Migrating (6.7.16.0+):** `bin/console theme:migrate-translations <technicalName> --strip` writes the snippet files
and removes `label`/`helpText` from `theme.json`; `--dry-run` previews. Rename the generated locale files to `en.json` /
`de.json` unless texts differ per region. App themes: files land in `<app>/Resources/app/administration/snippet`; keep
locale file names there, ensure `en-GB.json` exists, refresh the app.

## Styling

- **Variables:** Bootstrap uses `!default`, so overrides must come first — put them in `overrides.scss` (no CSS output
  there, variables only), e.g. `$border-radius: 0;`. Theme config fields such as `$sw-color-brand-primary` are
  available as SCSS variables.
- **Without Shopware's default styling:** use `@StorefrontBootstrap` instead of `@Storefront` in `style` only. Never
  both; it does **not** include `@Plugins` — add it yourself.
- **Breakpoints (6.7.8.0+):** hidden config fields `sw-breakpoint-xs` … `sw-breakpoint-xxl` feed `$grid-breakpoints`.
- **Assets:** Twig `{{ asset('/assets/your-image.png', 'theme') }}`; SCSS
  `url('#{$app-css-relative-asset-path}/your-image.png')`.
- **Icons:** `{% sw_icon 'my-icon' style { 'namespace': 'SwagBasicExampleTheme' } %}`; SVGs in
  `Resources/app/storefront/dist/assets/icon/<pack>/` (`default`, `solid` or own pack via `pack`). Without a namespace
  the Storefront's icons are used.
- The docs page on Bootstrap variables still says "Bootstrap 4" — the storefront uses Bootstrap 5.3.

## Building

| What | Command |
|---|---|
| SCSS + assets + theme config | `bin/console theme:compile` (PHP SCSS compiler; **no JS build**) |
| Theme/plugin JS (and SCSS) | `shopware-cli project storefront-build` (legacy, deprecated: `bin/build-storefront.sh`) |
| Dev server with hot reload (port 9998) | `shopware-cli project storefront-watch` (legacy: `bin/watch-storefront.sh`); platform checkout: `composer run storefront:dev-server` (6.7.11.0+, before: `watch:storefront`) |
| Extension ZIP | `shopware-cli extension build` (builds `dist/`) |

The built JS in `dist/` must be shipped with the theme. npm packages used only from SCSS are not installed by
`storefront-build` unless the theme has a JS entry point (see the docs' "Using npm packages in a pure-SCSS theme").

## Inheritance

Add the parent theme's `@<TechnicalName>` to the chain of every section (before the child's own entries) and to
`configInheritance`:

```json
{
    "views": ["@Storefront", "@Plugins", "@SwagBasicExampleTheme", "@SwagBasicExampleThemeExtend"],
    "style": ["app/storefront/src/scss/overrides.scss", "@SwagBasicExampleTheme", "app/storefront/src/scss/base.scss"],
    "script": ["@Storefront", "@SwagBasicExampleTheme", "app/storefront/dist/storefront/js/…"],
    "configInheritance": ["@Storefront", "@SwagBasicExampleTheme"]
}
```

Typical use: a corporate base theme with one child theme per sales channel. Inherited config values show an
inheritance anchor in the Theme Manager. Variable renames in a third-party parent theme can break compilation after
its updates.

## Apps as Themes

An app with `Resources/theme.json` is a theme (required for Shopware Cloud). Migrating a plugin theme: provide a
`manifest.xml` instead of `composer.json` and the plugin class, and copy `src/Resources` into the app's `Resources`.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Theme not listed | `plugin:refresh`, `plugin:list`; static theme not `composer require`d |
| Theme not applied | `theme:change` for the sales channel, `theme:compile` |
| `theme.json` change has no effect | `theme:refresh`, then `theme:compile` |
| SCSS variable override ignored | override is in `base.scss` instead of `overrides.scss` (must precede `@Storefront`) |
| New JS not loaded | JS needs `storefront-build` / `build-storefront.sh`; `theme:compile` alone does not build JS |
| Plugin styles missing with `@StorefrontBootstrap` | add `@Plugins` to `style` |
| Config labels missing in 6.8 | migrate `label`/`helpText` to snippets (`theme:migrate-translations`) |
