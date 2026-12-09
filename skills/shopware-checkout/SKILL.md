---
name: shopware-checkout
description: Use when extending the Shopware 6 cart and checkout in a plugin — cart data collectors and processors, custom line item types, cart validators and errors, tax providers, product price calculation, payment handlers (AbstractPaymentHandler since 6.7, refunds, recurring), payment method technicalName and lifecycle, order and transaction state machine transitions, document types and renderers (Document System v2, HTML documents), cart locking and HTTP 409 "cart is locked", or the 6.8 checkout feature flags. Triggers on CartProcessorInterface, CartDataCollectorInterface, LineItemFactoryInterface, CartValidatorInterface, AbstractTaxProvider, AbstractPaymentHandler, PaymentHandlerType, StateMachineRegistry, DOCUMENT_GENERATION_REWORK.
---

# Shopware 6 — Cart, Checkout, Payment, Orders, Documents

See the `shopware` skill for the map of Shopware skills; DI basics in `shopware-services`. All examples use
`src/Resources/config/services.php` — XML service configuration is deprecated and removed in 6.8.
Docs: <https://developer.shopware.com/docs/guides/plugins/plugins/checkout/>

## Cart: Collectors and Processors

| Part | Interface | Tag | Job |
|---|---|---|---|
| Collector | `Shopware\Core\Checkout\Cart\CartDataCollectorInterface::collect()` | `shopware.cart.collector` | Fetch data (DB, API) and put it into `CartDataCollection` |
| Processor | `Shopware\Core\Checkout\Cart\CartProcessorInterface::process()` | `shopware.cart.processor` | Change the cart using collected data |

- **Never query data in `process()`** — it runs many times per request. Load everything in `collect()` and read it
  with `$data->get('uniqueKey')`.
- Change only `$toCalculate`, never `$original`.
- Order is controlled by the tag `priority` (higher runs first). The `DeliveryProcessor` builds deliveries at
  **-5000**; a processor that needs deliveries registers below it:

```php
// src/Resources/config/services.php
return static function (ContainerConfigurator $configurator): void {
    $services = $configurator->services();

    $services->set(WarehouseCollector::class)
        ->tag('shopware.cart.collector', ['priority' => 4500]);
    $services->set(WarehouseProcessor::class)
        ->tag('shopware.cart.processor', ['priority' => 4500]);
    $services->set(DeliveryPayloadProcessor::class)
        ->tag('shopware.cart.processor', ['priority' => -5100]);
};
```

**Payloads on deliveries and transactions (6.7.17+):** `$delivery->setPayloadValue('key', $value)` in a processor
below -5000. The order stores it, but deliveries and the transaction are rebuilt on every calculation — keep source
data on line items or a cart extension and write the payload in every run. The transaction is created after all
processors; set its payload in the payment handler's `validate()`.

## Line Items, Validators, Prices, Taxes

- **Add items:** `LineItemFactoryRegistry::create(['type' => LineItem::PRODUCT_LINE_ITEM_TYPE, 'referencedId' => $id,
  'quantity' => 5], $context)` then `CartService::add($cart, $lineItem, $context)`.
- **Own line item type:** implement `LineItemFactoryHandler\LineItemFactoryInterface` (`supports()`, `create()`,
  `update()`), tag `shopware.cart.line_item.factory`.
- **Validator:** `CartValidatorInterface::validate(Cart, ErrorCollection, SalesChannelContext)`, tag
  `shopware.cart.validator`. Add an error class extending `Shopware\Core\Checkout\Cart\Error\Error`
  (`getId()`, `getMessageKey()`, `getLevel()` e.g. `self::LEVEL_ERROR`, `blockOrder()`, `getParameters()`) and a
  snippet for the message
  key. Add one error per cause, not one per line item.
- **Product prices:** decorate `AbstractProductPriceCalculator` (`calculate(iterable $products, …)`, call
  `getDecorated()->calculate()`), or set the price of a line item in a processor.
- **Tax provider (6.5+):** extend `Shopware\Core\Checkout\Cart\TaxProvider\AbstractTaxProvider::provide()` returning
  `TaxProviderResult`, tag `shopware.tax.provider`, and create a `tax_provider` row (`identifier` = class name,
  `priority`, `availability_rule_id`) in a migration or `install()`.

## Payment Handlers (6.7)

Since 6.7.0.0 there is **one** base class: `Shopware\Core\Checkout\Payment\Cart\PaymentHandler\AbstractPaymentHandler`.
It replaces the old sync/async/prepared/refund/recurring interfaces. Tag: **`shopware.payment.method`** (without the
tag Shopware does not see the handler).

```php
final class ExamplePaymentHandler extends AbstractPaymentHandler
{
    public function supports(PaymentHandlerType $type, string $paymentMethodId, Context $context): bool
    {
        return $type === PaymentHandlerType::REFUND;   // or RECURRING; return false if neither
    }

    public function validate(Cart $cart, RequestDataBag $dataBag, SalesChannelContext $context): ?Struct
    {
        // optional: prepared payments — check token, throw PaymentException::validatePreparedPaymentInterrupted()
        return null;
    }

    public function pay(Request $request, PaymentTransactionStruct $transaction, Context $context, ?Struct $validateStruct): ?RedirectResponse
    {
        // synchronous: do the work, return null
        // asynchronous: return new RedirectResponse($providerUrl)
        return null;
    }

    public function finalize(Request $request, PaymentTransactionStruct $transaction, Context $context): void
    {
        // called after the redirect back; customer cancelled → throw PaymentException::customerCanceled(...)
    }
}
```

| Case | What to implement |
|---|---|
| Synchronous | `pay()` returns `null`; no `finalize()` logic |
| Asynchronous (redirect) | `pay()` returns `RedirectResponse`, `finalize()` evaluates the return |
| Prepared (token before order) | `validate()` checks the token, `pay()` captures |
| Refund | `supports()` true for `PaymentHandlerType::REFUND`, `refund(RefundPaymentTransactionStruct, Context)`; finish with `OrderTransactionCaptureRefundStateHandler::complete()` |
| Recurring | `supports()` true for `PaymentHandlerType::RECURRING`, `recurring()` |

- Failures: throw the core domain exceptions (`PaymentException::asyncProcessInterrupted()`,
  `::customerCanceled()`, `::refundInterrupted()`); Shopware sets the transaction or refund to `failed`. Own errors
  follow the same pattern: a `<Plugin>Exception extends HttpException` with static factories.
- **Payment method:** created in `install()` with `handlerIdentifier`, `pluginId` and a **`technicalName`
  (required since 6.7)**, e.g. `swag_example-example_payment`.
- **Lifecycle:** on `deactivate()` and `uninstall()` only set the method **inactive** — never delete it, orders
  reference it. Reactivate in `activate()`.
- 6.8 flag `REPEATED_PAYMENT_FINALIZE`: `finalize` may be called again with the same token without repeating the
  payment processing.

## Orders and the State Machine

```php
$this->stateMachineRegistry->transition(new Transition(
    OrderTransactionDefinition::ENTITY_NAME,   // 'order', 'order_delivery', 'order_transaction'
    $transactionId,
    'paid',                                    // transition action, e.g. process, cancel, ship, paid
    'stateId'
), $context);
```

- Inject `Shopware\Core\System\StateMachine\StateMachineRegistry`; the state machine computes the resulting state
  from the current state and the action. `bin/console state-machine:dump order.state | dot -Tpng > order.png` shows
  the graph.
- Forcing (recovery tooling only): `$context->addState(SetOrderStateAction::FORCE_TRANSITION)` before, remove it
  right after.
- React to order changes via `OrderEvents::ORDER_WRITTEN_EVENT` (`EntityWrittenEvent`) or state-machine events.

## Cart Locking (6.7.1+)

`CartItemAddRoute`, `CartItemUpdateRoute`, `CartItemRemoveRoute`, `CartDeleteRoute` and `CartOrderRoute` run through
the internal `CartLocker`: key `cart-lock<token>`, 5 s TTL, **non-blocking** — a concurrent request gets
`CartException::cartLocked()` (HTTP 409 in the Store API) instead of waiting. Not covered: `CartService::recalculate()`
and `CartLoadRoute`. Configure a shared lock store (`LOCK_DSN`, default `flock`) on multi-node setups. Concept:
`concepts/commerce/checkout-concept/cart-concurrency`.

## Documents

| System | Status | Extend via |
|---|---|---|
| Legacy (v1) | deprecated, removed in **6.9** | legacy guides (`checkout/documents/legacy/`) |
| **Document System v2** | experimental behind **`DOCUMENT_GENERATION_REWORK`** in 6.7, **default in 6.8**, flag and v1 removed in 6.9 | tags below |

**v2 building blocks** (all `readonly` classes):

| Part | Base class | Tag |
|---|---|---|
| Document type | `AbstractDocumentType` (`getTechnicalName()`, `getSupportedFormats()`) | `shopware.document_v2.type` |
| Data provider | `AbstractDocumentDataProvider` (`supports()`, `enrichOrderCriteria()`, `provideRenderingData()` → `AbstractRenderData`) | `shopware.document_v2.provider` |
| Format renderer | `AbstractDocumentRenderer` (`getFormat()`, `getDependencies()`, `renderToString()`) | `shopware.document_v2.renderer` (first per format wins, ordered by tag priority) |

Template: `src/Resources/views/documents/<technical_name>.html.twig` extending `@Framework/documents/base.html.twig`;
public properties of the render data appear as `config` in Twig. ZUGFeRD formats need
`views/documents/zugferd/<name>.xml.twig`. A new type also needs its number range.

**HTML documents (accessibility):** Shopware offers HTML next to PDF for invoice, delivery note, credit note and
cancellation invoice; extensions with own document types must provide the HTML variant themselves (ADR
2024-12-19).

Migration plan v1 → v2 (ADR 2026-08-05): v2 reads v1 data, never the reverse; v1 APIs stay public until 6.9 —
port custom types, providers and template overrides before then.

## 6.8 Checkout Behaviour Flags

Test on 6.7 with `V6_8_0_0=1` (see `shopware-upgrade`):

| Flag | Effect |
|---|---|
| `PROPORTIONAL_CART_TAXES` | percentage prices and split quantities use calculated taxes proportionally |
| `DELETE_CART_AFTER_ORDER_CREATION` | cart is deleted before order-placed events are dispatched |
| `DEFERRED_CART_ERRORS` | errors from context creation are kept until later cart processing |
| `SHIPPING_PRICE_RANGE_CURRENCY_CONVERSION` | currency conversion when matching price-based shipping ranges |
| `REPEATED_PAYMENT_FINALIZE` | repeated `finalize` with the same token is allowed |
| `PERMANENT_AUTOMATIC_PROMOTIONS` | automatic promotions without code cannot be removed |
| `PROMOTION_REDEMPTION_OPTIMIZATION` | deprecated per-customer redemption counter dropped |
| `DOCUMENT_GENERATION_REWORK` | Document System v2 |

Rules per delivery (`DeliveryRuleScope`) are also 6.8 behaviour — see `shopware-flow-rules`.
