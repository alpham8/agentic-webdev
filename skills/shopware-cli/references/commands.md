# Shopware CLI — Detailed Reference

Sources: <https://developer.shopware.com/docs/products/tools/cli/> (project-commands/*, extension-commands/*,
validation, automatic-refactoring, installation, configuration).

## `project dump`

Native implementation (no `mysqldump`). Credentials from `.env`, or `--host --username --password --database`.

| Flag | Effect |
|---|---|
| `--output <file>` | target file (default `dump.sql` in the current directory) |
| `--compression=gzip\|zstd` | compress |
| `--skip-lock-tables` | no table locks (large DBs, users without LOCK rights) |
| `--clean` | skip data of transient tables: `cart`, `customer_recovery`, `dead_message`, `enqueue`, `messenger_messages`, `import_export_log`, `increment`, `elasticsearch_index_task`, `log_entry`, `message_queue_stats`, `notification`, `payment_token`, `refresh_token`, `version`, `version_commit`, `version_commit_data`, `webhook_event_log` |
| `--anonymize` | rewrite known personal data in core tables (customers and orders stay) |
| `--skip-customer-data` | drop customers, orders, wishlists, newsletter recipients, reviews, documents …; implies `--clean`; **mutually exclusive with `--anonymize`** |
| `--no-data <table\|glob>` | repeatable; schema stays |
| `--limit order=100` | cap rows; FK-dependent tables are filtered transitively |
| `--reset-identity` | omit `core.app.shopId(V2)` and registered app credentials — for copies to other environments |
| `--clone-shop` | `--clean --reset-identity` |
| `--insert-into-limit N`, `--insert-into-max-bytes N`, `--quick` | INSERT batching |

Project config (`.config/shopware-project.yml`):

```yaml
dump:
    rewrite:                       # SQL expressions or faker values per column; applies to every dump
        customer:
            email: "faker.Internet.Email()"   # go-faker functions, https://github.com/jaswdr/faker
            company: "'ACME'"                 # SQL literal
        my_table:
            secret_col: "NULL"     # quote NULL so YAML keeps it a SQL expression
    nodata: [log_entry, 'my_plugin_log_*']
    ignore: [some_table]           # skip table entirely (schema too)
    where:
        some_table: 'id > 5'
    limit:
        order:
            rows: 100
            order_by: 'created_at DESC'   # default when created_at exists
    skip_customer_data: false      # true = default mode, blocks --anonymize
    skip_customer_data_tables: ['payone_payment_*']
```

Extensions declare their own anonymisation in `.config/shopware-extension.yml`:

```yaml
anonymize:
    tables:
        swag_example_token:
            access_token: "''"
            email: faker.Internet.Email()
    system_config:
        - SwagExample.config.clientSecret          # plain key: omitted
        - key: SwagExample.config.environment
          value: sandbox                           # replaced value
```

If a plugin table still references excluded customer/order rows via FK, `--skip-customer-data` stops and lists the
tables to add. Data in JSON columns is not detected.

## `project image-proxy`

Serves missing `public/` files from the production shop and caches them in `var/cache/image-proxy/` (no expiry;
`--clear`). Writes `config/packages/zzz-sw-cli-image-proxy.yml` pointing `shopware.filesystem.public.url` to the proxy —
**never commit that file** (`--skip-config` to manage it yourself).

| Option | Default |
|---|---|
| `--url` / `image_proxy.url` | required |
| `--port` | 8080 |
| `--external-url` | `http://localhost:{port}` — set the browser-reachable URL behind DDEV/reverse proxies |

## `project ci` build configuration

```yaml
compatibility_date: '2026-03-01'
build:
    browserslist: 'defaults'
    disable_asset_copy: false
    exclude_extensions: [SwagExample]
    keep_extension_source: false
    keep_source_maps: false
    remove_extension_assets: false
    force_extension_build:
        - name: SomePlugin
    bundles:
        - path: src/MyBundle
        - path: src/OtherBundle
          name: OtherBundle
    mjml:                          # FroshPlatformTemplateMail: html.mjml → html.twig at build time
        enabled: false
        search_paths: [custom/plugins, custom/static-plugins]
    hooks:                         # sh -c, fail fast; PROJECT_ROOT available
        pre: []
        pre-composer: []
        post-composer: []
        pre-assets: []
        post-assets: []
        post: []
```

Custom bundles: `"type": "shopware-bundle"` plus `extra.shopware-bundle-name` in their `composer.json`.

Example Dockerfile from the docs:

```dockerfile
FROM ghcr.io/shopware/docker-base:8.3 AS base-image
FROM ghcr.io/shopware/shopware-cli:latest-php-8.3 AS shopware-cli
FROM shopware-cli AS build
ARG SHOPWARE_PACKAGES_TOKEN
ADD . /src
WORKDIR /src
RUN --mount=type=secret,id=composer_auth,dst=/src/auth.json \
    --mount=type=cache,target=/root/.composer \
    --mount=type=cache,target=/root/.npm \
    /usr/local/bin/entrypoint.sh shopware-cli project ci /src
FROM base-image
COPY --from=build --chown=82 --link /src /var/www/html
```

## `project autofix composer-plugins`

For each extension in `custom/`: Store plugin → required from packages.shopware.com (needs
`SHOPWARE_PACKAGIST_TOKEN` headless) and local copy removed; Packagist/other repo at the exact version → required,
local copy removed; other extensions with a package name → path repository; extensions without package name →
skipped. No path argument (closest project). `--dry-run` only headless.

## Validation

`extension validate <dir|zip>` / `project validate [path]`.

| Tool | validate | fix | format |
|---|---|---|---|
| `builtin` (metadata, snippets, structure, packaging) | ✅ | — | — |
| `phpstan` | ✅ | — | — |
| `eslint` | ✅ | ✅ | — |
| `stylelint` | ✅ | ✅ | — |
| `storefront-twig` (a11y, inline styles) | ✅ | — | — |
| `rector` | — | ✅ | — |
| `symfony-xml` (XML → YAML) | — | ✅ | — |
| `php-cs-fixer` | ✅ | — | ✅ |
| `prettier` | ✅ | — | ✅ |

- `--only`, `--exclude`, `--exclude-formatters`, `--timeout 5m` (`SHOPWARE_CLI_QA_TIMEOUT`).
- `--check-against lowest|highest|next-major`; `next-major` adds PHPStan future-compatibility rules (machine-readable
  breaking-change attributes since 6.7.14.0, e.g. finding `phpstan/shopware.futureIncompatibility.classMoved`).
- `--format summary|json|junit|github|gitlab|markdown` (auto: `github` in GitHub Actions, `gitlab` in GitLab CI).
- A local `phpstan.neon` replaces the bundled Shopware configuration.
- Ignores in `.config/shopware-extension.yml`:

```yaml
validation:
    store_compliance: true         # or SHOPWARE_CLI_STORE_COMPLIANCE=1
    ignore:
        - identifier: 'Shopware.XXXXXX'
          path: 'src/Foo.php'
        - message: 'Some error message'
```

Ignored findings are hidden, not fixed. `zip.disallowed_file` is ignored automatically when validating a directory.

## Extension build configuration

```yaml
build:
    shopwareVersionConstraint: '6.6.9.0'   # build-time only
    extraBundles:                          # additional bundles of a plugin
        - path: src/Foo
          name: Foo
    zip:
        assets:
            enable_es_build_for_admin: true       # standalone esbuild; emits 6.6 and 6.7 (.vite) files
            enable_es_build_for_storefront: true
            npm_strict: true                      # runtime deps only
        composer:
            enabled: false                        # bundling vendor/ (only < 6.5)
        pack:
            excludes:
                paths: [tests]
        checksum:
            ignore: [src/Resources/config/services.php]
changelog:
    enabled: true                                 # used by package --release
```

`package` flags: `--release`, `--disable-git`, `--output-directory`, `--filename`, `--overwrite-version`.

## Deprecation Policy

Deprecated commands, flags, env vars and config keys are removed **three months** after deprecation; warnings go to
stderr and are hidden from `--help`. Tracking issue: <https://github.com/shopware/shopware-cli/issues/1859>.
