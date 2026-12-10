# Safe PHP (thecodingmachine/safe)

Load this file when setting up static analysis for a project or when code ignores `false` returns of native functions.

PHP's standard library returns `false` on error for hundreds of functions (`file_get_contents`, `json_encode`,
`preg_match`, etc.). This is easy to miss and leads to silent failures.
[thecodingmachine/safe](https://github.com/thecodingmachine/safe) provides drop-in replacements that **throw
exceptions** instead.

```bash
composer require thecodingmachine/safe
composer require --dev thecodingmachine/phpstan-safe-rule
```

**PHPStan configuration** (`phpstan.neon`):
```yaml
includes:
    - vendor/thecodingmachine/phpstan-safe-rule/phpstan-safe-rule.neon
```

The PHPStan rule reports any usage of native PHP functions that have a Safe equivalent, enforcing the switch.

```php
// ❌ Bad — returns false on error, easy to miss
$content = file_get_contents('config.json');
$data = json_decode($content);

// ✅ Good — throws exceptions on error
use function Safe\file_get_contents;
use function Safe\json_decode;

$content = file_get_contents('config.json');  // throws FilesystemException
$data = json_decode($content);                // throws JsonException
```

Safe also provides `Safe\DateTimeImmutable` whose methods throw instead of returning `false`. For migrating existing
codebases, Safe ships a Rector config (`vendor/thecodingmachine/safe/rector-migrate.php`) that rewrites native calls
automatically.
