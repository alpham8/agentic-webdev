---
name: shopware-hosting
description: Use when setting up, reviewing or hardening the server and infrastructure of a self-hosted Shopware 6 shop — recommended stack and supported versions (PHP, MariaDB/MySQL, OpenSearch, Redis/Valkey, RabbitMQ, Caddy), php.ini limits, security best practices from the developer docs, admin users and integrations, runtime extension management, incident response after a hack, cluster and Redis setup, cache/session/lock/queue/cron configuration, S3 and CDN, performance switches, observability, staging instances, Deployment Helper, Fastly, Shopware PaaS and PaaS Native. Triggers on hosting requirements, "which PHP/DB for Shopware", shopware.yaml production config, Redis OOM, workers and cron, cache:clear vs cache:clear:http, server sizing, security hardening, compromised shop, shopware-deployment-helper, sw-paas, k8s-meta.
---

# Shopware 6 — Hosting and Operations

Based on the hosting section of the developer documentation (<https://developer.shopware.com/docs/guides/hosting/>,
reworked 2026). Version-specific limits: `shopware-versions`. Security Plugin: `shopware-security-plugin`. Updates:
`shopware-upgrade`.

| Need | Reference |
|---|---|
| `shopware.yaml` / env configuration: cluster, Redis, caches and cache commands, sessions, lock, number ranges, cart storage, performance switches, php.ini, workers and cron, S3/CDN, DB, env vars, logging/OpenTelemetry, rate limiter, static system config, staging, Deployment Helper keys | [references/config.md](references/config.md) |
| Shopware PaaS vs. PaaS Native, `k8s-meta`, `application.yaml`, secrets, build/deploy, updates, extension removal | [references/paas.md](references/paas.md) |

## Recommended Stack

| Component | Minimum | Recommended | Notes |
|---|---|---|---|
| PHP | 8.2 | **8.4** | `memory_limit ≥ 512M`, `max_execution_time ≥ 30`; extensions: ctype, curl, dom, fileinfo, gd, iconv, intl, mbstring, openssl, pcre, pdo_mysql, phar, simplexml, xml, **xmlreader**, zip, zlib (optional amqp); Composer 2.2+ |
| Database | MariaDB 10.11.6 / MySQL 8.0.22 | MariaDB 11.4 / MySQL 8.4 | no MySQL Innovation releases; `max_allowed_packet ≥ 32M` |
| Node / npm | 20 | 24 / npm 10 (6.7.17 storefront: npm ≥ 11.8) | build only, not needed at runtime if assets are built in CI |
| Search | OpenSearch 1 / Elasticsearch 7.8 | **OpenSearch 2.17** | admin search preview needs OpenSearch 2.12+ / ES 8.8+; OpenSearch 3 from 6.7.3.1 |
| Cache / sessions | Redis 7 | **Valkey 8** | eviction policy depends on what is stored (cache vs. sessions/locks) |
| Web server | any | **Caddy** | nginx/Apache work |
| Queue | Symfony Messenger transport | **RabbitMQ** | DB queue is the default — use a dedicated queue in production |

- CLI and FPM use **different `php.ini` files** — verify both (`php -i`, phpinfo via FPM).
- Run workers for `messenger:consume` and the scheduled tasks as services; do not rely on the admin worker in
  production.
- 6.8 raises the minimums to PHP 8.5, MySQL 8.4 / MariaDB 11.4.

## Security Best Practices

Source: <https://developer.shopware.com/docs/guides/hosting/installation-updates/security-best-practices/>

**Responsibility:** SaaS — Shopware patches everything. PaaS Native — Shopware runs the infrastructure (WAF on by
default), **you** update Shopware, plugins and Composer dependencies. Self-hosted — everything is yours.

1. **Run a supported version** (release calendar in `shopware-versions`); treat security releases as urgent (hours
   to days — automated attacks start days after publication).
2. **Security Plugin installed, active and current** on every shop incl. reachable staging/dev — even on a fully
   patched version. It does not extend end of life.
3. **PHP 8.4+** — its driver-specific PDO SQL parsers mitigate some SQL-injection parsing tricks.
4. **Disable runtime extension management in production:**

   ```yaml
   # config/packages/shopware.yaml (prod)
   shopware:
       deployment:
           runtime_extension_management: false
   ```

   Extensions are then installed and updated only via Composer and deployments; the Extension Manager is read-only
   (enforced on PaaS Native).
5. **Admin users:** one account per person, least privilege via roles, regular role reviews, prompt offboarding,
   minimum password length **≥ 15** (Settings → System → Users & Permissions).
6. **Integrations / API access:** one integration per external system and environment, a named owner each, keys in a
   secrets manager; revoke and regenerate exposed keys immediately.
7. **Secrets:** `APP_SECRET` (≥ 32 chars, signs Admin API JWTs since 6.7) per environment, never in Git. Rotating it
   logs out all admin users.
8. Protect staging/dev additionally (basic auth, IP allowlist) — it lowers the risk but replaces no update.

## Incident Response (Suspected Compromise)

Source: <https://developer.shopware.com/docs/guides/hosting/installation-updates/security-best-practices/incident-response.html>

1. **Get help and preserve evidence** — involve the hoster; snapshot disks, logs, DB before cleaning up.
2. **Investigate** entry point and impact (access logs, admin users and integrations, modified files, new plugins,
   scheduled tasks, payment/checkout templates).
3. **Remove attacker access and recover** — from a known-good state (Git + Composer), not by deleting single files.
4. **Rotate all secrets before reopening:** `APP_SECRET`, DB and Redis passwords, integration and API keys, payment
   provider credentials, admin passwords, SSH keys.
5. **Check legal obligations** (GDPR breach notification within 72 hours).
6. **Share findings with Shopware** (security contact) so others are protected.

Updating alone does not clean a compromised shop.

## Deployment Helper

`shopware/deployment-helper` (`vendor/bin/shopware-deployment-helper run`) installs or updates the shop idempotently
in deployments: system install/update, plugin install/update from `composer.json`, theme compile, one-time tasks.
Docs: <https://developer.shopware.com/docs/guides/hosting/installation-updates/deployments/deployment-helper/>
(configuration, environment, extensions, hosting integrations, one-time tasks, staging, store, troubleshooting).

- Auto-detects only Platform.sh/Upsun. On PaaS Native the CI/CD deploy step invokes it; with the Kubernetes
  operator it runs as a one-time job.
- Fastly: `composer require shopware/fastly-meta`, `FASTLY_API_TOKEN`, `FASTLY_SERVICE_ID` and a `config/fastly`
  directory in the project (automatic snippet deploy runs only if it exists); VCL snippets via
  `vendor/bin/shopware-deployment-helper fastly:snippet:list|deploy|remove`; opt out with
  `FASTLY_DISABLE_SNIPPET_UPDATE=1`.
- Unlike hand-written deploy scripts it also runs plugin updates — the most common gap (see `shopware-upgrade`).

## Further Hosting Guides (developer docs)

| Topic | Path under `guides/hosting/` |
|---|---|
| Staging instance from production | `installation-updates/creating-a-staging-instance` |
| Docker images, PHP upgrade as separate step | `installation-updates/docker` |
| DB connections in long-running runtimes | `infrastructure/database` |
| Performance tweaks | `performance/performance-tweaks` |
| APP_URL verification (shared `cache.app_url_verification` pool, protected staging, `APP_URL_CHECK_DISABLED`) | `installation-updates/creating-a-staging-instance`, `installation-updates/cluster-setup` |
| Price rule limits, product documents | `configurations/shopware/` |
| Reverse proxy / Varnish (XKey module required since 6.7) | `infrastructure/reverse-http-cache` |
