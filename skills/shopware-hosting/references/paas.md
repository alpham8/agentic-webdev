# Shopware PaaS and PaaS Native

Source: <https://developer.shopware.com/docs/products/paas/>.

| | Shopware PaaS (legacy) | **PaaS Native** |
|---|---|---|
| Base | generic PaaS (Platform.sh/Upsun-style), multi-cloud | Shopware-only, AWS + Kubernetes, managed by Shopware |
| Setup | `composer req shopware/paas-meta` (Flex template `.platform/*`) | `composer require shopware/k8s-meta --ignore-platform-reqs` |
| CLI | `shopware` CLI, deploy via `git push shopware` | `sw-paas` |
| Queue | RabbitMQ (needs `ext-amqp`) | platform-managed |
| Force rebuild | variable `REBUILD_DATE` (`shopware variable:create … env:REBUILD_DATE`) | `sw-paas application build create` |

## PaaS Native — Codebase Preparation

- `shopware/k8s-meta` **^1.0 for 6.6, ^2.0 for 6.7** (Composer picks it from the installed core).
- Its Flex recipe creates `config/packages/operator.yaml`: S3 storage, Redis, `cluster_setup: true`,
  `runtime_extension_management: false`, admin worker off, Monolog JSON to stderr. Files in `config/packages/prod/`
  add production behaviour. Override values with your own file in `config/packages/prod/`.
- Containers are **stateless**: no writes to the local filesystem; extensions must support S3-compatible storage
  (otherwise they cannot be used).
- Extensions only via Composer. The in-admin extension store needs `SwagExtensionStore` installed via Composer.

## `application.yaml`

Source: `products/paas/shopware/fundamentals/application-yaml`.

```yaml
app:
    php:
        version: "8.4"            # 8.2 | 8.3 | 8.4 | 8.5
        extensions: []
    environment_variables:
        - name: MY_RUNTIME_VAR
          value: foo
          scope: RUN              # RUN | BUILD
    build:
        context: ".."             # monorepos
services:
    mysql:
        version: "8.4"            # 8.0 | 8.4 — no downgrade from 8.4
        maintenance_window: "Sun:03:00-Sun:03:30"   # UTC, ≥ 30 min, not overlapping backup 01:00–02:00 UTC
    opensearch:
        enabled: true
    blackfire:
        enabled: false            # Blackfire and Tideways are mutually exclusive; a profiler suppresses OTel tracing
    tideways:
        enabled: false
```

Apply changes with `sw-paas application update`.

## Environment and Secrets

- Priority (low → high): `.env` → `application.yaml` → vault secrets.
- `sw-paas vault create --type env|buildenv|ssh|file`; `buildenv` is available during the build, `env` only at
  runtime.
- Store and private packages: `sw-paas vault create --type buildenv --key SHOPWARE_PACKAGES_TOKEN`, and
  `--key COMPOSER_AUTH` for other repositories.

## Build vs. Deploy

- `sw-paas application build create` (nothing goes live) → `sw-paas application deploy create` (deploy a chosen
  build); `sw-paas application update [--commit-sha <sha>]` does both.
- Rolling updates are zero-downtime **only without migrations**. Migrations are forward-only; rollback = redeploy an
  earlier build, which does not undo migrations.
- Recovering from a failed deployment is **not self-service** — the PaaS infrastructure team has to help.
- The Deployment Helper runs in the deploy step (configure `.config/shopware-project.yml` as usual).

## Updating Shopware on PaaS Native

Source: `products/paas/shopware/guides/update-shopware`.

1. `sw-paas snapshot create` and wait until it is done.
2. Update `shopware/core` in `composer.json`, `composer update --no-scripts`, `composer recipes:update`, commit.
3. `sw-paas exec --new` → `bin/console system:update:prepare` **before** deploying.
4. `sw-paas application update`; watch with `sw-paas app deploy list` / `sw-paas app deploy get`.
5. `sw-paas exec --new` → `bin/console system:update:finish`.

Skipping step 3 or 5 leaves a half-finished update without an obvious error.

## Removing an Extension

Two deployments, in this order:

1. `state: remove` for the extension in `.shopware-project.yml` (`keepUserData: true` keeps data), push,
   `sw-paas application update`, verify with `bin/console plugin:list`.
2. `composer remove <vendor>/<plugin>`, delete the override entry, push, deploy again.

Reversing the order leaves a registered extension without code and orphaned data.

## Operations

- Snapshots: `sw-paas snapshot create|list|restore --snapshot-id <id>|download-url`.
- Database access: `sw-paas open service --service database --port 3306`.
- OpenSearch: after enabling and deploying, **run the indexing yourself** — the deploy succeeds with an empty index.
- The platform runs the scheduler every 5 minutes. Cron jobs are declared in `application.yaml` and must be enabled
  separately: deploy → `sw-paas application cronjob update --id <id> --enable` → deploy again.
- Migration of an existing shop (outline): prepare codebase → empty deployment → import DB via the tunnel → import
  media via Admin or API (no `s3 sync` into the bucket) → `bin/console dal:refresh:index --use-queue` → verify.
  Plan and measure the media import first.

## Known Issues

- `exec` and `open service` use mTLS tunnels that fail behind NAT — on VMs/WSL use network mode `Host` or `Mirrored`.
- Messenger rejects messages > 256 KB (6.7); plugins dispatching large messages fail.
- Plugins without S3 support cannot be used.
