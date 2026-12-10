---
name: php
description: Use when writing PHP code - modern PHP 8 features up to 8.6 (partial function application, Time\Duration, clamp, SortDirection, readonly defaults, pipe operator, clone with, URI extension, NoDiscard), PHP 8.5/8.6 deprecations and upgrades, strict typing, enums, readonly, OOP patterns, PSR standards, security (file inclusion, SQL injection, XSS, CSRF, sessions, password hashing, file uploads). Triggers on .php files, composer.json, PHP classes, declare(strict_types=1).
---

# PHP

## Related Skills

| Need | Skill |
|------|-------|
| Symfony framework (built on PHP) | `symfony` |
| Symfony project scaffolding | `symfony-project-setup` |
| Shopware plugin development | `shopware` |
| DDEV for PHP projects | `ddev` |

---

## Overview

PHP is a general-purpose scripting language especially suited to server-side web development. This skill covers the language up to **PHP 8.6** (released 19 Nov 2026).

PHP has no LTS releases: every branch gets two years of active support plus two years of security fixes. Check the current state at https://www.php.net/supported-versions.php before choosing a target version.

| Branch | Active support until | Security fixes until |
|--------|---------------------|----------------------|
| 8.2 | 31 Dec 2024 | 31 Dec 2026 |
| 8.3 | 31 Dec 2025 | 31 Dec 2027 |
| 8.4 | 31 Dec 2026 | 31 Dec 2028 |
| 8.5 | 31 Dec 2027 | 31 Dec 2029 |
| 8.6 | 31 Dec 2028 | 31 Dec 2030 |

**Key principles:**
- `declare(strict_types=1);` in every file
- Type declarations on all parameters, return values, and properties
- Follow [PSR standards](https://www.php-fig.org/) wherever possible
- Security by default: validate input, escape output, parameterize queries

---

## PHP-FIG / PSR Standards

Framework-interoperable standards. Adopt wherever possible. Type against the PSR interface, not a concrete library.

**Coding style:**

| Standard | Purpose |
|----------|---------|
| **PSR-1** | Basic Coding Standard: class naming, file encoding, side effects |
| **PER Coding Style 3.1** | Extends, expands and replaces PSR-12. Adds rules for syntax PSR-12 (2019) never covered: enums, attributes, short closures, property hooks, the pipe operator, trailing commas in multi-line lists. Brace placement is unchanged from PSR-12 |
| **PSR-12** | Extended Coding Style. Still the reference most tools name; PER-CS is a compatible superset |

**Accepted interface PSRs:**

| PSR | Name | Interfaces | Package |
|-----|------|-----------|---------|
| **PSR-3** | Logger | `Psr\Log\LoggerInterface` | `psr/log` |
| **PSR-4** | Autoloading | Namespace to directory mapping (`App\Service\Mailer` → `src/Service/Mailer.php`) | Composer |
| **PSR-6** | Caching | `Psr\Cache\CacheItemPoolInterface` | `psr/cache` |
| **PSR-7** | HTTP Message | `Psr\Http\Message\RequestInterface`, `ResponseInterface`, `UriInterface` | `psr/http-message` |
| **PSR-11** | Container | `Psr\Container\ContainerInterface` | `psr/container` |
| **PSR-13** | Hypermedia Links | `Psr\Link\LinkInterface`, `LinkProviderInterface`, `Evolvable*` | `psr/link` |
| **PSR-14** | Event Dispatcher | `Psr\EventDispatcher\EventDispatcherInterface`, `ListenerProviderInterface` | `psr/event-dispatcher` |
| **PSR-15** | HTTP Handlers | `Psr\Http\Server\MiddlewareInterface`, `RequestHandlerInterface` | `psr/http-server-middleware` |
| **PSR-16** | Simple Cache | `Psr\SimpleCache\CacheInterface` | `psr/simple-cache` |
| **PSR-17** | HTTP Factories | `Psr\Http\Message\RequestFactoryInterface`, `ResponseFactoryInterface`, `StreamFactoryInterface`, `UriFactoryInterface`, … | `psr/http-factory` |
| **PSR-18** | HTTP Client | `Psr\Http\Client\ClientInterface` | `psr/http-client` |
| **PSR-20** | Clock | `Psr\Clock\ClockInterface` (`now(): DateTimeImmutable`) | `psr/clock` |

- **PSR-17 + PSR-18** together make HTTP code library-independent: build requests with the factories, send them with any client.
- **PSR-20** makes time testable: inject `ClockInterface` instead of calling `new \DateTimeImmutable()` in services. Symfony's `symfony/clock` implements it and ships `MockClock` for tests.
- **Drafts, do not rely on them yet:** PSR-5 (PHPDoc), PSR-19 (PHPDoc tags), PSR-21 (Internationalization), PSR-22 (Application Tracing). Deprecated: PSR-0, PSR-2. Abandoned: PSR-8, 9, 10.

### PSR-4 Autoloading (composer.json)

```json
{
    "autoload": {
        "psr-4": {
            "App\\": "src/"
        }
    }
}
```

`App\Service\OrderService` maps to `src/Service/OrderService.php`

---

## Modern PHP Features (8.0 - 8.6)

### Established Features (8.0 – 8.4)

Use them by default. Code examples: [references/features-8.0-8.4.md](references/features-8.0-8.4.md).

| Feature | Version | Syntax / use |
|---------|---------|--------------|
| Constructor promotion | 8.0 | `public function __construct(private readonly Repo $repo) {}` |
| Named arguments | 8.0 | `new JsonResponse(data: $d, status: 201)` |
| `match` | 8.0 | Strict comparison, no fall-through, `UnhandledMatchError` without `default` |
| Union types, `mixed`, `static` return | 8.0 | `string\|int` |
| Attributes | 8.0 | `#[Route('/users')]`, read via `ReflectionMethod::getAttributes()` |
| Nullsafe operator | 8.0 | `$order?->customer?->email` |
| Enums (pure and backed) | 8.1 | `enum Status: string { case Active = 'active'; }`, `from()`, `tryFrom()`, `cases()` |
| `readonly` properties | 8.1 | Write-once, only from inside the class |
| Intersection types, `never` | 8.1 | `Countable&Iterator`, `function fail(): never` |
| First-class callable syntax | 8.1 | `strlen(...)`, `$this->handle(...)` |
| `new` in initializers | 8.1 | `public function __construct(private Logger $log = new NullLogger())` |
| Fibers | 8.1 | Low-level coroutines for async libraries |
| `readonly` classes | 8.2 | All properties readonly |
| DNF types, `true`/`false`/`null` types | 8.2 | `(Countable&Iterator)\|null` |
| Typed class constants | 8.3 | `const string VERSION = '2.0';` |
| `#[\Override]` | 8.3 | Compile error if the method overrides nothing |
| `json_validate()` | 8.3 | Validate without decoding |
| Property hooks | 8.4 | `public string $name { set(string $v) => trim($v); }` |
| Asymmetric visibility | 8.4 | `public private(set) int $count` (static properties since 8.5) |
| `new` without parentheses | 8.4 | `new Factory()->create()` |
| `array_find()`, `array_any()`, `array_all()` | 8.4 | Search/test arrays with a callback |
| `#[\Deprecated]` | 8.4 | Deprecation notices for own functions, methods, class constants |


### Pipe Operator (8.5)

`|>` passes the left value as the single argument to the callable on the right. Chains read top to bottom instead of inside out.

```php
$slug = $title
    |> trim(...)
    |> (fn (string $s): string => str_replace(' ', '-', $s))
    |> strtolower(...);
```

- The right side must be a callable taking exactly one required argument. Use first-class callable syntax (`trim(...)`) or a closure.
- Arrow functions must be wrapped in parentheses.
- Prefer it for linear transformations. A chain with branching logic belongs in a named method.
- Since 8.6, partial function application replaces most of these closures: `|> str_replace(' ', '-', ?)`.

### Clone With (8.5)

`clone` is now a function and accepts properties to overwrite, including `readonly` ones. This makes "wither" methods on readonly classes a one-liner:

```php
final readonly class Money
{
    public function __construct(
        public int $amount,
        public string $currency,
    ) {
    }

    public function withAmount(int $amount): self
    {
        return clone($this, ['amount' => $amount]);
    }
}
```

The write follows normal visibility rules: a `public readonly` property is only writable from inside the class, so withers belong in the class itself.

### `#[\NoDiscard]` and `(void)` (8.5)

```php
#[\NoDiscard]
function reserveStock(Product $product, int $quantity): Reservation
{
    // ...
}

reserveStock($product, 2);           // Warning: return value should be used
$reservation = reserveStock($product, 2);
(void) reserveStock($product, 2);    // intentionally ignored, no warning
```

Use it on functions whose result carries the outcome (immutable withers, results that must be checked). Ignoring such a value is almost always a bug.

### Closures in Constant Expressions (8.5)

Static closures and first-class callables are allowed in attribute arguments, parameter and property defaults, and constants:

```php
final class PriceFormatter
{
    public function __construct(
        private readonly \Closure $format = static function (int $cents): string {
            return number_format($cents / 100, 2, ',', '.');
        },
    ) {
    }
}

final class CustomerInput
{
    #[Validate(static function (string $value): bool {
        return $value !== '';
    })]
    public string $name = '';
}
```

Casts are allowed in constant expressions as well (`const LIMIT = (int) 10.5;`).

### URI Extension (8.5)

Always available. It parses and modifies URIs by RFC 3986 (`Uri\Rfc3986\Uri`) or the WHATWG URL standard browsers use (`Uri\WhatWg\Url`). Prefer it over `parse_url()`, which is not standards-compliant and differs from browsers in edge cases. That gap is a classic source of SSRF and open-redirect bypasses.

```php
use Uri\Rfc3986\Uri;
use Uri\WhatWg\Url;

$uri = new Uri('https://example.com/shop?page=2');  // throws on invalid input
$uri->getHost();                                    // "example.com"
$next = $uri->withQuery('page=3');                  // immutable

$maybe = Uri::parse($input);                        // null instead of an exception

// Validate redirect targets the way a browser would resolve them
$target = new Url($redirectParam);
if ($target->getAsciiHost() !== 'example.com') {
    throw new InvalidRedirectException();
}
```

### Smaller Additions (8.5)

| Feature | Use |
|---------|-----|
| `array_first()`, `array_last()` | First/last value, `null` for an empty array |
| `#[\Override]` on properties | Fails if no parent property is overridden |
| `#[\Deprecated]` on traits and constants | Deprecation notice when used |
| Attributes on global `const` | `#[\Deprecated] const OLD = 1;` (not on `define()`) |
| `final` in constructor promotion | `public function __construct(final public string $id)` |
| `Closure::getCurrent()` | Recursion inside an anonymous function |
| `get_error_handler()`, `get_exception_handler()` | Read the active handler without replacing it |
| `#[\DelayedTargetValidation]` | Move invalid-target errors of core attributes from compile time to `newInstance()` |
| Fatal error backtraces | Fatal errors (e.g. max execution time) include a stack trace |
| `setcookie()` / `setrawcookie()` | New `partitioned` option (CHIPS) |
| `curl_share_init_persistent()` | DNS/connection cache shared across requests |
| `Dom\Element::getElementsByClassName()`, `insertAdjacentHTML()` | DOM API parity with browsers |
| `grapheme_levenshtein()` | Edit distance on user-perceived characters |

### Upgrading to 8.5

Deprecations with replacements and the new warnings: [references/upgrading.md](references/upgrading.md#84--85). Most likely to hit existing code: backtick operator, `null` as array key, `PDO::MYSQL_ATTR_*` constants, `curl_close()` and similar no-op `*_close()` calls, `zend_extension=opcache.so` in `php.ini`.

### Partial Function Application (8.6)

A call with placeholders does not run the function. It returns a `Closure` that takes the missing arguments.

```php
// "?" stands for exactly one argument (always required in the closure)
$isModern = version_compare(?, '8.6', '>=');
$modern = array_filter($versions, $isModern);

// Fix some arguments by name, leave one open
$formatEuro = number_format(?, decimals: 2, decimal_separator: ',', thousands_separator: '.');

// "..." stands for all remaining arguments, must be the last argument
$volumeOfWidth2 = volume(2, ...);

// Named placeholders work too
$retry = backoff(Duration::fromSeconds(1), Duration::fromMilliseconds(100), attempt: ?);
$retry($attempt);
```

It extends first-class callable syntax (`strlen(...)` is the case with no arguments given) and replaces most `fn ($x) => f($x, …)` wrappers, also in pipe chains.

### Readonly Property Defaults (8.6)

Readonly properties, also in readonly classes, may declare a default. The default counts as initialization: the constructor can no longer assign it.

```php
final readonly class SlugRule implements Rule
{
    public string $parser = SlugParser::class;
}
```

### `clamp()`, `SortDirection`, `Time\Duration` (8.6)

```php
use Time\Duration;

$quantity = clamp($quantity, 1, 99);                  // replaces max(1, min($quantity, 99))

final class QueryBuilder
{
    /** @var list<string> */
    private array $orderBy = [];

    public function orderBy(string $column, SortDirection $direction = SortDirection::Ascending): static
    {
        $this->orderBy[] = $column . ' ' . match ($direction) {
            SortDirection::Ascending => 'ASC',
            SortDirection::Descending => 'DESC',
        };

        return $this;
    }
}

$timeout = Duration::fromSeconds(1)->add(Duration::fromMilliseconds(500));
$timeout = clamp($timeout, Duration::fromSeconds(1), Duration::fromMinutes(1));  // comparable
time_nanosleep($timeout->seconds, $timeout->nanoseconds);
```

- `SortDirection` is the shared built-in enum. Accept it in public APIs instead of `'ASC'`/`SORT_DESC`/booleans or a custom enum.
- `Time\Duration` is a fixed length of elapsed time with nanosecond precision (timeouts, backoff, benchmarks). Unlike `DateInterval` it has no calendar units, so its length is unambiguous. Factories: `fromNanoseconds()` … `fromHours()`, `fromIso8601DurationString()`; arithmetic: `add()`, `sub()`, `multiplyBy()`, `divideBy()`, `negate()`, `absolute()`.
- `clamp()` works with any comparable values, including `Duration`.

### Smaller Additions (8.6)

| Feature | Use |
|---------|-----|
| `#[\Override]` on class constants and enum cases | Fails if no parent/interface constant exists |
| `__debugInfo()` on enums | Custom `var_dump()` output |
| Mutating objects in constants | `Config::DEFAULTS->timeout = 30;` |
| `Io\Poll\Context` | epoll/kqueue-based stream polling, foundation for ReactPHP/AMPHP |
| Stream errors API (`StreamException`, `stream_last_errors()`) | Structured errors instead of warnings |
| `Uri\Rfc3986\UriBuilder`, `Uri\WhatWg\UrlBuilder` | Build URIs from components |
| `mysqli::quote_string()` | Escape and quote, like `PDO::quote()` |
| `error_include_args` INI | Function arguments in error messages |
| JSON error location | `JsonException` messages say where the input is broken |
| `ZipArchive::openString()` | In-memory archives |
| `grapheme_strrev()`, `IntlNumberRangeFormatter` | Grapheme-safe reverse, number ranges |
| `pack()`/`unpack()` `<` `>` modifiers | Explicit endianness |

### Upgrading to 8.6

Deprecations with replacements and the behavior changes: [references/upgrading.md](references/upgrading.md#85--86). Most likely to hit existing code: `return` inside `finally`, `spl_object_hash()`, `mb_ereg*()`, `trim()` now also stripping form feed.

---

## Type System

### `declare(strict_types=1)`

**Always the first statement in every PHP file.**

```php
<?php

declare(strict_types=1);

function add(int $a, int $b): int
{
    return $a + $b;
}

add(1, 2);     // OK
add(1.5, 2);   // TypeError
```

### Type-Safe Comparisons

```php
// Always strict
$a === $b;   // strict
$a == $b;    // NEVER -- loose comparison hides bugs

// Never use empty() -- explicit checks instead
count($items) > 0;     // not !empty($items)
$name !== '';           // not !empty($name)
$count !== 0;           // not !empty($count)
$value === null;        // not empty($value)
```

---

## OOP Patterns

### Interfaces

```php
interface PaymentGateway
{
    public function charge(Money $amount, string $token): PaymentResult;
    public function refund(string $transactionId): PaymentResult;
}
```

### Final Classes (Value Objects, DTOs)

```php
final class EmailAddress
{
    public function __construct(
        public readonly string $value,
    ) {
        if (filter_var($value, FILTER_VALIDATE_EMAIL) === false) {
            throw new \InvalidArgumentException("Invalid email: {$value}");
        }
    }
}
```

### Late Static Binding

```php
abstract class BaseFactory
{
    public static function create(array $data): static
    {
        return new static($data); // static = calling class
    }
}
```

---

## Security

Code for every rule below (whitelist includes, PDO options, escaping per context, CSRF tokens, session ini,
password rehashing, upload checks, security headers): [references/security.md](references/security.md).

| Area | Rule |
|------|------|
| File inclusion | Never pass user input to `include`/`require`. Whitelist map or `realpath()` + prefix check. `allow_url_include = Off` |
| SQL | Prepared statements only, `PDO::ATTR_EMULATE_PREPARES => false`, `ERRMODE_EXCEPTION`. Whitelist table/column names |
| HTML output | `htmlspecialchars($v, ENT_QUOTES \| ENT_SUBSTITUTE, 'UTF-8')`; JS context: `json_encode()` with `JSON_HEX_*` flags |
| CSRF | `random_bytes(32)` token in the session, compare with `hash_equals()` |
| Sessions | `httponly`, `secure`, `samesite=Lax`, `use_strict_mode`; `session_regenerate_id(true)` after login |
| Passwords | `password_hash()` (`PASSWORD_DEFAULT` or `PASSWORD_ARGON2ID`), `password_verify()`, `password_needs_rehash()`. Never md5/sha* |
| Uploads | MIME via `finfo` (not the client header), extension whitelist, random file name, store outside the web root |
| Input | `filter_var()`/`filter_input()` with ranges, reject early |
| Randomness | `random_bytes()`, `random_int()`. Never `rand()`, `mt_rand()`, `uniqid()` for security |
| Headers | `nosniff`, `X-Frame-Options: DENY`, HSTS, `Referrer-Policy`, `Permissions-Policy` |

### Dangerous Functions

| Function | Risk | Alternative |
|----------|------|-------------|
| `unserialize()` | Object injection | `json_decode()` for untrusted data |
| `extract()` | Variable overwrite | Explicit assignment |
| `$$variable` | Variable variables | Array access |
| `system()`, `passthru()`, backticks | Command injection | `Symfony\Component\Process\Process` (backticks deprecated in 8.5) |
| `assert()` with string | Code execution | Boolean expressions only |

### OWASP Top 10 -- PHP Quick Reference

| Category | PHP Action |
|----------|-----------|
| Broken Access Control | Check authorization server-side on every request |
| Cryptographic Failures | `random_bytes()`, `sodium_*`, never `rand()` |
| Injection | PDO prepared statements, `htmlspecialchars()` |
| Insecure Design | Rate limit login/registration, server-side validation |
| Security Misconfiguration | `expose_php = Off`, `allow_url_include = Off`, `open_basedir` |
| Vulnerable Components | `composer audit`, pin versions |
| Authentication Failures | `password_hash()` / `password_verify()`, `hash_equals()` |
| Data Integrity | `hash_hmac()` for signatures, never `unserialize()` untrusted |
| Logging Failures | Log auth events, never log passwords/tokens |
| SSRF | Whitelist URLs, block private IP ranges, parse with `Uri\WhatWg\Url` (8.5+) |

---

## Error Handling

### Production Configuration

```ini
display_errors = Off
display_startup_errors = Off
log_errors = On
error_log = /var/log/php/error.log
error_reporting = E_ALL
expose_php = Off
```

### Exception Hierarchy

```php
class OrderNotFoundException extends \RuntimeException {}
class InsufficientStockException extends \DomainException {}

try {
    $order = $this->orderService->findOrFail($id);
} catch (OrderNotFoundException $e) {
    return new Response('Order not found', 404);
}
```

---

## Common Patterns

### Null Coalescing

```php
$name = $_GET['name'] ?? 'default';
$this->cache ??= new ArrayCache();
```

### Array Functions

```php
$active = array_filter($users, fn (User $u) => $u->isActive());
$names = array_map(fn (User $u) => $u->getName(), $users);
$total = array_reduce($items, fn (int $sum, Item $i) => $sum + $i->getPrice(), 0);
$latest = array_last($events);   // 8.5: null for an empty array
$first = array_first($events);   // 8.5
```

### String Functions

```php
str_starts_with($path, '/api/');
str_ends_with($file, '.php');
str_contains($text, 'keyword');
$msg = sprintf('User %s (ID: %d) logged in', $name, $id);
```

### Date and Time

```php
// Always DateTimeImmutable (not DateTime)
$now = new \DateTimeImmutable();
$tomorrow = $now->modify('+1 day');
$formatted = $now->format('Y-m-d H:i:s');
$date = \DateTimeImmutable::createFromFormat('d.m.Y', '19.04.2026');
```

---

## Composer

```bash
composer require vendor/package         # install
composer require --dev vendor/package   # dev dependency
composer update vendor/package          # update single
composer audit                          # check vulnerabilities
composer dump-autoload --optimize       # production autoloader
```

---

## Static Analysis

```bash
vendor/bin/phpstan analyse src/ --level=max
vendor/bin/php-cs-fixer fix src/
```

Native functions return `false` on error and fail silently. Use `thecodingmachine/safe` with its PHPStan rule so they
throw instead: setup, examples and Rector migration in [references/safe-php.md](references/safe-php.md).

---

## Common Gotchas

1. **Forget `declare(strict_types=1)`** -- PHP silently coerces types without it.
2. **`empty()` lies** -- `empty('0')` is `true`, `empty(0)` is `true`. Use explicit checks.
3. **`==` vs `===`** -- `0 == 'foo'` has surprising results. Always use `===`.
4. **`in_array` without strict** -- `in_array('0', [false])` is `true`. Always: `in_array($val, $arr, true)`.
5. **`json_encode` fails silently** -- Returns `false`. Use `JSON_THROW_ON_ERROR`.
6. **`DateTime` is mutable** -- `modify()` changes the original. Use `DateTimeImmutable`.
7. **Autoload case sensitivity** -- Linux is case-sensitive. `UserService.php` won't load as `Userservice`.
8. **`header()` after output** -- Headers before any output. Check for BOM, whitespace.
9. **Float comparison** -- Never `===` floats. Use `abs($a - $b) < PHP_FLOAT_EPSILON`.
10. **`str_replace` chain** -- Replaces in sequence, earlier results can be re-replaced. Use `strtr()`.
11. **`PDO::MYSQL_ATTR_*` in config (8.5)** -- Deprecated, also inside Doctrine `options:` in YAML (`!php/const PDO::MYSQL_ATTR_INIT_COMMAND`). Use `Pdo\Mysql::ATTR_INIT_COMMAND`, which exists since 8.4.
12. **`null` as array key (8.5)** -- `$map[null]` and `array_key_exists(null, …)` are deprecated. A nullable variable used as a key is usually a missing guard clause.
13. **`parse_url()` for security checks** -- Not standards-compliant; browsers may resolve the same string to another host. Since 8.5 use `Uri\WhatWg\Url` for redirect and SSRF checks.
14. **`return` in `finally` (8.6)** -- Deprecated because it discards the exception from `try`/`catch`. A failure disappears and the caller gets a normal value.
15. **`spl_object_hash()` as cache key (8.6)** -- Deprecated. Use `spl_object_id()` or a `WeakMap`, which also frees the entry when the object dies.

---

## Documentation References

| Resource | URL |
|----------|-----|
| Official Manual | https://www.php.net/manual/en/ |
| Migration 8.4 → 8.5 | https://www.php.net/manual/en/migration85.php |
| Migration 8.5 → 8.6 | https://www.php.net/manual/en/migration86.php |
| Supported Versions | https://www.php.net/supported-versions.php |
| PHP-FIG (PSR Standards) | https://www.php-fig.org/psr/ |
| PER Coding Style | https://www.php-fig.org/per/coding-style/ |
| Security Manual | https://www.php.net/manual/en/security.php |
| Packagist | https://packagist.org/ |
| PHP The Right Way | https://phptherightway.com/ |
| SymfonyCasts | https://symfonycasts.com/ |
| Affenformular (DE) | https://php-de.github.io/jumpto/affenformular/ |