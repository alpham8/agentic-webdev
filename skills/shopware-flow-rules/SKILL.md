---
name: shopware-flow-rules
description: Use when adding Flow Builder actions or triggers, or Rule Builder conditions, to a Shopware 6 plugin — FlowAction, StorableFlow, *Aware interfaces, FlowStorer, ScalarValuesAware, BusinessEventCollector, transactional flow actions, flows running after the business process, custom Rule classes, rule scopes (CheckoutRuleScope, CartRuleScope, DeliveryRuleScope), RuleConfig, registering conditions in the Administration, product.type vs product.states rules, or when a core rule class turned @internal. Triggers on flow.action, shopware.rule.definition, IsFlowEventAware, FLOW_EXECUTION_AFTER_BUSINESS_PROCESS, ruleConditionDataProviderService.
---

# Shopware 6 — Flow Builder Actions/Triggers and Rule Builder Conditions

See the `shopware` skill for the map of Shopware skills. DI examples use `services.php` (XML is removed in 6.8).
Docs: <https://developer.shopware.com/docs/guides/plugins/plugins/framework/flow/>,
<https://developer.shopware.com/docs/guides/plugins/plugins/framework/rule/add-custom-rules.html>,
concepts: `concepts/framework/flow-concept`, `concepts/framework/rule-system/`.

## Flow Builder Concept

Trigger (event) → conditions (rules) → actions. Since 6.5 actions receive a **`StorableFlow`**, not the original
event. Data travels through **storers**: each `*Aware` interface has a `FlowStorer` that `store()`s IDs/scalars
from the event and `restore()`s entities later. Flow data is persisted only for **delayed** flows; instant flows
restore within the same request.

### Custom Trigger (Event)

```php
final class ExampleEvent extends Event implements CustomerAware, FlowEventAware
{
    public const EVENT_NAME = 'swag.example.event';

    public function __construct(private readonly Context $context, private readonly CustomerEntity $customer) {}

    public function getName(): string { return self::EVENT_NAME; }
    public function getCustomerId(): string { return $this->customer->getId(); }
    public function getContext(): Context { return $this->context; }

    public static function getAvailableData(): EventDataCollection
    {
        return (new EventDataCollection())
            ->add('customer', new EntityType(CustomerDefinition::class));
    }
}
```

- Base interfaces: `FlowEventAware` (required), `MailAware`, `OrderAware`, `CustomerAware`, `UserAware`,
  `SalesChannelAware`, and many more (`Shopware\Core\Content\Flow\Dispatching\Aware\*`, each with a matching
  `Storer\*Storer`).
- **Simple values:** implement `ScalarValuesAware::getValues()` (`['url' => $url]`) instead of writing an own
  storer — stored and restored one to one.
- Own data that needs loading: an own `XyzAware` interface (mark it `#[IsFlowEventAware]`) plus a class extending
  `FlowStorer` with `store(FlowEventAware $event, array $stored): array` and `restore(StorableFlow $storable): void`.
- Make the trigger visible in the Administration: subscribe to `BusinessEventCollectorEvent::NAME` and add the event
  via `BusinessEventCollector::define(ExampleEvent::class)`; add snippets under `sw-flow`.

### Custom Action

```php
final class CreateTagAction extends FlowAction implements TransactionalAction
{
    public function __construct(private readonly EntityRepository $tagRepository) {}

    public static function getName(): string
    {
        return 'action.create.tag';
    }

    /** @return list<class-string> */
    public function requirements(): array
    {
        return [TagAware::class];                 // only offered for triggers implementing these
    }

    public function handleFlow(StorableFlow $flow): void
    {
        if (!$flow->hasStore(TagAware::TAG_ID)) {
            return;
        }
        $config = $flow->getConfig();             // values the merchant configured
        // ... use $flow->getStore(...) / $flow->getData(...)
    }
}
```

```php
$services->set(CreateTagAction::class)
    ->args([service('tag.repository')])
    ->tag('flow.action', ['priority' => 600, 'key' => 'action.create.tag']);
```

- The Administration lists the action from `/api/_info/flow-actions.json`; it still needs an admin part (constant,
  snippets, modal/config component) — see the action guide.
- **`TransactionalAction`** (marker interface, no methods): the dispatcher wraps the action in a DB transaction; an
  exception rolls it back and is logged. Force a rollback by throwing.

### Flows Run After the Business Process (6.8)

Behind **`FLOW_EXECUTION_AFTER_BUSINESS_PROCESS`** (default in 6.8): flows are queued in memory and executed after
the unit of work — `KernelEvents::TERMINATE` (web), `WorkerMessageHandledEvent` (queue), `ConsoleEvents::TERMINATE`
(CLI). Actions must not assume they run synchronously inside the triggering request (e.g. no response
manipulation, no expectation that the order write is still open). ADR 2025-01-31.

## Rule Builder Conditions

```php
final class FirstMondayOfTheMonthRule extends Rule
{
    public const RULE_NAME = 'first_monday';

    protected bool $isFirstMondayOfTheMonth = false;    // config value, set by the merchant

    public function getName(): string
    {
        return self::RULE_NAME;
    }

    public function match(RuleScope $scope): bool
    {
        $now = new \DateTimeImmutable();
        $isFirstMonday = (int) $now->format('j') <= 7 && $now->format('N') === '1';

        return $isFirstMonday === $this->isFirstMondayOfTheMonth;
    }

    public function getConstraints(): array
    {
        return ['isFirstMondayOfTheMonth' => [new NotNull(), new Type('bool')]];
    }

    public function getConfig(): RuleConfig
    {
        return (new RuleConfig())->booleanField('isFirstMondayOfTheMonth');
    }
}
```

```php
$services->set(FirstMondayOfTheMonthRule::class)->tag('shopware.rule.definition');
```

- **Never run database queries or other slow work in `match()`** — rules are evaluated constantly. Use only what
  the scope provides; prepare data elsewhere (cart collector, context).
- `getConstraints()` validates the stored config; `getConfig()` with `RuleConfig` lets the Administration render
  the generic `sw-condition-generic` component — no custom admin component needed.
- Register the condition in the Administration:

  ```js
  Shopware.Application.addServiceProviderDecorator('ruleConditionDataProviderService', (ruleConditionService) => {
      ruleConditionService.addCondition('first_monday', {
          component: 'swag-first-monday',      // own component; with getConfig() the generic one renders
          label: 'Is first monday of the month',
          scopes: ['global'],
          group: 'days_of_the_month',          // optional
      });
      return ruleConditionService;
  });
  ```

### Rule Scopes

| Scope | Provides |
|---|---|
| `CheckoutRuleScope` | `SalesChannelContext` (customer, sales channel, currency …) |
| `CartRuleScope` | + current cart |
| `DeliveryRuleScope` (6.8) | + one cart delivery; extends `CartRuleScope` |
| `FlowRuleScope` | checkout information + the related order |

Container rules (AND/OR, `allLineItemsContainer`, `deliveryContainer`) combine conditions and can hand a narrower
scope to their children. Matched rule IDs: `SalesChannelContext::getRuleIds()`.

**Rules per delivery (6.8, testable with `V6_8_0_0=1`):** shipping rules are evaluated per cart delivery in a
`DeliveryRuleScope`. A rule that reads the shipping location or method must branch:

```php
$location = $scope instanceof DeliveryRuleScope
    ? $scope->getDelivery()->getLocation()
    : $scope->getSalesChannelContext()->getShippingLocation();
```

### Core Rule Classes Are @internal

Since ADR 2025-01-29 nearly all core rule classes are `@internal` — do not extend or reuse them, **write an own
`Rule` class**. Public exceptions: `LineItemOfTypeRule`, `LineItemProductStatesRule`, `PromotionCodeOfTypeRule`,
`ZipCodeRule`, `BillingZipCodeRule`, `ShippingZipCodeRule`.

### product.type Replaces product.states

`product.states` is deprecated in favour of **`product.type`** (`physical` default, `digital`; more via
`%shopware.product.allowed_types%` / `ProductTypeRegistry`). Rule: **`LineItemProductTypeRule`** replaces
`LineItemProductStatesRule`; order line items carry `payload.product_type`; `StatesUpdater` and its events
(`ProductStatesBeforeChangeEvent`, `ProductStatesChangedEvent`) are deprecated (ADR 2025-11-14).
