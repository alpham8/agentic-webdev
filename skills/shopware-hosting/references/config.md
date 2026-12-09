# Shopware 6 Hosting Configuration Reference

All keys below are documented under <https://developer.shopware.com/docs/guides/hosting/>. Put production overrides in
`config/packages/prod/*.yaml`; env variables in `.env.local` (or real environment variables).

## Cluster Setup

Source: `guides/hosting/installation-updates/cluster-setup`.

```yaml
# config/packages/prod/shopware.yaml
shopware:
    deployment:
        cluster_setup: true          # 6.5.6+: no local-filesystem assumptions
    auto_update:
        enabled: false
```

- `COMPOSER_PLUGIN_LOADER=1` — plugins are loaded from Composer instead of the DB.
- At least **five Redis instances**: session + cart · `cache.object` + `cache.app_url_verification` · lock +
  increment · number ranges · message queue. The `cache.app_url_verification` pool **must be shared between all
  nodes**, otherwise apps cannot be installed.
- Prefer the PHP Redis extension (persistent connections) over Predis; with Redis Cluster set
  `redis.clusters.cache_slots=1` in `php.ini`.
- `var/services/` must be writable and shared.
- Health check: `GET /api/_info/health-check`
  (`HEALTHCHECK CMD curl --fail http://localhost/api/_info/health-check || exit 1`).

## Redis

Source: `guides/hosting/infrastructure/redis`.

```yaml
# config/packages/shopware.yaml (6.6.8+): named, reusable connections
shopware:
    redis:
        connections:
            ephemeral:
                dsn: 'redis://host1:6379/0'
            persistent:
                dsn: 'redis://host2:6379/0?persistent=1'   # persistent = connection pooling, not data persistence
```

| Data | Examples | Persistence | Eviction policy |
|---|---|---|---|
| Ephemeral | HTTP cache, object cache | memory only | `volatile-lru` |
| Durable, aging | sessions | snapshots/AOF | `allkeys-lru` |
| Durable, critical | cart, number ranges, lock, increment | snapshots/AOF | `volatile-lru` |

- Eviction policies apply per **instance**, not per database — use separate instances per data class.
- A cache Redis at `maxmemory` is normal. OOM errors with `volatile-lru` mean too many keys **without TTL** —
  usually orphaned Symfony cache tag sets. Clean them nightly (`frosh:redis-tag:cleanup` from FroshTools, or
  `shopware-redis-cli-helper … cleanup --apply`). Source: `guides/hosting/performance/caches`.

## Caches

```yaml
# config/packages/prod/framework.yaml — object cache on Redis (redis_tag_aware needs 6.5.8.3+)
framework:
    cache:
        app: cache.adapter.redis_tag_aware
        system: cache.adapter.redis_tag_aware
        default_redis_provider: 'redis://localhost'
```

```yaml
# config/packages/prod/shopware.yaml
shopware:
    cache:
        invalidation:
            http_cache: []                 # also cache pages for logged-in customers / filled carts (no per-customer rules)
            delay_options:
                storage: redis             # delayed invalidation in Redis instead of the DB (avoids deadlocks)
                connection: 'ephemeral'
        cache_compression: true            # 6.6.4+, zstd needs the PHP extension; clear the cache after changing
        cache_compression_method: 'zstd'
```

| Command | Clears |
|---|---|
| `bin/console cache:clear` | application cache (since 6.7 **not** the HTTP cache) |
| `bin/console cache:clear:http` | reverse proxy if enabled, otherwise the `http` pool (6.6.10+) |
| `bin/console cache:clear:all` | everything: app cache, pools, HTTP cache (6.6.8+) — use this in deployments |
| `bin/console cache:pool:clear --all` | object cache only |
| `bin/console cache:clear:delayed` | pending delayed invalidations now |

- Delayed invalidation runs via the scheduled task `shopware.invalidate_cache` — the docs give both "every 5 minutes"
  (caching guide, performance tweaks) and 20 s (scheduled-task table); check `scheduled_task.run_interval`. A
  stopped scheduler means caches are never invalidated.
- `SHOPWARE_HTTP_DEFAULT_TTL` (default 7200) is deprecated, removed in 6.8 — use `shopware.http_cache.policies`,
  `default_policies`, `route_policies` (behind the `CACHE_REWORK` flag in 6.7).
- Reverse proxy: `shopware.http_cache.reverse_proxy` (Varnish needs the XKey module since 6.7; Fastly via
  `shopware/fastly-meta`). Source: `guides/hosting/infrastructure/reverse-http-cache`.

## Sessions, Lock, Increment, Number Ranges, Cart

Source: `guides/hosting/performance/{session,lock-store,increment,number-ranges,cart-storage}`.

| Concern | Configuration | Migration command |
|---|---|---|
| Session | `framework.session.handler_id`; lifetimes `framework.session.cookie_lifetime`, `framework.session.gc_maxlifetime` | — |
| Context / cart lifetime | `shopware.api.store.context_lifetime`, `shopware.sales_channel_context.expire_days`, `shopware.cart.expire_days` | — |
| Lock | `framework.lock: 'redis://host:port/db'` (`LOCK_DSN` defaults to `flock`) | — |
| Increment (admin activity, queue stats) | `shopware.increment.user_activity.type: redis`, `shopware.increment.message_queue.type: redis` | — |
| Number ranges | `shopware.number_range.increment_storage: redis`, `config.connection: persistent` | `bin/console number-range:migrate SQL Redis` |
| Cart | `shopware.cart.storage.type: redis`, `config.connection: persistent`; `shopware.cart.compress: true`, `compression_method: zstd` | `bin/console cart:migrate sql` |

## Performance Switches

Source: `guides/hosting/performance/performance-tweaks`.

| Setting | Effect |
|---|---|
| `SHOPWARE_ES_THROW_EXCEPTION=1` | do not fall back silently from OpenSearch to MySQL |
| `ENABLE_OPENSEARCH_FOR_ADMIN_API=1` | Admin API searches via OpenSearch (needs admin OpenSearch configured) |
| `core.listing.partialDataLoading` | reduced product data in listings (per sales channel, Settings > Products) |
| `shopware.mail.update_mail_variables_on_send: false` | no DB write per mail |
| `framework.mailer.message_bus: 'messenger.default_bus'` | send mails via the queue |
| `framework.secrets.enabled: false` | skip Symfony secrets |
| transport DSN `?auto_setup=false` + `bin/console messenger:setup-transports` in deploy | no transport setup per request |
| `shopware.product_stream.indexing: false` (6.6.10+) | disable product stream indexer (stream changes update category pages only after cache expiry) |
| `shopware.sitemap.scheduled_task.enabled: false` + cron `bin/console sitemap:generate` | sitemap off the queue |
| increment, lock, number ranges in Redis | see above |
| `bin/console system:setup --dump-env` | `.env.local.php`, no `.env` parsing per request |
| Monolog `buffer_size: 30` | no memory overflow in long jobs |

MySQL: `group_concat_max_len ≥ 320000`, `sql_mode` without `ONLY_FULL_GROUP_BY`.

```ini
; php.ini (production)
zend.assertions=-1
opcache.enable_file_override=1
opcache.interned_strings_buffer=20
opcache.validate_timestamps=0        ; reload PHP-FPM or use cachetool on every deployment
realpath_cache_ttl=3600
opcache.preload=/var/www/html/var/cache/opcache-preload.php
opcache.preload_user=nginx
```

The web updater is not compatible with `opcache.validate_timestamps=0`.

## Message Queue and Scheduled Tasks

Sources: `guides/hosting/infrastructure/message-queue`, `guides/hosting/infrastructure/scheduled-task`.

```yaml
# config/packages/prod/shopware.yaml
shopware:
    admin_worker:
        enable_admin_worker: false
```

```bash
# worker (systemd/supervisord keeps it running)
bin/console messenger:consume async low_priority --time-limit=60 --memory-limit=512M
# cron: dispatch due scheduled tasks once per run
*/5 * * * * php /var/www/html/bin/console scheduled-task:run --no-wait
```

- Transports: `MESSENGER_TRANSPORT_DSN`, `MESSENGER_TRANSPORT_LOW_PRIORITY_DSN`, `MESSENGER_TRANSPORT_FAILURE_DSN`
  (DB by default); reroute messages with `shopware.messenger.routing_overwrite`.
- `scheduled-task:run` only **dispatches** due tasks to the queue (looping, 1–15 s sleep); a consumer executes them.
  `--no-wait` = single pass (cron).
- `scheduled-task:list`, `scheduled-task:schedule <name> --immediately`, `scheduled-task:run-single <name>`
  (debugging), `scheduled-task:deactivate`.
- Tasks stuck in `queued`/`running` are re-selected after `shopware.messenger.scheduled_task.requeue_timeout`
  (default 12 hours).
- Experimental alternative: `bin/console messenger:consume scheduler_shopware`.

## Filesystem, S3, CDN

Source: `guides/hosting/infrastructure/filesystem`.

```yaml
# config/packages/shopware.yaml
shopware:
    filesystem:
        public: &s3
            type: "amazon-s3"          # or "google-storage", "local"
            url: "https://cdn.example.com"   # public URL (CDN); derived from APP_URL if omitted
            config:
                bucket: "..."
                region: "..."
                endpoint: "..."
        theme: *s3
        asset: *s3
        sitemap: *s3
        private:
            type: "amazon-s3"
            config: { bucket: "...-private", region: "...", endpoint: "..." }
```

- S3 adapter: `composer require league/flysystem-async-aws-s3`.
- Migrate existing files with `rclone copy public/media s3:bucket/media` (also `thumbnail`, `sitemap`; `files` →
  private bucket), then `bin/console assets:install` and `bin/console theme:compile`.
- A CDN only changes the generated URL (`url`); storage is still controlled by `type`/`config`.

## Database

Source: `guides/hosting/infrastructure/database`.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | primary |
| `DATABASE_REPLICA_0_URL`, `DATABASE_REPLICA_1_URL`, … | read replicas |
| `DATABASE_SSL_CA`, `DATABASE_SSL_CERT`, `DATABASE_SSL_KEY`, `DATABASE_SSL_DONT_VERIFY_SERVER_CERT` | TLS (skip-verify: non-production, PHP 8.2+) |
| `DATABASE_PERSISTENT_CONNECTION` | persistent PDO connections |
| `DATABASE_PROTOCOL_COMPRESSION` | MySQL protocol compression |

Long-running workers (FrankenPHP worker mode, consumers): reconnect with `facile-it/doctrine-mysql-come-back`.

## Environment Variables (Excerpt)

Source: `guides/hosting/configurations/shopware/environment-variables`.

| Variable | Default | Note |
|---|---|---|
| `APP_ENV` | `prod` | |
| `APP_SECRET` | — | ≥ 32 chars, per environment |
| `APP_URL` | — | Shopware must reach itself under this URL (app registration) |
| `APP_URL_CHECK_DISABLED` | `false` | hides the APP_URL warning in the admin |
| `APP_BUILD_DIR`, `APP_CACHE_DIR`, `APP_LOG_DIR` | `var/cache`, `var/cache`, `var/log` | |
| `BLUE_GREEN_DEPLOYMENT` | `0` | migrations compatible with old and new code |
| `COMPOSER_PLUGIN_LOADER` | — | load plugins from Composer |
| `ENABLE_SERVICES` | `auto` | Shopware services |
| `INSTANCE_ID` | — | |
| `LOCK_DSN` | `flock` | |
| `MAILER_DSN` | `null://localhost` | |
| `OPENSEARCH_URL`, `ADMIN_OPENSEARCH_URL` | — | |
| `SHOPWARE_ES_ENABLED`, `SHOPWARE_ES_INDEXING_ENABLED` | `0` | |
| `SHOPWARE_ES_INDEX_PREFIX`, `SHOPWARE_ES_THROW_EXCEPTION` | —, `1` | |
| `SHOPWARE_ADMIN_ES_ENABLED`, `SHOPWARE_ADMIN_ES_INDEX_PREFIX` | —, `sw-admin` | |
| `SHOPWARE_ADMINISTRATION_PATH_NAME` | `admin` | custom admin path |
| `SHOPWARE_DISABLE_UPDATE_CHECK` | — | |
| `SHOPWARE_HTTP_CACHE_ENABLED` | `1` | |
| `SHOPWARE_HTTP_DEFAULT_TTL` | `7200` | deprecated, removed in 6.8 |
| `REDIS_URL`, `REDIS_PREFIX` | — | |
| `FEATURE_ALL` | — | all feature flags (testing only) |

## Logging, Tracing, Profiling

Sources: `guides/hosting/configurations/observability/{logging,opentelemetry,profiling}`.

- `shopware.logger.error_code_log_levels`, `shopware.logger.exclude_exception`, `shopware.logger.exclude_events`,
  `shopware.logger.file_rotation_count` (default 30).
- Log sent mails and flow events: Monolog handler `business_event_handler_buffer` at level `info`.
- OpenTelemetry: `composer require shopware/opentelemetry`, then `OTEL_PHP_AUTOLOAD_ENABLED=true`,
  `OTEL_SERVICE_NAME=shopware`, `OTEL_TRACES_EXPORTER=otlp`, `OTEL_LOGS_EXPORTER=otlp`, `OTEL_METRICS_EXPORTER=otlp`,
  `OTEL_EXPORTER_OTLP_ENDPOINT=…`.
- Profiler backends: `shopware.profiler.integrations: [Symfony, Datadog, Tideways, OpenTelemetry]`; custom spans
  via `Shopware\Core\Profiling\Profiler::trace('name', fn () => …)`.

## Rate Limiter

Source: `guides/hosting/infrastructure/rate-limiter`. Configured under `shopware.api.rate_limiter.<name>`
(`enabled`, `policy`, `reset`, `limits`). Built-in limiters include `login`, `guest_login`, `oauth`,
`reset_password`, `user_recovery`, `contact_form`, `notification`, `newsletter_form`, `cart_add_line_item`
(policy `system_config`, key `core.cart.lineItemAddLimit`, default 0 = off), `revocation_request_form`,
`newsletter_unsubscribe_form`, `app_shop_verify`. Optional since 6.7.10: `login_user`, `login_client`,
`oauth_user`, `oauth_client` (per e-mail/username vs. per IP).

## Static System Config

Source: `guides/hosting/configurations/shopware/static-system-config`. Pin configuration values in files instead of
the database:

```yaml
shopware:
    system_config:
        default:
            core.listing.allowBuyInListing: true
        0188da12724970b9b4a708298259b171:      # sales channel id
            core.listing.allowBuyInListing: false
```

## Staging

Source: `guides/hosting/installation-updates/creating-a-staging-instance`.

1. Copy DB and files (anonymize: `shopware-cli project dump --clean --anonymize`).
2. `bin/console system:setup:staging` on the copy.
3. Tune in `config/packages/staging.yaml`:

```yaml
shopware:
    staging:
        mailing:
            disable_delivery: true
        storefront:
            show_banner: true
        administration:
            show_banner: true
        sales_channel:
            domain_rewrite:
                - type: equal          # or prefix / regex
                  match: 'https://shop.example.com'
                  replace: 'https://staging.example.com'
        elasticsearch:
            check_for_existence: true
```

- Plugins can hook in via `Shopware\Core\Maintenance\Staging\Event\SetupStagingEvent`.
- New `APP_URL` → Shopware asks for the shop ID strategy: on a copy use `app:shop-id:change reinstall-apps` (or
  `uninstall-apps`); **never `move-shop-permanently` on a copy** (it steals the live shop's app registrations).
- Protect staging (basic auth/IP), but Shopware must still reach itself under `APP_URL` — exclude `/api`.
- Deployment Helper: `deployment.staging.enabled: true` or `SHOPWARE_DEPLOYMENT_STAGING=1`.

## Deployment Helper Configuration

Sources: `guides/hosting/installation-updates/deployments/deployment-helper/{configuration,reference,environment,extensions,one-time-tasks}`.
File: `.config/shopware-project.yml` (also read by `shopware-cli`).

```yaml
deployment:
    hooks:
        pre: |
            echo "before everything"
        post: |
            %php.bin% bin/console cache:warmup
        pre-install: ''
        post-install: ''
        pre-update: ''
        post-update: ''
        post-extension-on-project-install: ''
    extension-management:
        enabled: true
        exclude: []                 # extensions DH must not touch
        force-update: []
        overrides:
            SomePlugin:
                state: inactive     # ignore | inactive | remove (keepUserData: true keeps data)
    one-time-tasks:
        - id: reindex-2026-12
          when: after               # before | after (default after)
          script: |
              %php.bin% bin/console dal:refresh:index --use-queue
    store:
        license-domain: 'example.com'
    staging:
        enabled: false
    maintenance:
        enabled: false
    cache:
        always_clear: false
    theme-compile:
        parallel: false
    opensearch:
        index-on-install: false
```

- Commands: `vendor/bin/shopware-deployment-helper run [--skip-theme-compile] [--skip-assets-install]`, `is-installed`
  (exit 0/1 guard), `one-time-task:list|mark <id>|unmark <id>`.
- Env: `INSTALL_LOCALE`, `INSTALL_CURRENCY`, `INSTALL_ADMIN_USERNAME`, `INSTALL_ADMIN_PASSWORD`, `INSTALL_ADMIN_EMAIL`
  (first install), `SHOPWARE_STORE_ACCOUNT_EMAIL`/`_PASSWORD` or `SHOPWARE_STORE_SHOP_SECRET`,
  `SHOPWARE_STORE_LICENSE_DOMAIN`, `SHOPWARE_DEPLOYMENT_TIMEOUT` (default 300 s), `SHOPWARE_DEPLOYMENT_STAGING`.
- Removing an extension takes **two deployments**: first `state: remove` (uninstall runs its own code), then
  `composer remove`. The order cannot be reversed.

## Building Without a Database

Source: `guides/hosting/installation-updates/deployments/build-w-o-db`.

- `bin/ci` uses the `ComposerPluginLoader`: `bin/ci bundle:dump` works without DB (admin/storefront builds in CI).
- Theme config without DB: `config_loader_id: Shopware\Storefront\Theme\ConfigLoader\StaticFileConfigLoader`.
- Cache directories differ by plugin hash between `bin/ci` and `bin/console` → use `cache:clear:all` in deployments.
- Recommended pipeline: `shopware-cli project ci .` in CI, Deployment Helper on the server.
