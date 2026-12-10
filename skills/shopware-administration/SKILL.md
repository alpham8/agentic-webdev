---
name: shopware-administration
description: Use when extending or building the Shopware 6 Administration — Vue components, module registration, twig-based component overrides, Single File Components with sw-block (6.7.16+), the Meteor Admin SDK, data handling via the admin repository factory, and the 6.7 Vite admin build (plugin builds, watcher ports, webpack-to-Vite migration, Meteor mt-* components, one plugin for 6.6 and 6.7, extension package). Triggers on @shopware-ag/meteor-admin-sdk, *.override.vue, Shopware.Component.register, Module.register, sw-admin overrides, admin criteria building, vite.config.mts, .vite/entrypoints.json, build-administration.sh, plugin admin code not loading after a 6.7 update.
---

# Shopware 6 — Administration (Vue.js)

See the `vue` skill for Vue itself and the `shopware` skill for the map of Shopware skills.

## Admin Build in 6.7: Vite

Shopware 6.7 builds the administration — core and every plugin — with **Vite**; webpack is gone from the admin.
Source: <https://developer.shopware.com/docs/guides/upgrades-migrations/administration/vite.html>.

**How plugins are found and built**

1. `bin/console bundle:dump` writes `var/plugins.json` (build fails with "Try bin/console bundle:dump" otherwise).
2. Every plugin with `src/Resources/app/administration/src/main.js|ts` is built separately by `vite.build()`.
3. Output: `src/Resources/public/administration/assets/[name]-[hash].js` plus
   `src/Resources/public/administration/.vite/manifest.json` and `.vite/entrypoints.json`, served under
   `/bundles/<plugin>/administration/`.
4. `bin/console assets:install` copies them to `public/bundles/`.

**6.7 loads plugin admin code only from `.vite/entrypoints.json`.** There is no webpack compatibility mode: a plugin
that still ships a 6.6 webpack build (`public/administration/js/<plugin>.js`) is simply not loaded — no error in the
UI. `bin/console system:check` reports it via the administration readiness check.

| Task | Command |
|---|---|
| Full admin build (project) | `shopware-cli project admin-build` (legacy, deprecated since 2026-05: `bin/build-administration.sh`) |
| Only `custom/static-plugins` | `shopware-cli project admin-build --only-custom-static-extensions` |
| Only extensions, skip core build (legacy script) | `SHOPWARE_ADMIN_BUILD_ONLY_EXTENSIONS=1 bin/build-administration.sh` |
| Skip one extension | `SKIP_<TECHNICAL_NAME>=1` (uppercase, `-` → `_`) |
| Dev server with HMR | `shopware-cli project admin-watch` (`--only-extensions a,b`, `--skip-extensions a,b`; legacy `bin/watch-administration.sh`) — core on **`ADMIN_PORT` (default 5173)**, each plugin its own Vite server on the next free ports (5174, …) |
| Production sourcemaps | `GENERATE_SOURCEMAPS=true` |
| Build plugin assets only | `shopware-cli extension build <path>` |
| Store plugin ZIP | `shopware-cli extension package <path>` (adds `checksum.json`; `extension zip` is a deprecated alias) |

- HMR works for `*.vue` single-file components only, not for Twig-template components.
- `*.override.vue` files register as component overrides automatically.
- `import { ref } from 'vue'` is rewritten to `Shopware.Vue`; do not bundle your own Vue.
- `DISABLE_ADMIN_COMPILATION_TYPECHECK` was a webpack option and has no effect in 6.7.
- The 6.6 webpack watcher port **8080 no longer exists**.

**Migrating a plugin from webpack**

- No custom `build/webpack.config.js`: nothing to change, just rebuild against 6.7.
- Custom webpack config: delete it and create `src/Resources/app/administration/src/vite.config.mts` with
  `defineConfig` from `vite`; swap webpack loaders/plugins for Vite equivalents in the plugin's `package.json`.
- Admin entries must be **source code**. Importing a prebuilt bundle (e.g. `../public/administration/js/x.js`) fails
  with "Could not resolve …".
- Gitignore `src/Resources/app/administration/src/.vite` and (for source repos) `src/Resources/public/`.

**One plugin for 6.6 and 6.7**

- Shopware's recommendation: a **separate plugin release for 6.7** whenever the admin is extended.
- `shopware-cli` builds against the **lowest** Shopware version of the `shopware/core` constraint — a
  `~6.6 || ~6.7` constraint yields a webpack build that 6.7 ignores. Override with
  `build.shopwareVersionConstraint` in `.config/shopware-extension.yml`.
- Single ZIP for both: `build.zip.assets.enable_es_build_for_admin: true` emits both the unhashed 6.6 files and the
  hashed 6.7 files with `.vite/` manifests (esbuild builds standalone — Shopware imports must not be bundled).

**Meteor components (6.7)**

`sw-*` base components are replaced by Meteor (`mt-button`, `mt-text-field`, `mt-card`, `mt-icon`, `mt-select`,
`mt-switch`, `mt-checkbox`, `mt-number-field`, `mt-loader`, `mt-tabs`, `mt-datepicker`, `mt-tooltip`, …) with standard
`v-model`. For code running on 6.6 and 6.7, keep `sw-*` with the `deprecated` prop (`<sw-button deprecated>`).
Codemod in a dev checkout: `composer run admin:code-mods -- --plugin-name <plugin> --fix -v 6.7`.

**Vite in CI:** the admin build needs PHP, Composer and `vendor/shopware/administration` — in a Node-only image it
finishes green without building anything. Admin Jest tests need one admin build first (Meteor library path).

**Next: 6.8 uses Vite 8 (Rolldown).** Per `UPGRADE-6.8.md` in the core repository (not in the developer docs): test
with `ADMIN_VITE_8=1 composer watch:admin`; fix extglob `import.meta.glob` patterns with
`bin/console administration:upgrade-extensions -- --only=<Plugin> --target=6.8 --write`.

## Which Admin Extension Technique?

| Technique | Use for | Stability |
|---|---|---|
| **Meteor Admin SDK** (`@shopware-ag/meteor-admin-sdk`) | notifications, context, data access, modules, action buttons, CMS elements — identical API for plugins and apps | stable, upgrade-safe — prefer where it covers the need |
| Single File Components + `sw-block` (6.7.16+) | overriding core components with `.vue` files | experimental until 6.9 (maybe stable in 6.8) |
| `Shopware.Component.override()` / `extend()` + TwigJS blocks | everything else | breaks more easily across majors |

**Meteor Admin SDK** (<https://developer.shopware.com/docs/guides/plugins/apps/administration/meteor-admin-sdk.html>):

```javascript
import { notification, data, location } from '@shopware-ag/meteor-admin-sdk';

if (location.is(location.MAIN_HIDDEN)) {
    // register extensions (modules, action buttons, CMS elements)
}

await notification.dispatch({ title: 'Saved', message: 'Settings stored' });
const value = await data.get({ id: dataId, selectors: ['config.title.value'] });   // dataId from the location/CMS context
```

**Single File Components (6.7.16+, experimental):** `<script setup>` `.vue` files; a file named
`<component>.override.vue` overrides a core component, extension points are native `<sw-block name|extends>` with
`<sw-block-parent />` instead of TwigJS blocks; composables (`useSwPreviousState()`, `swDefineOverride()`,
`useCmsElement()`, …) replace mixins. No test support yet. Docs:
<https://developer.shopware.com/docs/guides/plugins/plugins/administration/single-file-components/>.

**HTTP client:** 6.7 ships Axios 0.x and 1.x behind a Shopware facade; repositories always use Axios 1.x, direct
requests choose via `useAxiosV1`. Use `AbortController` instead of `CancelToken`; 6.8 is Axios 1.x only.

### Administration (Vue.js)

```javascript
// Resources/app/administration/src/main.js
import './module/swag-example';
```

```javascript
// module/swag-example/index.js
import './page/swag-example-list';
import deDE from './snippet/de-DE';
import enGB from './snippet/en-GB';

Shopware.Module.register('swag-example', {
    type: 'plugin',
    name: 'SwagExample',
    title: 'swag-example.general.mainMenuItemGeneral',
    color: '#ff3d58',
    icon: 'regular-shopping-bag',

    snippets: { 'de-DE': deDE, 'en-GB': enGB },

    routes: {
        list: {
            component: 'swag-example-list',
            path: 'list',
            meta: { privilege: 'swag_example.viewer' }
        },
    },

    navigation: [{
        id: 'swag-example',
        label: 'swag-example.general.mainMenuItemGeneral',
        color: '#ff3d58',
        path: 'swag.example.list',
        icon: 'regular-shopping-bag',
        parent: 'sw-catalogue',  // inject under Catalogue menu
        position: 100,
        privilege: 'swag_example.viewer'
    }],
});
```

#### Admin — Data Handling (repositoryFactory)

```javascript
// In component:
inject: ['repositoryFactory'],

computed: {
    productRepository() {
        return this.repositoryFactory.create('product');
    },
},

created() {
    const { Criteria } = Shopware.Data;
    const criteria = new Criteria();
    criteria.addFilter(Criteria.equals('active', true));
    criteria.addSorting(Criteria.sort('name', 'ASC'));
    criteria.setLimit(25);

    this.productRepository
        .search(criteria, Shopware.Context.api)
        .then(result => { this.products = result; });
},
```

For new entities: `this.repo.create(Shopware.Context.api)`, then `this.repo.save(entity, context)`.
For delete: `this.repo.delete(id, context)`.

#### Admin — Override / Extend Components

```javascript
// Override (replace in-place):
Shopware.Component.override('sw-dashboard-index', { template });

// Extend (new component based on existing):
Shopware.Component.extend('sw-custom-field', 'sw-text-field', { template });
```

Use `this.$super('methodName')` to call the original method:

```javascript
methods: {
    categoryCriteria() {
        const criteria = this.$super('categoryCriteria');
        criteria.addAssociation('translations.linkMedia');
        return criteria;
    },
}
```

In Twig templates, use `{% parent %}` to include original block content:

```twig
{% block card_content %}
    {% parent %}
    <div>My addition</div>
{% endblock %}
```

#### Admin — Extending Entity Criteria

To add an association when a detail page loads an entity, override the component's criteria computed property:

```javascript
Shopware.Component.override('sw-category-detail', {
    computed: {
        categoryCriteria() {
            const criteria = this.$super('categoryCriteria');
            criteria.addAssociation('translations.linkMedia');
            return criteria;
        },
    },
});
```

Find the right computed/method name by searching for `addAssociation` inside the component's source at `src/Administration/Resources/app/administration/src/module/`.

#### Admin — ACL Permissions

```javascript
// acl/index.js
Shopware.Service('privileges').addPrivilegeMappingEntry({
    category: 'permissions',
    parent: 'catalogues',
    key: 'swag_example',
    roles: {
        viewer:  { privileges: ['swag_example:read'], dependencies: [] },
        editor:  { privileges: ['swag_example:update'], dependencies: ['swag_example.viewer'] },
        creator: { privileges: ['swag_example:create'], dependencies: ['swag_example.viewer', 'swag_example.editor'] },
        deleter: { privileges: ['swag_example:delete'], dependencies: ['swag_example.viewer'] },
    },
});
```

Check in templates: `v-if="acl.can('swag_example.editor')"`. Inject `acl` service to use in JS: `inject: ['acl']`.

---

