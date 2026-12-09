---
name: shopware-dal
description: Use when querying or writing Shopware 6 data through the Data Abstraction Layer — repositories, criteria, associations, filters, aggregations, partial loading, large-set iteration, custom entities (EntityDefinition or PHP attributes), migrations, EntityExtension, custom fields (custom-fields.xml), write validation and write events. Triggers on EntityRepository, Criteria, addFields, RepositoryIterator, EntityDefinition, #[Entity], MigrationStep, custom field sets, PreWriteValidationEvent, extending core entities.
---

# Shopware 6 — Data Abstraction Layer

PHP conventions come from `rules/`, not from this skill. See the `shopware` skill for the map of Shopware skills.
Docs: <https://developer.shopware.com/docs/guides/plugins/plugins/framework/data-handling/>.

## Repositories

The DAL replaces direct ORM/SQL. Use repositories in Store API routes, page loaders, Admin API code and for **every
write**; plain SQL only for read-heavy internals where the DAL is a bottleneck. Repository service IDs follow
`<entity_name>.repository`.

```php
// src/Resources/config/services.php
$services->set(ProductService::class)
    ->args([service('product.repository')]);
```

> DI examples use `services.php`. Plugin XML service/route/package configuration is deprecated in 6.7 and removed in
> 6.8 — see `shopware-services`.

## Reading Data

```php
$criteria = new Criteria();
$criteria->addFilter(new EqualsFilter('active', true));
$criteria->addFilter(new RangeFilter('price', ['gte' => 10]));
$criteria->addAssociation('manufacturer');
$criteria->addSorting(new FieldSorting('name', FieldSorting::ASCENDING));
$criteria->setLimit(25)->setOffset(0);
$criteria->setTitle('swag-example::product-export');   // tags the SQL with a comment for profiling

$result = $this->productRepository->search($criteria, $context);
$entity = $result->first();

$ids = $this->productRepository->searchIds($criteria, $context);   // IDs only

$criteria->addPostFilter(new EqualsFilter('name', 'Foo'));          // filters result, not aggregations

$criteria->addAggregation(new AvgAggregation('avg-rating', 'productReviews.points'));
$rating = $this->productRepository->search($criteria, $context)->getAggregations()->get('avg-rating');
```

| Need | Use | Note |
|---|---|---|
| Only some columns | `$criteria->addFields(['productNumber', 'stock'])` | returns `PartialEntity` (read via `get()`) in a generic collection; dispatches `<entity>.partial_loaded`, **not** `<entity>.loaded` |
| Typed entity minus heavy fields | `$criteria->excludeFields([...])` | cannot be combined with `addFields()` (exception) |
| Shape API output only | `setIncludes()` / `setExcludes()` | does not change what is loaded |
| Large sets (exports, batch jobs) | `new RepositoryIterator($repository, $context, $criteria)` | pages through results; sorts by auto-increment if available |
| Display values | `entity.translated.field` | value after language inheritance (e.g. AT → DE); plain field = stored value of this language only (for editing) |

- `autoload: true` on associations is deprecated — add associations explicitly.
- Never call `->first()` expecting aggregations; read them from `getAggregations()`.

## Writing Data

```php
$this->repository->create([['id' => Uuid::randomHex(), 'name' => 'New']], $context);
$this->repository->update([['id' => $id, 'name' => 'Updated']], $context);
$this->repository->delete([['id' => $id]], $context);
$this->repository->upsert([['id' => $knownId, 'name' => 'Upserted']], $context);   // without id: always creates
```

- **ManyToMany:** never update the mapping entity's repository directly — write through the owning entity.
- **Validating writes:** subscribe to `PreWriteValidationEvent`; from 6.7.17 inject `WriteOutcome` and use
  `resultingRows()` / `touchedRows()` to validate the records **as they will be after the write** (instead of
  re-reading partial command payloads).
- **Before/after storage:** `EntityWriteEvent` / `EntityDeleteEvent` run before a batch is written and accept
  success/error callbacks.
- **`<entity>.written` events run in system scope** (`Context::SYSTEM_SCOPE`, marker
  `Context::SYSTEM_SCOPE_DAL_WRITE_EVENT`, source preserved): follow-up writes in listeners no longer need the API
  user's ACL. Listeners that must respect user permissions call `$context->isAllowed(...)` themselves.

## Custom Entity — Attributes (6.6.3+)

The compact way for new entities: one class, no separate definition/collection required.

```php
use Shopware\Core\Framework\DataAbstractionLayer\Attribute\Entity as EntityAttribute;
use Shopware\Core\Framework\DataAbstractionLayer\Attribute\Field;
use Shopware\Core\Framework\DataAbstractionLayer\Attribute\FieldType;
use Shopware\Core\Framework\DataAbstractionLayer\Attribute\PrimaryKey;
use Shopware\Core\Framework\DataAbstractionLayer\Entity;

#[EntityAttribute('swag_example', collectionClass: ExampleCollection::class)]
class ExampleEntity extends Entity
{
    #[PrimaryKey]
    #[Field(type: FieldType::UUID, api: true)]
    public string $id;

    #[Field(type: FieldType::STRING, api: true)]
    public string $name;
}
```

```php
$services->set(ExampleEntity::class)->tag('shopware.entity');
```

- Generates `swag_example.definition` and `swag_example.repository`.
- Fields are **not API-exposed by default** — set `api: true` (or `api: [AdminApiSource::class]`).
- Associations and more: `#[ForeignKey]`, `#[ManyToOne]`, `#[OneToMany]`, `#[ManyToMany]`, `#[OneToOne]`,
  `#[Translations]`, `#[CustomFields]`, `#[Serialized]`, `#[AutoIncrement]`, `#[State]`, `#[Required]`
  (<https://developer.shopware.com/docs/guides/plugins/plugins/framework/data-handling/entities-via-attributes.html>).
- The table still comes from a migration (`bin/console dal:migration:create --bundle=SwagExample --entities=swag_example`).

## Custom Entity — Definition Classes

`EntityDefinition` + `Entity` + `EntityCollection` + migration + service tag.

```php
class ExampleDefinition extends EntityDefinition
{
    public const ENTITY_NAME = 'swag_example';

    public function getEntityName(): string { return self::ENTITY_NAME; }
    public function getEntityClass(): string { return ExampleEntity::class; }
    public function getCollectionClass(): string { return ExampleCollection::class; }

    protected function defineFields(): FieldCollection
    {
        return new FieldCollection([
            (new IdField('id', 'id'))->addFlags(new Required(), new PrimaryKey(), new ApiAware()),
            (new StringField('name', 'name'))->addFlags(new ApiAware()),
            (new BoolField('active', 'active'))->addFlags(new ApiAware()),
            new CustomFields(),
            new CreatedAtField(),
            new UpdatedAtField(),
        ]);
    }
}
```

```php
class ExampleEntity extends Entity
{
    use EntityIdTrait;
    use EntityCustomFieldsTrait;

    protected ?string $name = null;
    protected ?bool $active = null;

    public function getName(): ?string { return $this->name; }
    public function setName(?string $name): void { $this->name = $name; }
}
```

```php
/** @extends EntityCollection<ExampleEntity> */
class ExampleCollection extends EntityCollection
{
    protected function getExpectedClass(): string { return ExampleEntity::class; }
}
```

```php
$services->set(ExampleDefinition::class)
    ->tag('shopware.entity.definition', ['entity' => 'swag_example']);
```

> **Entity and Struct properties must be at least `protected` and must not be `readonly`** — the DAL hydrates them
> after construction. This is a deliberate exception to the repository's readonly-by-default rule (`rules/03`); it
> applies to every class extending `Struct`.

## Migrations

```php
class Migration1611664789Example extends MigrationStep
{
    public function getCreationTimestamp(): int { return 1611664789; }

    public function update(Connection $connection): void
    {
        $connection->executeStatement(<<<SQL
            CREATE TABLE IF NOT EXISTS `swag_example` (
                `id` BINARY(16) NOT NULL,
                `name` VARCHAR(255) COLLATE utf8mb4_unicode_ci,
                `active` TINYINT(1),
                `custom_fields` JSON NULL,
                `created_at` DATETIME(3) NOT NULL,
                `updated_at` DATETIME(3),
                PRIMARY KEY (`id`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        SQL);
    }
}
```

Generate: `bin/console database:create-migration -p SwagExample --name ExampleDescription`. Run a plugin's migrations:
`bin/console database:migrate SwagExample --all` (`database:migrate --all` alone covers only core).

| Rule | Why |
|---|---|
| **Never change a released migration** | it already ran on customer systems |
| **Must be re-runnable** — `CREATE TABLE IF NOT EXISTS`, `MigrationStep::dropColumnIfExists()`, `AddColumnTrait::columnExists()` | `ALTER TABLE` has no `IF EXISTS`; reinstall after uninstall re-runs migrations |
| **No rollback, no `updateDestructive()` for plugins** — plugin install/update never run it | drop tables in `uninstall()` instead, and only if `!$context->keepUserData()` |
| Do not trust IDs or data on customer systems | look rows up by technical name, not hardcoded IDs |
| Do not overwrite customised data (`WHERE updated_at IS NULL`) | merchants may have changed defaults |
| < 10 seconds locally | long migrations block updates and deployments |
| No default languages — never assume English or German exists; use `ImportTranslationsTrait` | merchants choose any default language |
| Foreign keys to versioned tables include `version_id` | required by MySQL 8.4 (6.8 minimum) |

Guidelines: <https://developer.shopware.com/docs/resources/guidelines/code/core/database-migations.html>.

## Custom Fields

Custom fields store scalar values in the entity's JSON `customFields`. For associations use an EntityExtension.

**Declarative (6.7.13+, preferred):** `src/Resources/config/custom-fields.xml` — synced on install/update, removed on
uninstall without keepUserData.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<custom-fields xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
               xsi:noNamespaceSchemaLocation="https://raw.githubusercontent.com/shopware/shopware/trunk/src/Core/System/CustomField/Schema/custom-fields-1.0.xsd">
    <custom-field-set>
        <name>swag_example_set</name>
        <label>Example Set</label>
        <label lang="de-DE">Beispiel-Set</label>
        <related-entities>
            <product/>
        </related-entities>
        <fields>
            <int name="swag_example_weight">
                <label>Weight</label>
                <position>1</position>
            </int>
        </fields>
    </custom-field-set>
</custom-fields>
```

**Imperative** (only for sets created at runtime): `custom_field_set.repository->create([...])` with
`CustomFieldTypes::*` (`TEXT`, `TEXTAREA`, `INT`, `FLOAT`, `BOOL`, `DATETIME`, `COLOR`, `MEDIA`, `SELECT`,
`ENTITY_SELECT`, `HTML`, `PRICE`). Remove those yourself on uninstall.

- Names are global — **vendor-prefix** set and field names.
- Custom fields are **not searchable by default** (6.7.6+); set `includeInSearch: true` on the field to make it
  available in search configurations.

## EntityExtension — Version Compatibility

| Version | Abstract method |
|---|---|
| 6.4 / 6.5 | `getDefinitionClass(): string` → FQCN, e.g. `CategoryDefinition::class` |
| 6.6 | both (`getDefinitionClass()` deprecated) |
| 6.7 | `getEntityName(): string` → entity name, e.g. `'category'` |

Cross-version plugin: implement both. Bulk variant for many extensions: `BulkEntityExtension` (6.6.10+, tag
`shopware.bulk.entity.extension`). Custom indexers: `EntityIndexer`, tag `shopware.entity_indexer`.
