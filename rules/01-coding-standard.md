## 1) Coding Standard: PER Coding Style Across All Languages

[PER Coding Style 3.1](https://www.php-fig.org/per/coding-style/) is the **universal style reference**. It extends, expands and replaces [PSR-12](https://www.php-fig.org/psr/psr-12/) and also covers syntax PSR-12 predates (enums, attributes, property hooks, short closures, the pipe operator). Code that follows PER-CS is PSR-12 compatible, and tools configured for PSR-12 remain valid. Where it is PHP-specific, apply its intent to every other language consistently.

| Rule | Value |
|---|---|
| Indentation | 4 spaces — no tabs |
| Max line length | 120 characters |
| Line endings | LF (Unix) |
| Encoding | UTF-8 without BOM |
| File ending | Single newline at end of file |
| Trailing whitespace | Never |
| Imports / includes | Ordered, no unused entries |
| Braces | Consistent, readable — no brace gymnastics |
| Operators / keywords | Consistent whitespace around them |
| One action per line | No clever dense one-liners |

If a language's tooling cannot reproduce PER-CS brace placement exactly, enforce the closest consistent equivalent and **prioritize readability and consistency**.

### Brace Placement in JavaScript / TypeScript (PER-CS Intent)

Opening braces for **classes, methods, and functions** go on their **own line** — matching PHP PER-CS (and PSR-12) brace placement. Control structures (`if`, `for`, `while`, etc.) keep the opening brace on the same line.

```typescript
// ❌ Bad — opening brace on same line as function/class declaration
class UserService {
    public getUser(id: number): User {
        if (id <= 0) {
            throw new Error('Invalid ID');
        }

        return this.repository.find(id);
    }
}

// ✅ Good — opening brace on own line for class, method, function
class UserService
{
    public getUser(id: number): User
    {
        if (id <= 0) {
            throw new Error('Invalid ID');
        }

        return this.repository.find(id);
    }
}
```

This applies to all standalone function declarations, class declarations, and method definitions. Arrow functions and callbacks are exempt — they follow standard JS/TS conventions.

### HTML / Twig: Attributes Always on One Line (Non-Negotiable)

**All attributes of an HTML or Twig element must be written on a single line**, regardless of how many attributes there are or how long the resulting line becomes. This is an explicit **exception to the 120-character rule**.

Splitting attributes across multiple lines breaks whitespace-removal tools in HTML/Twig templates (e.g. Shopware's HTML minifier).

```twig
{# ❌ Bad — attributes split across lines, breaks whitespace removers #}
<input
    type="text"
    name="search"
    class="form-control"
    placeholder="Suchen…"
    aria-label="Suchen">

{# ✅ Good — all attributes on one line, even if it exceeds 120 chars #}
<input type="text" name="search" class="form-control" placeholder="Suchen…" aria-label="Suchen">
```

This applies to all HTML, Twig, and template files. The 120-character limit does **not** apply to HTML element lines.

### PHP: `declare(strict_types=1)` on Its Own Line (PER-CS)

Per the PER-CS file header rules (unchanged from PSR-12), the opening `<?php` tag stands alone on its own line, followed by a blank line, then the `declare(strict_types=1);` statement alone on its own line, followed by a blank line before the namespace declaration. Never combine `<?php` and `declare(strict_types=1);` on the same line.

```php
// ❌ Bad — combined on one line
<?php declare(strict_types=1);

namespace Vendor\Package;

// ✅ Good — each on its own line, blank line separated
<?php

declare(strict_types=1);

namespace Vendor\Package;
```

This applies to every new or edited PHP file.