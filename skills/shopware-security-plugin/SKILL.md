---
name: shopware-security-plugin
description: Use when installing, updating or rolling out the Shopware 6 Security Plugin (SwagPlatformSecurity, store.shopware.com/swagplatformsecurity) in Composer-based shops, reacting to a Shopware security notice or critical security release mail, deciding whether a shop needs the plugin, or handling composer audit advisories for shopware/core (GHSA) that the plugin mitigates. Triggers on "Security Plugin", "Sicherheitsplugin", "Security Plugin Update", SwagPlatformSecurity.
---

# Shopware 6 Security Plugin in Composer Projects

> Related skills: `shopware-deployment` (Store as Composer repository, plugin layout) · `shopware-ddev` (running the
> commands in DDEV) · `shopware-versions` (which Shopware branch a shop runs).

The plugin backports security fixes for Shopware's own code. Since 26.10.2026 Shopware recommends keeping it
installed, active and up to date in **every** self-hosted shop, even on a fully updated Shopware. This includes
reachable development and staging shops: they run the same code base, have admin accounts and are targets of
automated attacks shortly after an advisory is published. Basic auth lowers the risk but does not replace the fix.

Official documentation:
<https://developer.shopware.com/docs/guides/hosting/installation-updates/security-best-practices/security-plugin.html>

## Versions

| Plugin | Shopware |
|---|---|
| 4.x | 6.7 |
| 3.x | 6.6 |
| 2.x | 6.5 (fixes until 28.02.2027) |
| 1.x | 6.4, no longer maintained |

Changelog in the Store: <https://store.shopware.com/de/swag136939272659f/shopware-6-sicherheits-plugin.html>. Each fix
applies only to affected Shopware versions and stays inactive otherwise.

## First Installation (Composer)

Prerequisite: the shop's license domain has access to the (free) plugin, and `auth.json` holds the token for
`packages.shopware.com`. Check with `composer show -a store.shopware.com/swagplatformsecurity`.

```bash
composer require "store.shopware.com/swagplatformsecurity:^4.0"   # branch matching the Shopware version
bin/console plugin:refresh
bin/console plugin:install --activate SwagPlatformSecurity
bin/console cache:clear
```

- In DDEV: `ddev composer …` and `ddev exec bin/console …`.
- A new dependency is its own commit (`chore(deps): …`); follow the project's dependency rules.
- **Deployments that only run `plugin:refresh` and `plugin:update:all`** do not install new plugins. After the first
  deployment containing the plugin, install and activate it **once on every target system**
  (`bin/console plugin:install --activate SwagPlatformSecurity` via SSH, or Administration > Extensions), then
  `bin/console cache:clear`.

## Updating on a Security Release

Target: hours to a few days, not the next maintenance window. Shopware observes automated attacks a few days after
publication.

```bash
composer update store.shopware.com/swagplatformsecurity    # targeted, never a blanket composer update
git add composer.lock && git commit -m "chore(deps): update security plugin to <version>"
bin/console plugin:update SwagPlatformSecurity && bin/console cache:clear   # locally, then check the shop
```

- Deploy to staging/dev first, then production. Make sure the deployment runs `plugin:update` (or
  `plugin:update:all`) and clears the cache.
- Open storefront and administration after every update — plugin releases have broken shops before (6.5: HTTP 500
  after 2.0.25 on 12.11.2026, fixed by 2.0.26 the same day).
- A plugin update does not update Composer dependencies. Run `composer audit` afterwards and update only the reported
  packages (`composer update <package> --with-all-dependencies`). The plugin never covers Symfony, Twig etc.

## There Is No Auto-Update

- The plugin does not update itself; new fixes only arrive with a new plugin version.
- For Composer plugins under `vendor/` the core blocks download and update in the administration (`ExtensionLoader`
  `allowUpdate`, `ExtensionDownloader`). Never additionally fetch a plugin into `custom/plugins/` via the
  administration.
- Only the repository step can be automated: a scheduled CI job or Renovate with a Store token proposing
  `composer update store.shopware.com/swagplatformsecurity` as a merge request.
- `shopware.deployment.runtime_extension_management: false` locks extension management in the administration
  entirely (PaaS Native does this). Then `plugin:install` works via CLI only.

## Disabling Fixes, composer audit

- Individual fixes can be switched off under Settings > Extensions > Security Plugin (admin password required), e.g.
  on conflict with a customisation. Stored in the database, applies to all nodes. Temporary measure only.
- `composer audit` also reports advisories the plugin closes. Ignore them in `composer.json` under
  `config.policy.advisories.ignore-id` with a reason, and only while the fix is active. **Maintain this in the
  repository only**: the one-click button on the plugin page writes to the server's `composer.json`, which the next
  deployment overwrites.
- The plugin page's dependency check sends package names and versions to packagist.org.

## When Shopware Issues a Security Notice

1. List affected shops and their Shopware branch (`composer show shopware/core`).
2. Determine the plugin version from the Store changelog; check its compatibility range.
3. Update each project as above — staging first, then production.
4. Check whether the advisory requires a Shopware update instead of a plugin fix (the advisory says so).
5. Suspected compromise: updating alone is not enough — involve the hoster and whoever operates the shop.
