# Upgrading PHP: Deprecations and Breaks

Load this file when raising a project's PHP version or fixing deprecation notices after an upgrade. Apply every
section between the current and the target version, in order: an 8.4 project moving to 8.6 needs both tables.

Official migration guides: https://www.php.net/manual/en/migration85.php and
https://www.php.net/manual/en/migration86.php

## 8.4 → 8.5

| Deprecated / changed | Use instead |
|----------------------|-------------|
| Backtick operator `` `ls` `` | `Symfony\Component\Process\Process` (or `shell_exec()` where unavoidable) |
| `(boolean)`, `(integer)`, `(double)`, `(binary)` | `(bool)`, `(int)`, `(float)`, `(string)` |
| `case X;` (semicolon) | `case X:` |
| `null` as array offset, `array_key_exists(null, …)` | `''` or an explicit key |
| `__sleep()` / `__wakeup()` (soft-deprecated) | `__serialize()` / `__unserialize()` |
| `__debugInfo()` returning `null` | Return `[]` |
| `$http_response_header` | `http_get_last_response_headers()` |
| `curl_close()`, `curl_share_close()`, `finfo_close()`, `xml_parser_free()`, `imagedestroy()` | Remove the call; objects are freed automatically |
| `PDO::MYSQL_ATTR_*`, `PDO::PGSQL_*`, `PDO::SQLITE_*`, … | `Pdo\Mysql::ATTR_*`, `Pdo\Pgsql::…`, `Pdo\Sqlite::…` |
| PDO `uri:` DSN scheme | Inline DSN |
| `ReflectionProperty::setAccessible()` and friends | Remove the call, it has no effect |
| `SplObjectStorage::attach()/detach()/contains()` | `offsetSet()`, `offsetUnset()`, `offsetExists()` |
| `chr()` outside 0–255, `ord()` with multi-byte strings | Validate the input first |
| `DATE_RFC7231`, `DateTimeInterface::RFC7231` | Explicit format string |
| `socket_set_timeout()` | `stream_set_timeout()` |
| `register_argc_argv` for web SAPIs | `register_argc_argv=0`, read `$_GET` |
| `intl.error_level` | `intl.use_exceptions=1` |

New warnings and breaks to check:

- Casting a float (or float-like string) that does not fit into `int` emits a warning, so does casting `NAN`.
- Destructuring a non-array value (other than `null`) with `[]` or `list()` emits a warning.
- `disable_classes` INI setting is removed.
- OPcache is always compiled in. `zend_extension=opcache.so` now emits a warning: remove it from `php.ini`.
- `class_alias()` can no longer use `array` or `callable` as alias names.

## 8.5 → 8.6

| Deprecated / changed | Use instead |
|----------------------|-------------|
| `return` inside `finally` | Return after the `try` block; the `finally` return silently swallows exceptions |
| Returning a value from `__construct()`/`__destruct()`, `yield` in them | Plain `return;` only |
| `spl_object_hash()` | `spl_object_id()`, or a `WeakMap` keyed by the object |
| `spl_classes()` | `ReflectionExtension::getClassNames()` |
| `mb_ereg*()`, `mb_split()` and other mbregex functions (removed in 9.0) | `preg_*()` with the `u` modifier |
| `is_double()`, `is_long()`, `is_integer()`, `doubleval()` | `is_float()`, `is_int()`, `floatval()` |
| `strcoll()`, `SORT_LOCALE_STRING` | `Collator` from intl |
| `metaphone()` | A dedicated phonetic library |
| Objects passed to `array_walk()`, `array_walk_recursive()`, `http_build_query()` | `get_object_vars()` first |
| `is_a()`/`is_subclass_of()` with a string and `allow_string: false` | Pass `allow_string: true` or an object |
| `?array` return type on `__debugInfo()` | `array` |
| `let`, `is` as class/function/constant names, `_` as constant name, `namespace` as class constant, function named `readonly` | Rename |
| Third argument of `define()` | Drop it |
| `mysqli_get_charset()` | No replacement |
| More than 16 filters in a `php://filter` URL | Set `filter.max_filter_count` if really needed |

Behavior changes to check:

- `trim()`, `ltrim()`, `rtrim()` also strip form feed (`\f`) by default.
- `array_filter()`, `array_change_key_case()`, `pathinfo()`, `scandir()` throw `ValueError` for invalid flags.
- `preg_grep()` returns `false` on a PCRE error instead of a partial array.
- `??` and `empty()` on magic properties skip `__get()` when `__isset()` already wrote the property.
- `base_convert()`, `bindec()`, `hexdec()`, `octdec()` raise a notice on imprecise conversion.
