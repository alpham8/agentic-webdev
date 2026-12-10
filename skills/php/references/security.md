# PHP Security: Implementation Details

Load this file when writing or reviewing code that handles file paths, database queries, HTML output, forms,
sessions, passwords, uploads or external input. The rules and the OWASP overview are in `SKILL.md`; this file holds
the code.

## Secure File Inclusion (LFI/RFI Prevention)

**Never pass user input to `include` / `require`.**

```php
// DANGEROUS -- Local File Inclusion
include $_GET['page'] . '.php';

// SAFE -- whitelist approach
$allowed = [
    'dashboard' => 'pages/dashboard.php',
    'profile' => 'pages/profile.php',
];
$page = $allowed[$_GET['page']] ?? 'pages/404.php';
include $page;

// SAFE -- realpath validation
$base = realpath(__DIR__ . '/templates');
$path = realpath(__DIR__ . '/templates/' . $_GET['tpl']);
if ($path === false || !str_starts_with($path, $base)) {
    throw new \RuntimeException('Invalid template path');
}
include $path;
```

**php.ini hardening:**
```ini
allow_url_include = Off    ; Prevents Remote File Inclusion
open_basedir = /var/www     ; Restricts file access
```

## SQL Injection Prevention

**Always use prepared statements.**

```php
$stmt = $pdo->prepare('SELECT * FROM users WHERE email = :email AND active = :active');
$stmt->bindValue(':email', $email, PDO::PARAM_STR);
$stmt->bindValue(':active', true, PDO::PARAM_BOOL);
$stmt->execute();
$user = $stmt->fetch(PDO::FETCH_ASSOC);

// PDO connection with security options
$pdo = new PDO($dsn, $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_EMULATE_PREPARES => false,       // Real prepared statements
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);
```

- `EMULATE_PREPARES => false` forces real driver-level prepared statements
- Table/column names cannot be parameterized -- whitelist explicitly
- `bindValue` binds at call time (preferred). `bindParam` binds a variable reference

## XSS Prevention

```php
// HTML body
echo htmlspecialchars($userInput, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

// JavaScript context
echo json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);

// URL parameter
echo urlencode($value);
```

## CSRF Protection

```php
// Generate token
$_SESSION['csrf_token'] = bin2hex(random_bytes(32));

// Embed in form
echo '<input type="hidden" name="csrf_token" value="' . $_SESSION['csrf_token'] . '">';

// Validate -- constant-time comparison
if (!hash_equals($_SESSION['csrf_token'], $_POST['csrf_token'] ?? '')) {
    throw new \RuntimeException('CSRF validation failed');
}
```

## Session Security

```php
ini_set('session.cookie_httponly', '1');
ini_set('session.cookie_secure', '1');
ini_set('session.cookie_samesite', 'Lax');
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');

session_start();
session_regenerate_id(true); // ALWAYS after login
```

## Password Hashing

```php
// Hash -- auto-salted, secure
$hash = password_hash($password, PASSWORD_DEFAULT, ['cost' => 12]);

// Or Argon2id (PHP 7.3+)
$hash = password_hash($password, PASSWORD_ARGON2ID);

// Verify
if (!password_verify($inputPassword, $storedHash)) {
    throw new AuthenticationException('Invalid credentials');
}

// Rehash when algorithm/cost changes
if (password_needs_rehash($storedHash, PASSWORD_DEFAULT, ['cost' => 12])) {
    $newHash = password_hash($inputPassword, PASSWORD_DEFAULT, ['cost' => 12]);
}
```

**Never use md5(), sha1(), sha256() for passwords.**

## File Upload Security

```php
// 1. Validate MIME via finfo (not client Content-Type)
$finfo = new finfo(FILEINFO_MIME_TYPE);
$mimeType = $finfo->file($_FILES['upload']['tmp_name']);
if (!in_array($mimeType, ['image/jpeg', 'image/png', 'image/webp'], true)) {
    throw new \RuntimeException('Invalid file type');
}

// 2. Whitelist extensions
$ext = strtolower(pathinfo($_FILES['upload']['name'], PATHINFO_EXTENSION));
if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
    throw new \RuntimeException('Invalid extension');
}

// 3. Random filename -- NEVER use the original
$filename = bin2hex(random_bytes(16)) . '.' . $ext;

// 4. Move to non-public directory
move_uploaded_file($_FILES['upload']['tmp_name'], '/var/app/uploads/' . $filename);
```

## Input Validation

```php
$email = filter_input(INPUT_POST, 'email', FILTER_VALIDATE_EMAIL);
if ($email === false) {
    throw new \InvalidArgumentException('Invalid email');
}

$age = filter_var($_POST['age'], FILTER_VALIDATE_INT, [
    'options' => ['min_range' => 1, 'max_range' => 150],
]);
```

## Cryptographic Randomness

```php
$token = bin2hex(random_bytes(32));     // secure
$code = random_int(100000, 999999);     // secure

// NEVER for security: rand(), mt_rand(), uniqid()
```

## Security Headers

```php
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
```
