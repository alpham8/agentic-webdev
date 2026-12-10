# Service Container Details and Event Dispatcher

Load this file when wiring services beyond the defaults in `SKILL.md`: named autowiring, tags and autoconfigure,
decoration, compiler passes, event subscribers and listeners, kernel events.

## Service Container & Dependency Injection
### Autowiring & Named Autowiring

```php
// Constructor injection — autowired by type-hint
class OrderService
{
    public function __construct(
        private readonly ProductRepository $productRepository,
        private readonly LoggerInterface $logger,
    ) {}
}
```

When multiple implementations exist for an interface, use **named autowiring aliases**:

```yaml
services:
    App\Util\TransformerInterface $rot13Transformer: '@App\Util\Rot13Transformer'
    App\Util\TransformerInterface $uppercaseTransformer: '@App\Util\UppercaseTransformer'
```

Or use `#[Target]` attribute (Symfony 6.3+):

```php
use Symfony\Component\DependencyInjection\Attribute\Target;

class NotificationService
{
    public function __construct(
        #[Target('smsTransport')]
        private readonly TransportInterface $transport,
    ) {}
}
```

### Service Tags & Autoconfigure

```php
// Autoconfigure: classes implementing an interface get tagged automatically
// via #[AutoconfigureTag] on the interface:
use Symfony\Component\DependencyInjection\Attribute\AutoconfigureTag;

#[AutoconfigureTag('app.handler')]
interface HandlerInterface
{
    public function handle(mixed $data): void;
}
```

Common built-in tags:

| Tag | Purpose |
|-----|---------|
| `kernel.event_subscriber` | Auto-registered event subscriber |
| `kernel.event_listener` | Single event listener |
| `console.command` | Console command |
| `twig.extension` | Twig extension |
| `validator.constraint_validator` | Custom constraint validator |
| `serializer.normalizer` | Custom normalizer |
| `form.type` | Custom form type |
| `messenger.message_handler` | Message handler |

### Service Decoration

```php
// config/services.yaml
services:
    App\Service\DecoratedMailer:
        decorates: App\Service\Mailer
        arguments: ['@.inner']
```

```php
// With PHP attributes (Symfony 6.1+):
use Symfony\Component\DependencyInjection\Attribute\AsDecorator;
use Symfony\Component\DependencyInjection\Attribute\AutowireDecorated;

#[AsDecorator(decorates: Mailer::class)]
class DecoratedMailer implements MailerInterface
{
    public function __construct(
        #[AutowireDecorated]
        private readonly MailerInterface $inner,
    ) {}

    public function send(Email $email): void
    {
        // add logic before/after
        $this->inner->send($email);
    }
}
```

### Compiler Passes

For advanced container manipulation at compile time:

```php
use Symfony\Component\DependencyInjection\Compiler\CompilerPassInterface;
use Symfony\Component\DependencyInjection\ContainerBuilder;
use Symfony\Component\DependencyInjection\Reference;

class HandlerCompilerPass implements CompilerPassInterface
{
    public function process(ContainerBuilder $container): void
    {
        if (!$container->has(HandlerRegistry::class)) {
            return;
        }

        $definition = $container->findDefinition(HandlerRegistry::class);
        $taggedServices = $container->findTaggedServiceIds('app.handler');

        foreach ($taggedServices as $id => $tags) {
            $definition->addMethodCall('addHandler', [new Reference($id)]);
        }
    }
}
```

---

## Event Dispatcher

### Event Subscriber (preferred)

```php
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;

class LocaleSubscriber implements EventSubscriberInterface
{
    public static function getSubscribedEvents(): array
    {
        return [
            KernelEvents::REQUEST => [['onKernelRequest', 20]],
        ];
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        $request = $event->getRequest();
        $request->setLocale($request->query->get('_locale', 'en'));
    }
}
```

### Event Listener (with attribute, Symfony 6.2+)

```php
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;

#[AsEventListener(event: ExceptionEvent::class, priority: 10)]
class ExceptionListener
{
    public function __invoke(ExceptionEvent $event): void
    {
        $exception = $event->getThrowable();
        // handle exception
    }
}
```

### Kernel Events (request lifecycle)

| Event | Constant | When |
|-------|----------|------|
| `kernel.request` | `KernelEvents::REQUEST` | Before controller is resolved |
| `kernel.controller` | `KernelEvents::CONTROLLER` | After controller is resolved, before execution |
| `kernel.controller_arguments` | `KernelEvents::CONTROLLER_ARGUMENTS` | After controller arguments resolved |
| `kernel.view` | `KernelEvents::VIEW` | When controller returns non-Response |
| `kernel.response` | `KernelEvents::RESPONSE` | After Response is created |
| `kernel.finish_request` | `KernelEvents::FINISH_REQUEST` | After response sent to client |
| `kernel.terminate` | `KernelEvents::TERMINATE` | After response sent (for heavy cleanup) |
| `kernel.exception` | `KernelEvents::EXCEPTION` | On uncaught exception |

### Custom Events

```php
use Symfony\Contracts\EventDispatcher\Event;

class OrderPlacedEvent extends Event
{
    public function __construct(
        public readonly Order $order,
    ) {}
}

// Dispatch:
$this->eventDispatcher->dispatch(new OrderPlacedEvent($order));
```

---

