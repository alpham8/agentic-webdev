---
name: shopware-b2b
description: Use when building or migrating B2B features in Shopware 6 — choosing between the legacy B2B Suite and the B2B Components of the Commercial plugin, Commercial licensing and enabled bundles, employee management, quotes, order approval, individual pricing, quick order and shopping lists, organization units, customer-specific feature toggles in custom code, migrating B2B Suite data to B2B Components, Advanced Search and Subscriptions setup. Triggers on B2B Suite, CommercialB2BBundle, CustomerSpecificFeatureService, customerHasFeature, b2b:migrate:commercial, commercial:license:info, SHOPWARE_COMMERCIAL_ENABLED_BUNDLES.
---

# Shopware 6 — B2B (Suite and Components)

Source: <https://developer.shopware.com/docs/products/extensions/> (b2b-components, b2b-suite, b2b-suite-migration,
commercial, advanced-search, subscriptions). See the `shopware` skill for the map of Shopware skills.

## Suite or Components?

| | B2B Suite | **B2B Components** |
|---|---|---|
| Status | legacy — **not supported from Shopware 6.8** | current |
| Delivery | separate plugin (4.7.0+ for Shopware 6.5) | part of the **Commercial** plugin |
| New projects | no | yes |
| Existing Suite shops | migrate before 6.8 (see below) | — |

B2B Components: **Employee Management** (buyer platform for business partners), **Quote Management**, **Order
Approval**, **Individual Pricing** (since 6.7.8.0; needs Employee Management and Organization Unit), **Quick Order
and Shopping List**, **Organization Unit** (fine-grained access rights), **Digital Sales Composables** (composable
frontends for sales representatives).

## Commercial Plugin

- On installation it fetches the license key via the logged-in Shopware Account. Without a license it installs, but
  **all features are deactivated**. Check: `bin/console commercial:license:info`.
- Enable only the bundles you need (6.6.10.0+):

  ```dotenv
  SHOPWARE_COMMERCIAL_ENABLED_BUNDLES=CustomPricing,Subscription
  ```

## Customer-Specific Feature Toggles in Custom Code

Merchants switch B2B features per customer (Customer detail → "Customer-specific features"); B2B admins grant
employees access. Custom code must respect both.

- A custom B2B component extends `CommercialB2BBundle` and declares `'type' => self::TYPE_B2B` in
  `describeFeatures()`.
- Routes, controllers and API endpoints check the toggle first:

```php
use Shopware\Commercial\B2B\QuickOrder\Domain\CustomerSpecificFeature\CustomerSpecificFeatureService;

final class QuickOrderController
{
    public function __construct(
        private readonly CustomerSpecificFeatureService $customerSpecificFeatureService,
    ) {
    }

    #[Route(path: '/your/path', name: 'frontend.your.path', defaults: ['_loginRequired' => true], methods: ['GET'])]
    public function view(Request $request, SalesChannelContext $salesChannelContext): Response
    {
        if (!$this->customerSpecificFeatureService->isAllowed($salesChannelContext->getCustomerId(), 'QUICK_ORDER')) {
            throw CustomerSpecificFeatureException::notAllowed('QUICK_ORDER');
        }

        // ...
    }
}
```

> The docs sample injects `$customerSpecificFeatureService` but calls `$this->customerB2BFeatureService` — a typo.
> Use the injected property name.

- Twig: `{% if customerHasFeature('QUICK_ORDER') %}…{% endif %}` (single argument: the component's technical code).

## Migrating B2B Suite → B2B Components

Source: `products/extensions/b2b-suite-migration/` (execution, references).

**Prerequisites:** B2B Suite **≥ 4.9.3**, Commercial with the target components; budget migration needs Commercial
**≥ 7.6.0**; **back up the database** (the migration adds data to B2B Commercial); a **message queue worker must
run** — the command only dispatches, the work happens in the background.

```bash
bin/console b2b:migrate:validate                                   # check migration configuration
bin/console b2b:migrate:commercial                                 # all components
bin/console b2b:migrate:commercial quote_management shopping_list  # selected components
bin/console b2b:migrate:commercial --batch-size=100
bin/console b2b:migrate:progress --watch                           # status in real time
bin/console b2b:migrate:rollback [components…] [--force] [--batch-size=500]
```

- `employee_management` is a prerequisite and is **always migrated first**; rolling it back rolls back dependents.
- Batch size: default 100, `SHOPWARE_B2B_MIGRATION_BATCH_SIZE` in `.env` or `--batch-size`.
- State tables: `b2b_components_migration_state`, `b2b_components_migration_map`, `b2b_components_migration_errors`.
- Status "Complete with error": read `b2b_components_migration_errors`. One failed record marks its **whole batch**
  as failed — fix the cause, roll back, rerun.
- Rollback clears migrated target data; Suite source data stays.
- Role permissions are mapped (e.g. `budget_*` → `approval_rule.*`); check `references/role-permission-mapping`.
- Custom Suite extensions need their own migration handlers (`b2b-suite-migration/development/*`).

## Advanced Search

Part of Commercial **≥ 5.5.0**, licensed for the Evolve and Beyond plans, requires OpenSearch:

```dotenv
OPENSEARCH_URL=http://localhost:9200
ES_MULTILINGUAL_INDEX=1
SHOPWARE_ES_ENABLED=1
SHOPWARE_ES_INDEXING_ENABLED=1
SHOPWARE_ES_INDEX_PREFIX=sw
```

## Subscriptions

Commercial extension for recurring product deliveries and payments. Developer guides cover mixed vs. separate
checkout, template scoping and B2B employee integration: `products/extensions/subscriptions/guides/`. Read the
concept page first; merchant setup is in the user documentation (docs.shopware.com).
