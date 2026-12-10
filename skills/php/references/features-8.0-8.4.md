# PHP 8.0 – 8.4 Features: Examples

Load this file when you need the exact syntax of an established PHP 8 feature. `SKILL.md` lists them in a compact
table; PHP 8.5 and 8.6 features are explained there in full.

## Constructor Promotion (8.0)

```php
class Product
{
    public function __construct(
        public readonly string $name,
        public readonly int $price,
    ) {}
}
```

## Named Arguments (8.0)

```php
$response = new JsonResponse(
    data: ['status' => 'ok'],
    status: 201,
    headers: ['X-Custom' => 'value'],
);
```

## Match Expression (8.0)

```php
$label = match ($status) {
    Status::Active => 'Active',
    Status::Pending => 'Pending',
    Status::Inactive, Status::Archived => 'Inactive',
    default => throw new \UnexpectedValueException("Unknown status: {$status->value}"),
};
```

## Enums (8.1)

```php
enum Status: string
{
    case Active = 'active';
    case Inactive = 'inactive';
    case Pending = 'pending';

    public function label(): string
    {
        return match ($this) {
            self::Active => 'Active',
            self::Inactive => 'Inactive',
            self::Pending => 'Pending',
        };
    }

    public function isEditable(): bool
    {
        return $this !== self::Inactive;
    }
}

// Usage:
$status = Status::from('active');       // throws on invalid
$status = Status::tryFrom('unknown');   // returns null
$allCases = Status::cases();            // array of all cases
```

## Readonly Properties and Classes (8.1 / 8.2)

```php
// Readonly property
class Money
{
    public function __construct(
        public readonly int $amount,
        public readonly string $currency,
    ) {}
}

// Readonly class (8.2) -- all properties implicitly readonly
readonly class Coordinate
{
    public function __construct(
        public float $lat,
        public float $lng,
    ) {}
}
```

## Union, Intersection and DNF Types (8.0 – 8.2)

```php
// Union types (8.0)
function parse(string|int $value): string { /* ... */ }

// Intersection types (8.1)
function process(Countable&Iterator $collection): void { /* ... */ }

// DNF types (8.2)
function handle((Countable&Iterator)|null $collection): void { /* ... */ }

// true, false, null as standalone types (8.2)
function alwaysTrue(): true { return true; }
```

## Fibers (8.1)

```php
$fiber = new Fiber(function (): void {
    $value = Fiber::suspend('first');
    echo "Resumed with: {$value}\n";
    Fiber::suspend('second');
});

$first = $fiber->start();           // 'first'
$second = $fiber->resume('hello');  // 'second'
```

## Attributes (8.0)

```php
#[\Attribute(\Attribute::TARGET_METHOD)]
class Route
{
    public function __construct(
        public readonly string $path,
        public readonly string $method = 'GET',
    ) {}
}

class UserController
{
    #[Route('/users', method: 'GET')]
    public function list(): Response { /* ... */ }
}

// Read via Reflection:
$method = new \ReflectionMethod(UserController::class, 'list');
$attributes = $method->getAttributes(Route::class);
foreach ($attributes as $attr) {
    $route = $attr->newInstance();
}
```

## Typed Class Constants and `#[\Override]` (8.3)

```php
interface HasVersion
{
    const string VERSION = '1.0';
}

final class Package implements HasVersion
{
    const string VERSION = '2.0';

    #[\Override]
    public function __toString(): string   // compile error if nothing is overridden
    {
        return self::VERSION;
    }
}

json_validate($payload);   // bool, without decoding
```

## Property Hooks (8.4)

```php
class User
{
    public string $name {
        set(string $value) => trim($value);
    }

    public string $fullName {
        get => "{$this->firstName} {$this->lastName}";
    }
}
```

## Asymmetric Visibility (8.4)

```php
class Counter
{
    public private(set) int $count = 0;

    public function increment(): void
    {
        $this->count++;
    }
}
```

Since 8.5 asymmetric visibility also works on static properties.

## Other 8.4 Additions

```php
$name = new UserFactory()->create()->name;         // no extra parentheses around new

$admin = array_find($users, fn (User $u): bool => $u->isAdmin());
$hasAdmin = array_any($users, fn (User $u): bool => $u->isAdmin());
$allActive = array_all($users, fn (User $u): bool => $u->isActive());

#[\Deprecated(message: 'Use calculateTotal()', since: '2.0')]
function total(): int { /* ... */ }
```
