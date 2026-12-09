---
name: shopware-migration-assistant
description: Use when migrating a Shopware 5 shop (or another source system) to Shopware 6 with the Migration Assistant, running repeated or delta migrations, resolving migration errors, debugging stuck migration runs or missing media, or extending a migration profile so data of a custom or third-party Shopware 5 plugin is migrated. Triggers on SwagMigrationAssistant, SwagMigrationConnector, migration profile, gateway local/api, premapping, DataSelection, DataSet, swag_migration_* tables, SWAG_MIGRATION_* log codes.
---

# Shopware 5 → 6: Migration Assistant

Source: <https://developer.shopware.com/docs/products/extensions/migration-assistant/> (concept and guides). The
user-facing documentation — including the list of **what migrates** and its limits — is on docs.shopware.com and
was not verified here. Shopware 5 background: `shopware5`. After the migration the shop is a normal Shopware 6
project (`shopware-upgrade`, `shopware-hosting`).

**What it is:** the Shopware 6 plugin `SwagMigrationAssistant`. It connects a Shopware 6 shop to a source system,
reads, converts and writes data, and can run **again** to update already migrated data. It is not a code migration:
plugins, themes and customisations are rebuilt for Shopware 6.

## Building Blocks

| Concept | Meaning |
|---|---|
| **Connection** | Profile + gateway + credentials for one source shop. Stores a **source fingerprint**; duplicates of the same source are blocked. |
| **Profile** | Source system and version, e.g. `Shopware55Profile` (`shopware55`). Only use profile names you see in your installation — the docs do not list all of them. |
| **Gateway** | How Shopware 6 talks to the source. `local` (`ShopwareLocalGateway`): direct database access; media copied from the source filesystem. `api` (`ShopwareApiGateway`): requires the Shopware 5 plugin **SwagMigrationConnector**; media downloaded over HTTP. |
| **DataSelection / DataSet** | What the user ticks in the admin, e.g. `ProductDataSelection` (position 100: media folders, attributes, products, properties, translations, cross-selling, main variants), `MediaDataSelection` (position 300). DataSets inside a selection run in a fixed order. |
| **Premapping** | User-defined mapping of source values that cannot be derived (e.g. salutations) to Shopware 6 entities; stored with the connection. |
| **Mapping** | Table `swag_migration_mapping`: old identifier → new UUID (+ checksum) per connection. Survives every run. |

## Run Procedure

1. Create or select a connection (profile + gateway), check it.
2. Choose DataSelections.
3. Fill in the premapping.
4. Start the run. States:
   `Fetching → ErrorResolution → Writing → MediaProcessing → Cleanup → Indexing → WaitingForApprove → Finished`
   (abort: `Aborting → Cleanup`, `Aborted`).
5. **Error resolution:** validation problems found during conversion are shown before writing; the user enters fixes
   (stored in `swag_migration_fix`), then resumes.
6. Approve the finished run.

- **Everything runs through the message queue — a worker must run** (`bin/console messenger:consume async`),
  otherwise the run hangs in its current state.
- Fetched data (`swag_migration_data`) is deleted after each finished or aborted run; the **mapping stays**.

## Repeated and Delta Migrations

- Because the mapping persists, a second run updates instead of duplicating.
- A **checksum** per main mapping lets converter and writer skip unchanged records — repeated runs (e.g. a final
  delta before go-live) are much faster.
- Recommended (not from the docs): full migration early → test and rebuild templates/plugins on Shopware 6 → final delta run during
  the switch.

## Media

- Converters queue media in `swag_migration_media_file`; flags `written` (entity written), `processed` (file
  imported), `process_failure` (failed).
- `local` gateway: `LocalMediaProcessor` copies files from the source path → the source files must be readable from
  the Shopware 6 host.
- `api` gateway: `HttpMediaDownloadService` downloads via HTTP → the source shop must be reachable, without blocking
  basic auth or IP filters.
- Missing images after a run: query `swag_migration_media_file` for `process_failure = 1` or `processed = 0`.

## Logs

- Every problem is a log entry with a code `SWAG_MIGRATION_*` (convention
  `SWAG_MIGRATION_{Category}{Description}{Outcome}Log`, e.g. `SWAG_MIGRATION_CONVERT_SOURCE_DATA_INCOMPLETE`).
- `isUserFixable()` marks entries the user can fix in the error resolution UI.

## Migrating Data of Shopware 5 Plugins

Data of custom or third-party SW5 plugins needs its own migration code in a **Shopware 6 plugin**:

| Piece | Purpose | Service tag |
|---|---|---|
| DataSet | entity to migrate | `shopware.migration.data_set` |
| DataSelection | selectable group in the admin | `shopware.migration.data_selection` |
| Reader (per gateway) | reads the source data | — |
| Converter | maps source structure to Shopware 6, creates mappings (set `mainMapping` for deltas) | — |
| Writer | writes converted data | `shopware.migration.writer` |
| Premapping reader | optional user-mapped values | `shopware.migration.pre_mapping_reader` |

- For the `api` gateway also extend **SwagMigrationConnector** on the Shopware 5 side.
- To change how core data is converted, decorate the existing converter instead of copying it.
- Guides: `guides/extending-a-shopware-migration-profile`, `guides/extending-the-migration-connector`,
  `guides/decorating-a-shopware-migration-assistant-converter`, `guides/creating-a-new-migration-profile` (other
  source systems).
- Register services in `services.php` (the guides show PHP configuration).
