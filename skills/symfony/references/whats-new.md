# What's New in Symfony 6.3 – 8.2

Load this file when using or reviewing a feature of a specific Symfony version; every heading names the minimum
version `(X.Y)` that ships the feature.

| Version | Released | Min PHP | LTS? | Bug fixes until | Security until |
|---|---|---|---|---|---|
| 6.3 | 2023-05-30 | 8.1.0 | no | Jan 2024 | Jan 2024 |
| 6.4 | 2023-11-29 | 8.1.0 | **yes** | Nov 2026 | Nov 2027 |
| 7.0 | 2023-11-29 | 8.2.0 | no | Jul 2024 | Jul 2024 |
| 7.1 | 2024-05-31 | 8.2.0 | no | Jan 2025 | Jan 2025 |
| 7.2 | 2024-11-29 | 8.2.0 | no | Jul 2025 | Jul 2025 |
| 7.3 | 2025-05-29 | 8.2.0 | no | Jan 2026 | Jan 2026 |
| 7.4 | 2025-11-27 | 8.2.0 | **yes** | Nov 2028 | Nov 2029 |
| 8.0 | 2025-11-27 | 8.4.0 | no | Jul 2026 | Jul 2026 |
| 8.1 | 2026-05-29 | 8.4.0 | no | Jan 2027 | Jan 2027 |
| 8.2 | 2026-11-28 | 8.4.0 | no | Jul 2027 | Jul 2027 |

Maintained as of December 2026: 7.4 (LTS), 8.1, 8.2; 6.4 receives security fixes only. X.4 and (X+1).0 ship the same
features; the major only drops deprecated code.

---

## Symfony 6.3

### #[MapRequestPayload], #[MapQueryString], #[MapQueryParameter] (6.3)

Map the request body or query string into a typed, validated DTO (validation error → 422, malformed data → 400,
unsupported format → 415; options `serializationContext`, `resolver`). `#[MapQueryParameter]` maps a single parameter,
optionally with `filter`/`options` (`FILTER_VALIDATE_*`); `\BackedEnum` support arrived in 6.4.

```php
use Symfony\Component\HttpKernel\Attribute\MapQueryParameter;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;

final class ProductApiController
{
    public function review(
        #[MapRequestPayload] ProductReviewDto $review, // or #[MapQueryString] OrdersQueryDto $query
        #[MapQueryParameter(filter: \FILTER_VALIDATE_INT)] array $ids,
    ): Response {
    }
}
```

### Scheduler component (6.3)

Triggers Messenger messages on a schedule (cron alternative); a schedule is a transport consumed with
`messenger:consume scheduler_<name>`. Experimental in 6.3, stable in 6.4.

```php
use Symfony\Component\Scheduler\Attribute\AsSchedule;
use Symfony\Component\Scheduler\RecurringMessage;
use Symfony\Component\Scheduler\Schedule;
use Symfony\Component\Scheduler\ScheduleProviderInterface;

#[AsSchedule('default')]
final class DefaultScheduleProvider implements ScheduleProviderInterface
{
    public function getSchedule(): Schedule
    {
        return (new Schedule())->add(RecurringMessage::every('2 days', new PendingOrdersMessage()));
        // RecurringMessage::cron('0 12 * * 1', $msg); run: messenger:consume -v scheduler_default
    }
}
```

### AssetMapper component (6.3)

Build-free asset pipeline based on import maps; no Node.js, alternative to Webpack Encore. Assets in `assets/` are
served versioned via `asset()`; `importmap:require <pkg>` writes `importmap.php`; render `{{ importmap() }}` in
`<head>`; run `asset-map:compile` in prod. Config: `framework.asset_mapper.paths: ['assets/']`. Experimental in 6.3,
stable in 6.4.

### Webhook and RemoteEvent components (6.3)

A webhook = request parser (extends `AbstractRequestParser`, returns a `RemoteEvent`) + a consumer class with
`#[AsRemoteEventConsumer(name: 'mailer_callback.event')]` and `consume(RemoteEvent $event): void`. Built-in parsers
normalise Mailer/Notifier provider webhooks (bounce, delivered, ...); routing via `framework.webhook.routing`.
Experimental in 6.3, stable in 6.4.

### Dependency injection attributes (6.3)

- `#[Autowire(env: 'X')]`, `#[Autowire(param: 'kernel.debug')]` (no `%`), `#[Autowire(lazy: true)]`.
- `#[AsAlias(id: 'app.mailer', public: true)]` (id optional with exactly one interface); `#[Exclude]`.
- `#[AutowireServiceClosure('id')]`, `#[AutowireCallable(service: 'id', method: 'm', lazy: true)]`.
- `#[Autoconfigure(constructor: 'create')]` for a static factory; `#[Autowire]` can be extended.
- `ContainerBuilder::deprecateParameter()`; parameters prefixed with `.` are build-only.

```php
use Symfony\Component\DependencyInjection\Attribute\Autowire;

final class MessageGenerator
{
    public function __construct(
        #[Autowire(param: 'kernel.debug')] private readonly bool $debugMode,
        #[Autowire(env: 'SOME_ENV_VAR')] private readonly string $senderName,
        #[Autowire(lazy: true)] private readonly MyServiceInterface $heavyService,
    ) {
    }
}
```

### #[WithHttpStatus] and #[WithLogLevel] (6.3)

Status code, headers and log level on a domain exception without extending `HttpException` (`framework.exceptions`
wins if both exist). Namespace `Symfony\Component\HttpKernel\Attribute`:
`#[WithHttpStatus(Response::HTTP_NOT_FOUND, headers: ['x-header' => 'foo'])]`, `#[WithLogLevel(LogLevel::DEBUG)]`.

### Clock: Clock, now(), ClockAwareTrait (6.3)

Global PSR-20 clock (`Clock::get()` / `Clock::set()`), `Symfony\Component\Clock\now()` and `ClockAwareTrait`
(`$this->now()`). Injected `ClockInterface`, `now()` and `Clock::get()` agree, so `MockClock` controls all of them.

### Security: login, logout, OIDC token handlers (6.3)

`Security::login()` returns the authenticator's `Response`; JSON login supports Remember Me via a `_remember_me` body
key; `logout.clear_site_data: ['cache', 'storage', 'executionContexts']` (or `'*'`) sends `Clear-Site-Data`. The
access-token authenticator gains `oidc_user_info: <userinfo URL>` and `oidc` (validates a signed JWS with a given
algorithm and JWK) under `access_token.token_handler`.

### Smaller additions (6.3)

- `$request->getPayload()` returns an `InputBag` with POST form data or the JSON-decoded body.
- `#[ValueResolver(SomeResolver::class)]` picks a resolver explicitly; `#[AsTargetedValueResolver('booking_id')]`
  registers one that only runs when requested (`#[ValueResolver('booking_id')] Booking $booking`).
- Enums: route defaults (`OrderStatus $status = OrderStatus::Paid`), `$request->query->getEnum('status',
  OrderStatus::class)`, `enum()` in ExpressionLanguage, Config `enumNode()->values()`.
- Early Hints: `$response = $this->sendEarlyHints([(new Link(href: '/main.css'))->withAttribute('as', 'stylesheet')]);`
  then `render(..., response: $response)`; at announcement time only FrankenPHP supported it.
- `#[Assert\PasswordStrength(minScore: PasswordStrength::STRENGTH_VERY_STRONG)]` (medium by default);
  `#[Assert\NoSuspiciousCharacters]` against homograph/spoofing (intl `Spoofchecker`).
- `new StreamedJsonResponse(['_embedded' => ['articles' => $generator]])` streams JSON with low memory.
- HttpClient: `JsonMockResponse(['foo' => 'bar'])`, `UriTemplateHttpClient` (RFC 6570 via `vars`), multiple retry URIs,
  TLS 1.2 by default.
- `debug:serializer 'App\Entity\Book'`; Twig `{{ app.locale }}`; named arguments as labels in `dump()`/`dd()`.
- `cache:pool:clear --all`; expired profiler profiles are deleted; `#[Assert\Cascade(exclude: ['metadata'])]`.
- Private services can be replaced in tests: `static::getContainer()->set('id', $mock)`.
- `ConsoleSignalEvent::setExitCode()` / `abortExit()`.

---

## Symfony 6.4

LTS. Same feature set as 7.0; 6.4 keeps the deprecated code paths. AssetMapper, Scheduler, Webhook and RemoteEvent
are no longer experimental (covered by the BC promise).

### #[AutowireLocator] and #[AutowireIterator] (6.4)

Build a lazy service locator or an iterable of services in the constructor; supports aliases and optional services
(`'?'.Class::class`). Successors of `#[TaggedLocator]` / `#[TaggedIterator]` (deprecated 7.1, removed 8.0).

```php
use Psr\Container\ContainerInterface;
use Symfony\Component\DependencyInjection\Attribute\AutowireLocator;

final class CommandBus
{
    public function __construct(
        #[AutowireLocator(['foo' => FooHandler::class, 'bar' => BarHandler::class])]
        private readonly ContainerInterface $handlers,
    ) {
    }
}
```

### #[AsCronTask] and #[AsPeriodicTask] (6.4)

Recurring tasks on a service or command without a schedule provider (`Symfony\Component\Scheduler\Attribute`):
`#[AsCronTask('0 0 * * *', timezone: 'Europe/Berlin')]`, `#[AsPeriodicTask(frequency: '1 day', jitter: 6)]` on an
invokable class. Options: `schedule`, `method`, `arguments`, `jitter`, `timezone` (cron), `from`/`until` (periodic),
`transports`.

### Built-in messages: RunCommandMessage, RunProcessMessage, PingWebhookMessage (6.4)

Dispatch a command, an OS process or a webhook ping without writing a handler; combine with Scheduler.

```php
use Symfony\Component\Console\Messenger\RunCommandMessage;
use Symfony\Component\HttpClient\Messenger\PingWebhookMessage;
use Symfony\Component\Process\Messenger\RunProcessMessage;

$this->bus->dispatch(new RunCommandMessage('cache:clear'));
$this->bus->dispatch(new RunProcessMessage(['rm', '-rf', 'var/log/temp/*'], cwd: '/my/working-dir'));
$this->bus->dispatch(new PingWebhookMessage('GET', 'https://example.com/status', throw: false));
```

### Annotations deprecated; Routing\Attribute namespace (6.4)

Doctrine annotations are deprecated in Routing, Serializer, Validator and FrameworkBundle (removed in 7.0). Import
`Symfony\Component\Routing\Attribute\Route`; 6.3 docs still used `...\Routing\Annotation\Route`, whose class alias is
removed in 8.0.

### DatePoint (6.4)

`Symfony\Component\Clock\DatePoint` extends `DateTimeImmutable`, reads "now" from the global Clock (`MockClock`
applies) and throws `\DateMalformedStringException` instead of returning `false`:
`new DatePoint('+1 month', reference: $user->getSignedUpAt())`.

### Serializer: class-level #[Context] and #[Groups] (6.4)

`#[Context]` / `#[Groups]` on the class apply to all properties (property-level Context wins). Translatable objects are
translated during normalisation; with `seld/jsonlint` and debug on, JSON syntax errors are detailed. Note: the 6.4 blog
posts import both from `Symfony\Component\Serializer\Annotation\`; the move to an attribute namespace was not verified.
Example on a class: `#[Context([DateTimeNormalizer::FORMAT_KEY => \DateTime::RFC3339])]`, `#[Groups(['show_product'])]`.

### Request mapping: validationFailedStatusCode and enums (6.4)

`#[MapQueryString]` / `#[MapRequestPayload]` accept `validationFailedStatusCode` (e.g.
`Response::HTTP_UNPROCESSABLE_ENTITY`, with `validationGroups: ['strict', 'edit']`); `#[MapQueryParameter] OrderStatus
$status` supports `\BackedEnum`.

### AssetMapper improvements (6.4)

`importmap:require` downloads vendor files to `assets/vendor/` (restore with `importmap:install`); CSS importable from
JS; `importmap:audit`, `importmap:outdated`, `importmap:update`; recursive preloading for `{{ importmap('app') }}`;
with `symfony/web-link` CSS is preloaded via `Link` headers.

### Smaller additions (6.4)

- `php bin/console --profile app:my-command -v` (debug mode) profiles a command (events, logs, queries, mails).
- FQCN route aliases for single-route methods: `$urlGenerator->generate(BlogController::class.'::index')` (invokable:
  `InvokableBlogController::class`); `debug:router --show-aliases`.
- Logout route without dummy controller: `_security_logout: { resource: security.route_loader.logout, type: service }`.
- `#[Assert\GroupSequenceProvider(provider: UserGroupProvider::class)]` delegates to a `GroupProviderInterface`
  service; `Type` gains `finite-float`, `number`, `finite-number`.
- `APP_BUILD_DIR` honoured by `MicroKernelTrait::getBuildDir()` (read-only deploys); `WarmableInterface::warmUp()` gets
  `$buildDir` (commented in 6.4, real in 7.0).
- Firewall `pattern` accepts an array of regexes; login-throttling logs hash IP/username; profiler shows badges.
- Twig `impersonation_path(username)` / `impersonation_url()`.
- `AbstractController::renderBlock()` / `renderBlockView()` render one Twig block (e.g. Turbo Streams).
- Test assertions: `assertAnySelectorTextSame/Contains()`, `assertHttpClientRequest()`,
  `assertNotHttpClientRequest()`, `assertHttpClientRequestCount()`, `assertEmailSubjectContains/NotContains()`.
- `TemplatedEmail::locale()`, `LocaleSwitcher::runWithLocale()` passes the locale, Twig `app.enabledLocales`.
- CHIPS cookies: `new Cookie(..., partitioned: true)`, `withPartitioned()`, `isPartitioned()`.
- `new PhpSubprocess(['bin/console', 'cache:pool:prune'])` inherits the parent's PHP configuration.
- `defined:` env processor (`'%env(defined:CLOUDFLARE_TURNSTILE_SITE_KEY)%'`); HttpClient `max_retries` option.
- ChoiceType `duplicate_preferred_choices`; DomCrawler `attr('href', '')` default; BrowserKit `clickLink()` server
  parameters; new bridges (e.g. Brevo, Scaleway, Phrase, Ntfy, SendGrid webhooks).

---

## Symfony 7.0

7.0 = 6.4 minus all deprecated code; every 6.4 feature exists in 7.0. Upgrade by fixing all 6.4 deprecations first.

### What differs from 6.4 (7.0)

- **PHP 8.2.0 minimum.**
- **Native types everywhere:** return types on all methods skipped in 6.0, `void` where applicable, types on all
  properties. Patch your code: `composer dump-autoload -o && ./vendor/bin/patch-type-declarations`.
- **HarFileResponseFactory** (7.0 only) replays `.har` recordings, matched by method, URL and body:
  `new MockHttpClient(new HarFileResponseFactory($harPath), 'https://example.com')`
  (`Symfony\Component\HttpClient\Test\HarFileResponseFactory`).
- Redesigned welcome page.

### Changed config defaults (7.0)

| Option | Before 7.0 | 7.0+ |
|---|---|---|
| `framework.http_method_override` | `true` | `false` |
| `framework.handle_all_throwables` | `false` | `true` |
| `framework.php_errors.log` | `'%kernel.debug%'` | `true` |
| `framework.session.cookie_secure` | `false` | `auto` |
| `framework.session.cookie_samesite` | `null` | `'lax'` |
| `framework.session.handler_id` | `'session.handler.native'` | `null` if no `save_path`, else `'session.handler.native_file'` |
| `framework.uid.default_uuid_version` / `time_based_uuid_version` | `6` | `7` |
| `framework.validation.email_validation_mode` | `'loose'` | `'html5'` |

### BC breaks vs. 6.4 (7.0)

- Templating component → Twig; ProxyManagerBridge → VarExporter lazy objects.
- Doctrine annotations (FrameworkBundle, Routing, Serializer, Validator) → native attributes;
  `enable_annotations` → `enable_attributes`; `routing.loader.annotation*` → `routing.loader.attribute*`;
  `Annotation*Loader` → `Attribute*Loader`.
- Twig 2, Monolog < 3, DBAL 2 dropped; DoctrineBridge needs `doctrine/event-manager:^2`;
  `twig.autoescape` → `twig.autoescape_service`; OhMySmtp → MailPace; Sendinblue → Brevo bridges.
- Console: `Command::$defaultName` / `$defaultDescription` → `#[AsCommand(name: ..., description: ...)]`.
- DI: `ContainerAwareInterface` / `ContainerAwareTrait` → constructor injection or service subscribers;
  `@required` → `#[Required]`; `#[MapDecorated]` → `#[AutowireDecorated]`.
- Messenger: `MessageHandlerInterface` / `MessageSubscriberInterface` → `#[AsMessageHandler]`; `InMemoryTransport` →
  `Symfony\Component\Messenger\Transport\InMemory\`; `HandlerFailedException::getNestedExceptions()` →
  `getWrappedExceptions()`; `StopWorkerOnSigtermSignalListener` / `StopWorkerOnSignalsListener` removed.
- FrameworkBundle: `renderForm()` → `render(..., ['form' => $form])`; `translation:update` → `translation:extract`;
  `ObjectNormalizer`/`PropertyNormalizer` aliases → type-hint `NormalizerInterface`; `Http\Client\HttpClient` service →
  `Psr\Http\Client\ClientInterface`.
- HttpFoundation: `ParameterBag::getInt()` / `getBool()` throw `UnexpectedValueException`; `filter()` throws on invalid
  values (`InputBag`: `BadRequestException`; `FILTER_NULL_ON_FAILURE` gives `null`); `getContentType()` →
  `getContentTypeFormat()`; `RequestMatcher` → `ChainRequestMatcher`; `Request::create()` throws on malformed URIs.
- HttpKernel: `ArgumentValueResolverInterface` → `ValueResolverInterface`; `MASTER_REQUEST` → `MAIN_REQUEST`;
  `UriSigner` → HttpFoundation; `FileLinkFormatter` → ErrorHandler; `warmUp()` gets `$buildDir`.
- Security: SecurityBundle without any firewall is an error; `enable_authenticator_manager` and
  `require_previous_session` removed; `logout.csrf_token_generator` → `csrf_token_manager`.
- Serializer: `ContextAwareNormalizerInterface` / `ContextAwareDenormalizerInterface` → `NormalizerInterface` /
  `DenormalizerInterface`, which require `getSupportedTypes()`.
- Form: date/time `widget` defaults to `single_text`; mismatching `model_timezone` throws;
  `PostSetDataEvent::setData()` / `PostSubmitEvent::setData()` throw.
- Validator: `$errorNames` → `ERROR_NAMES`; `Email::VALIDATION_MODE_LOOSE` removed; `ExpressionLanguageSyntax` →
  `ExpressionSyntax`; `enableAnnotationMapping()` → `enableAttributeMapping()`.
- Others: ExpressionLanguage `in`/`not in` are strict; Doctrine subscribers → `#[AsDoctrineListener]`; `DbalLogger` →
  middleware; Yaml `!php/const:` → `!php/const`; `GuardEvent::getContext()` removed.

---

## Symfony 7.1

### Mapped route parameters {param:argument} (7.1)

Map a route parameter to a controller argument / entity property in the path; resolves ambiguity with several
entities. Automatic route-parameter → entity mapping is **deprecated** (removed 8.0): use this syntax, `#[MapEntity]`,
or name the parameter after the argument. Example:
`#[Route('/document/{slug:category}/{id:document}-{name:document}/')]` on
`showDocument(Document $document, Category $category)` looks up `Document` by id + name and `Category` by slug.

### #[MapUploadedFile] (7.1)

Injects `UploadedFile` objects and validates them before the action runs (violation → `HttpException`); variadic
arguments receive several files.

```php
use Symfony\Component\HttpKernel\Attribute\MapUploadedFile;
use Symfony\Component\Validator\Constraints as Assert;

final class UserPictureController
{
    public function changeUserPicture(
        #[MapUploadedFile([new Assert\File(mimeTypes: ['image/png']), new Assert\Image(maxWidth: 3840)])]
        UploadedFile $picture,
    ): Response {
    }
}
```

### #[AutowireMethodOf] and #[AutowireInline] (7.1)

`#[AutowireMethodOf(Service::class)]` injects one service method as a closure or functional interface (method name
inferred from the argument name). `#[AutowireInline]` defines a service (class, args, factory) at the injection point.

```php
use Symfony\Component\DependencyInjection\Attribute\AutowireMethodOf;

final class CommentController
{
    public function showComments(
        #[AutowireMethodOf(CommentRepository::class)] \Closure $getCommentPaginator,
    ): Response {
        // calls CommentRepository::getCommentPaginator()
    }
}
```

### #[IsCsrfTokenValid] (7.1)

Declarative CSRF check (`Symfony\Component\Security\Http\Attribute\IsCsrfTokenValid`); the token id can be an
`Expression`: `#[IsCsrfTokenValid(new Expression('"delete-post-" ~ args["post"].id'))]`.

### New and improved constraints (7.1)

- `UniqueEntity` on any class (DTOs, messages) via `entityClass`, field mapping, `identifierFieldNames`:
  `#[UniqueEntity(fields: ['userIdentifier' => 'username'], entityClass: User::class)]`.
- `#[Assert\MacAddress]` (with `type`), `#[Assert\Charset('UTF-8')]`, `#[Assert\Url(requireTld: true)]`.
- `Type` accepts `list` and `associative_array`.
- `Ip`/`Cidr`: `*_NO_PUBLIC`, `*_ONLY_PRIVATE`, `*_ONLY_RESERVED` (`*` = `V4`, `V6`, `ALL`).
- `PasswordStrength` exposes the computed strength as a violation parameter; `Bic::INVALID_BANK_CODE_ERROR` deprecated.

### TypeInfo component (7.1)

Extracts PHP type information (unions, intersections, generics) from properties, arguments, return types and strings.
Experimental in 7.1; redesigned and stable in 7.2.

### Smaller additions (7.1)

- `#[MapRequestPayload(type: UserDto::class)] array $users` maps a JSON array into DTOs.
- `#[MapQueryString]` maps booleans: `true`/`1`/`yes`/`on` → `true`, `false`/`0`/`no`/`off` → `false`, else `null`.
- `#[Lazy]` on a class or argument; `#[Lazy(FooInterface::class)] FooInterface|BarInterface $foo` picks the proxy type.
- `#[TaggedIterator]` / `#[TaggedLocator]` deprecated → `#[AutowireIterator]` / `#[AutowireLocator]`.
- Emoji data moved to `symfony/emoji` (install for transliteration/slugging); Twig `|emojify` (`:+1:`), catalogs
  `github`, `gitlab`, `slack`, `text`.
- ThrottlingHttpClient: `rate_limiter: acme_api_limiter` on a scoped client (limiter from `framework.rate_limiter`).
- Access token: `oidc` handler takes `algorithms` (e.g. `['ES256', 'RS256']`) and `keyset`; new `cas` handler with
  `validation_url` (`algorithm`/`key` removed in 8.0).
- `$uriSigner->sign($url, new \DateTimeImmutable('+10 minutes'))` adds an `_expiration` parameter.
- Commands: `secrets:reveal NAME`, `messenger:consume --all`, `lint:twig --excludes=dir/`, `ArgvInput::getRawTokens()`.
- `Process::setIgnoredSignals()`; Console and Messenger also stop gracefully on `SIGQUIT`.
- `Filesystem::readFile()` throws `IOException` instead of returning `false`.
- Mailer `envelope.allowed_recipients`; ChoiceType `separator` / `separator_html`; `dd()` without arguments.
- `Request::getPreferredLanguage()` falls back to language-only matches; `SYMFONY_DOTENV_PATH` env var.
- YAML `!php/enum 'App\Enum\UserStatus'` returns all cases; Uid `toString()`/`toV7()`; Clock polyfills for PHP 8.4
  `getMicroseconds()`, `setMicroseconds()`, `createFromTimestamp()`; ExpressionLanguage `min()`/`max()`; CssSelector
  `:is()` / `:where()`.

---

## Symfony 7.2

### #[AsMessage] (7.2)

`#[AsMessage('async')]` or `#[AsMessage(['async', 'audit'])]` on the message class
(`Symfony\Component\Messenger\Attribute\AsMessage`) replaces `framework.messenger.routing`; if both exist, the config
wins (per-environment overrides).

### Stateless CSRF protection (7.2)

Validates CSRF without sessions: Origin/Referer check plus a double-submit cookie/header set by a JS snippet; works with
HTTP caching. Only ids in `stateless_token_ids` use it; options `cookie_name` (default `csrf-token`), `check_header`
(default `false`). Enabled by the Flex recipe for new apps. Behind a reverse proxy, `X-Forwarded-*`/`Forwarded` must be
trusted correctly, because the origin check depends on it.

```yaml
framework:
    form: { csrf_protection: { token_id: 'submit' } }
    csrf_protection:
        stateless_token_ids: ['submit', 'authenticate', 'logout']
```

### Optional APP_SECRET (7.2)

New apps ship with an empty `framework.secret`; it is only needed for login links, remember-me and ESI. A feature that
needs it throws a clear exception. A secrets-vault decryption key is the fallback; new projects generate a local secret
in `.env.dev`.

### Named serializers (7.2)

Several serializer instances under `framework.serializer.named_serializers.<name>`, each with its own `name_converter`,
`default_context` and `include_built_in_normalizers`. Inject by alias (`SerializerInterface $apiClient1Serializer`) or
`#[Target('apiClient2.serializer')]`; attach normalizers with `serializer.normalizer: { serializer: 'api_client1' }`
(`'*'` = all).

### Week, WordCount and Yaml constraints (7.2)

`#[Assert\Week(min: '2025-W01', max: '2025-W20')]` (ISO-8601 weeks), `#[Assert\WordCount(min: 100, max: 200)]`
(`IntlBreakIterator`, optional `locale`), `#[Assert\Yaml(message: '...')]` (YAML syntax, Yaml `flags`).

### TypeInfo is stable (7.2)

Redesigned (`NullableType`, `CompositeTypeInterface`, `WrappingTypeInterface`, `is*()` → `satisfy*()`) and no longer
experimental. Replaces `PropertyInfo\Type`, which is removed in 8.0.

### Deprecations to fix before 8.0 (7.2)

- Session options `sid_length`, `sid_bits_per_character` and `NativeSessionStorage` `referer_check`,
  `use_only_cookies`, `use_trans_sid`, `trans_sid_hosts`, `trans_sid_tags`; `gc_probability` no longer forced to 1.
- `UserInterface::getUserIdentifier()` must return a non-empty string; empty `UserBadge` identifier deprecated.
- YAML/XML `!tagged` → `!tagged_iterator`.

### Smaller additions (7.2)

- `#[WhenNot(env: 'dev')]` excludes a service from an environment (repeatable).
- `CompoundConstraintTestCase` tests custom `Compound` constraints; compounds accept `groups` and `payload`.
- `'choice_lazy' => true` on `ChoiceType`/`EntityType` loads only submitted values (pair with an autocomplete UI).
- `#[Template('product/listings.html.twig', block: 'top_list')]` renders one block; `TemplateController` `headers`.
- `trusted_proxies: '127.0.0.1,PRIVATE_SUBNETS'`; env vars `SYMFONY_TRUSTED_PROXIES`, `SYMFONY_TRUSTED_HEADERS`,
  `SYMFONY_TRUSTED_HOSTS`, `SYMFONY_TRUST_X_SENDFILE_TYPE_HEADER`.
- Single-file apps: `config/` and `bundles.php` optional, `registerBundles()` defaults to FrameworkBundle, kernel
  `__invoke()` with `#[Route]` supports service injection.
- `messenger:consume async --keepalive` (transports with `KeepaliveReceiverInterface`); retry delay in
  `RecoverableMessageHandlingException`.
- `--silent` (`SHELL_VERBOSITY=-2`) suppresses all output incl. errors; `OutputInterface::isSilent()` follows in 8.0.
- Constraints: `Bic(mode: 'case-insensitive')`, `Unique(normalizer: [...], errorPath: 'key')`,
  `Ulid(format: Ulid::FORMAT_RFC4122)`, `When` expressions get a `context` variable.
- `lint:translations --locale=en --locale=de` (ICU errors); `lint:container --resolve-env-vars`;
  `messenger:stats --format=json`; "skip" in `messenger:failed:retry`; `debug:asset-map --ext=css --vendor`.
- String: `u('symfonyIsGreat')->kebab()`; `truncate(8, cut: TruncateMode::WordBefore|WordAfter)`; `SpanishInflector`.
- Config: `stringNode()`; `booleanNode()->defaultNull()` (null no longer cast to `true`);
  `$container->parameterCannotBeEmpty('app.private_key', 'message')`.
- `$security->login($user, attributes: [...])`; `new RequestStack([Request::create('/')])`;
  `HtmlSanitizerConfig::defaultAction(HtmlSanitizerAction::Block)`.
- `FORCE_COLOR` env var; `IpUtils::anonymize($ip, $v4Bytes, $v6Bytes)`; `DateType` `calendar`; public
  `PasswordStrengthValidator::estimateStrength()`.
- ExpressionLanguage: `<<`, `>>`, `~`, `xor`, `/* comments */`; `??` behaves like PHP.
- Serializer: `SnakeCaseToCamelCaseNameConverter`, `DateTimeNormalizer` for any `DateTimeInterface`,
  `UidNormalizer::NORMALIZATION_FORMAT_RFC9562`, `AdvancedNameConverterInterface` deprecated.

---

## Symfony 7.3

### Invokable commands with #[Argument] / #[Option] (7.3)

No `Command` base class or `configure()`: `__invoke()` receives typed arguments/options. Options must have a default;
an argument with a default is optional. `#[AsCommand]` gains `help`. Old style not deprecated.

```php
use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Attribute\Option;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(name: 'app:create-user', description: 'Creates a user')]
final class CreateUserCommand
{
    public function __invoke(
        SymfonyStyle $io,
        #[Argument(description: 'Login or email')] string $identifier,
        #[Option(shortcut: 'a')] bool $activate = false,
    ): int {
        return Command::SUCCESS;
    }
}
```

### ObjectMapper component (7.3)

Maps between objects (DTO ↔ entity) with `ObjectMapperInterface::map()` and `#[Map]` (`target`, `if`, `transform`),
plus conditions such as `TargetClass`. Note: experimental in 7.3; a later stable status was not verified.

```php
use Symfony\Component\ObjectMapper\Attribute\Map;

#[Map(target: User::class)]
final class UserDto
{
    #[Map(target: 'emailAddress')]
    public string $email = '';

    #[Map(transform: 'strtolower')]
    public string $username = '';
}
// $objectMapper->map($dto, User::class) creates; map($dto, $existingUser) updates
```

### JsonStreamer component (7.3)

Fast, low-memory JSON encode/decode for DTOs with public properties, using generators and TypeInfo types (blog
benchmark: 10x faster, 50–90 % less memory than Serializer); keep the Serializer for flexible normalisation. Mark DTOs
`#[JsonStreamable]`; encode with `StreamWriterInterface::write($data, Type::list(Type::object(UserView::class)))` into a
`StreamedResponse`; decode with `StreamReaderInterface::read($resourceOrString, Type::iterable(...))`; customise with
`#[StreamedName('@id')]`, `#[ValueTransformer(nativeToStream: ...)]`. Note: experimental in 7.3; a later stable status
was not verified.

### Twig extensions via attributes (7.3)

No `AbstractExtension` or `getFilters()`; put `#[AsTwigFilter('product_number')]` or
`#[AsTwigFunction('greeting', needsContext: true)]` (`Twig\Attribute\`) on methods of a plain class. Extensions are
lazy-loaded.

### Routing and DI improvements (7.3)

- A class with `#[Route]` is a controller automatically (no `#[AsController]`).
- `#[Route('/product/{id}', name: 'product_show', alias: ['product_detail'])]`; `Requirement::MONGODB_ID`.
- Parameter aliases for entity mapping: `#[Route('/search-book/{authorName:author.name}')]` with `Author $author`.
- YAML service closures: `arguments: ['@>mailer']` (`'@>?mailer'` optional).
- `#[AsAlias(id: 'app.foo', when: ['dev', 'test'])]`.
- Resource tags (`addResourceTag()`, `findTaggedResourceIds()`) tag non-service classes. Entities, Messenger messages,
  container extensions and tests are auto-excluded, so the default `exclude:` in `services.yaml` is unnecessary.

### Voters explain decisions with Vote (7.3)

`VoterInterface::vote()` and `Voter::voteOnAttribute()` get an optional `?Vote $vote` (mandatory in 8.0); reasons show
in exception pages, profiler and logs.

```php
use Symfony\Component\Security\Core\Authorization\Voter\Vote;

final class PostVoter extends Voter
{
    protected function voteOnAttribute(
        string $attribute,
        mixed $subject,
        TokenInterface $token,
        ?Vote $vote = null,
    ): bool {
        if ($subject->isClosed()) {
            $vote?->addReason('The post no longer accepts comments');

            return false;
        }

        return true;
    }
}
```

### Security improvements (7.3)

- `$security->isGrantedForUser($user, 'ROLE_X')` / Twig `is_granted_for_user()` check any user, not just the current.
- `UserInterface::eraseCredentials()` deprecated (removed 8.0); clear data via a DTO,
  `AuthenticationTokenCreatedEvent` or `__serialize()`. Marking it `#[\Deprecated]` makes Symfony stop calling it.
- CRC32C-hashed password in the serialized session user (`hash('crc32c', ...)` in `__serialize()`) invalidates
  sessions on password change.
- `hide_user_not_found` → `expose_security_errors: 'none' | 'account_status' | 'all'`.
- OAuth2 token introspection (RFC 7662): `access_token.token_handler.oauth2: ~`; OIDC discovery via
  `access_token.oidc.discovery.base_uri`.
- `#[IsGranted]` accepts static closures — needs PHP 8.5 (closures in attributes).

### Validator improvements (7.3)

- **Associative-array constraint options deprecated** — use named arguments:
  `new Assert\Choice(choices: ['fiction', 'non-fiction'])`, not `new Assert\Choice(['choices' => [...]])`.
- `When` gets `otherwise` (applied when the expression is false); `When` closures need PHP 8.5.
- `Unique(stopOnFirstError: false)`; `File` `filenameCountUnit`/`filenameCharset`; SVG ratio checks in `Image`;
  `framework.validation.disable_translation`.
- New `Twig` constraint (`Symfony\Bridge\Twig\Validator\Constraints\Twig`, `skipDeprecations`) validates template
  syntax. Note: the announced `Slug` constraint was removed before release — use `Regex`.

```php
final class Discount
{
    #[Assert\When(
        expression: 'this.getType() == "percent"',
        constraints: [new Assert\LessThanOrEqual(100)],
        otherwise: [new Assert\LessThan(9999)],
    )]
    private ?int $discount = null;
}
```

### Messenger: deduplication and shell processes (7.3)

`$bus->dispatch($msg, [new DeduplicateStamp('report-'.$id)])` skips enqueueing identical messages (needs Lock with a
serializable store; middleware auto-enabled). `RunProcessMessage::fromShellCommandline()` supports pipes/redirections.
Doctrine transport supports `--keepalive`; `messenger:failed:remove --class-filter`;
`CloseableTransportInterface::close()`.

### Smaller additions (7.3)

- JsonPath component: `(new JsonCrawler($json))->find('$.store.book[?(@.price < 10)].title')` (RFC 9535).
- SSE: `new EventStreamResponse(fn (): \Generator => ...)` yielding `new ServerEvent($data, type: 'jobs')`.
- Compound rate limiter: `policy: 'compound'`, `limiters: [two_per_minute, five_per_hour]`; inject
  `RateLimiterFactoryInterface $contactFormLimiter`.
- `translator.globals: { '{app_name}': 'My application' }`; explicit parameters override.
- `$cache->withSubNamespace((string) $userId)` (`NamespacedPoolInterface`) for grouped invalidation.
- AssetMapper `precompress.format: 'zstandard'|'brotli'|'gzip'` for `asset-map:compile`.
- `APP_ENV=prod php bin/console error:dump var/cache/prod/error_pages/ 401 403 404 500` exports static error pages.
- `#[MapQueryString(key: 'search')]` maps a nested query-string part.
- `->enumNode('delivery')->enumClass(Delivery::class)` in config trees.
- Lazy services use PHP 8.4 native lazy objects automatically on PHP >= 8.4.
- `#[Cache(noStore: true)]`, Twig `field_id(form.task)`, `u('...')->pascal()`, `lint:twig --show-deprecations`,
  `DatePointType` Doctrine type, `http_version: '3.0'` (PHP 8.4), `log_channel` per exception class,
  `UriSigner::verify()` with specific exceptions.
- Serializer: `#[DiscriminatorMap(..., defaultType: 'article')]`, `NumberNormalizer` (BcMath\Number / GMP), XML
  `ignore_empty_attributes`.
- Console: `TreeHelper::createTree($io, null, [...])->render()`; `$table->setStyle('markdown')`.
- Runtime: `dotenv_extra_paths` (with `dotenv_overload`) in `APP_RUNTIME_OPTIONS` / `extra.runtime`.

---

## Symfony 7.4

LTS. Same feature set as 8.0; 7.4 keeps the deprecated code paths.

### XML configuration deprecated; YAML JSON schemas (7.4)

XML app configuration (services, routes, packages) is deprecated (unsupported in 8.0); YAML stays the default, PHP is
the alternative. Updated recipes add JSON schemas for YAML autocompletion, e.g. in `config/services.yaml`:
`# yaml-language-server: $schema=../vendor/symfony/dependency-injection/Loader/schema/services.schema.json`.

### Array-based PHP configuration; fluent config builders deprecated (7.4)

`App::config([...])` / `Routes::config([...])` replace the fluent `Symfony\Config\*Config` builders. Symfony generates
`config/reference.php` with array shapes per bundle (commit it) for IDE/PHPStan/Psalm checks; `when@env` keys work.
Not yet the default (Flex understands only YAML). `$this`/the loader's internal scope in PHP config is deprecated — use
`$loader`. Routes use `Routes::config([...])` in `Symfony\Component\Routing\Loader\Configurator`.

```php
// config/packages/security.php
namespace Symfony\Component\DependencyInjection\Loader\Configurator;

return App::config([
    'security' => [
        'firewalls' => ['main' => ['pattern' => '^/', 'lazy' => true]],
        'access_control' => [['path' => '^/admin', 'roles' => 'ROLE_ADMIN']],
    ],
]);
```

### Invokable commands: enums, #[MapInput], #[Ask], #[Interact] (7.4)

Backed enums as argument/option types, input DTOs via `#[MapInput]` (public non-static properties, nestable),
interactive prompts with `#[Ask]` / `#[Interact]`, full `CommandTester` support.

```php
use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\Ask;
use Symfony\Component\Console\Attribute\MapInput;
use Symfony\Component\Console\Attribute\Option;

final class AddServerInput
{
    #[Argument]
    #[Ask('Enter the cloud region name')]
    public CloudRegion $region;

    #[Option]
    public ?ServerSize $size = null;
}
// #[AsCommand('app:add-server')] ... public function __invoke(#[MapInput] AddServerInput $server): int
```

### Multi-step forms (form flows) (7.4)

Extend `AbstractFlowType`, add steps (regular form types) and a navigator in `buildFormFlow()`; set `data_class` and
`step_property_path` in `configureOptions()`. The current step name is the active validation group. Controller: finish
when `$flow->isSubmitted() && $flow->isValid() && $flow->isFinished()`, else render `$flow->getStepForm()`. Buttons:
`NextFlowType`, `PreviousFlowType`, `FinishFlowType`, `ResetFlowType` (options `skip`, `back_to`, `include_if`,
`clear_submission`).

```php
use Symfony\Component\Form\Flow\AbstractFlowType;
use Symfony\Component\Form\Flow\FormFlowBuilderInterface;
use Symfony\Component\Form\Flow\Type\NavigatorFlowType;

final class UserSignUpType extends AbstractFlowType
{
    public function buildFormFlow(FormFlowBuilderInterface $builder, array $options): void
    {
        $builder->addStep('personal', UserSignUpPersonalType::class);
        $builder->addStep('account', UserSignUpAccountType::class);
        $builder->add('navigator', NavigatorFlowType::class);
    }
}
```

### ControllerHelper (7.4)

Inject single `AbstractController` helpers as closures for decoupled controllers; `AbstractController` stays the normal
choice.

```php
use Symfony\Bundle\FrameworkBundle\Controller\ControllerHelper;
use Symfony\Component\DependencyInjection\Attribute\AutowireMethodOf;

final class ProductController
{
    public function __construct(
        #[AutowireMethodOf(ControllerHelper::class)] private readonly \Closure $render,
    ) {
    }
    // return ($this->render)('product/show.html.twig', ['product_id' => $id]);
}
```

### Attribute improvements (7.4)

- `#[Route]` classes in any directory are auto-registered; `config/routes.yaml` can be
  `controllers: { resource: routing.controllers }`.
- `#[Route(env: ['dev', 'test'])]`; `#[IsGranted('ROLE_ADMIN', methods: ['POST'])]`.
- `#[IsSignatureValid]` validates signed URIs (class or method, optional `methods`). Note: the docs use
  `Symfony\Component\HttpKernel\Attribute\IsSignatureValid`; the blog sample used `App\Security\Attribute`.
- `#[CurrentUser] AdminUser|Customer $user`, `#[AsEventListener]` on union-typed events, repeatable `#[AsDecorator]`.
- `#[AsMessageHandler(sign: true)]` HMAC-signs messages with `kernel.secret` (headers `Body-Sign`, `Sign-Algo`);
  tampered/unsigned messages throw `InvalidMessageSignatureException`; `RunProcessHandler` signs by default.

### Request changes (7.4)

- `Request::get()` deprecated (removed 8.0) — use `$request->attributes->get('id')`, `->query->getInt('page', 1)`,
  `->request->getString('name')`.
- On PHP 8.4 (`request_parse_body()`), form/multipart bodies are parsed for PUT, DELETE, PATCH and QUERY too.
- `_method` override of GET, HEAD, CONNECT, TRACE deprecated; restrict with
  `framework.allowed_http_method_override: ['PUT', 'DELETE', 'PATCH']`.

### #[ExtendsValidationFor] / #[ExtendsSerializationFor] (7.4)

Add validation/serialization metadata to classes you do not own, replacing XML/YAML mapping files. Property names are
checked at compile time.

```php
use Symfony\Component\Validator\Attribute\ExtendsValidationFor;
use Symfony\Component\Validator\Constraints as Assert;

#[ExtendsValidationFor(UserRegistration::class)]
abstract class UserRegistrationValidation
{
    #[Assert\NotBlank(groups: ['my_app'])]
    public string $name = '';
}
```

### Smaller additions (7.4)

- Twig `access_decision('post_edit', post)` / `access_decision_for_user()` return an `AccessDecision` (`isGranted()`,
  `message`, votes); `Vote::$extraData` for custom strategies.
- `UuidFactory::create()` / `timeBased()` produce UUID v7; `new MockUuidFactory([...])`
  (`Symfony\Component\Uid\Factory`) returns predefined UUIDs in tests.
- RFC 9111 `CachingHttpClient` on a tag-aware Cache pool: `caching: { cache_pool: example_cache_pool }` per scoped
  client (`shared: true` default, `max_ttl`).
- `APP_SHARE_DIR` / `%kernel.share_dir%` for data shared across servers; `cache.app` defaults to
  `%kernel.share_dir%/pools/app`; without it `getShareDir()` returns the cache dir.
- Workflow: weighted transitions (`weight` on `from`/`to`); backed enums as places/markings
  (`!php/enum App\Enumeration\BlogPostStatus::Draft`).
- `#[Assert\Video(maxWidth: 1920, maxSize: '100M', mimeTypes: [...])]` (ffprobe); `Url(protocols: ['*'])`.
- CLI/test errors render as plain text (`kernel.runtime_mode`, override `APP_RUNTIME_MODE`); `dump()` renders HTML only
  when `Accept` contains html.
- `#[Target('invoice')] LockFactory`, `#[Target('anonymous_api')] RateLimiterFactoryInterface` (no type suffixes).
- Enum properties get `EnumType` automatically; forms add `aria-invalid` / `aria-describedby` on errors.
- `$client->getSession()` in `WebTestCase`; native FrankenPHP worker mode (no `runtime/frankenphp-symfony`).
- `Question::setTimeout()`, `security:oidc-token:generate`, `messenger:consume --all --exclude-receivers=...`,
  `ClockMock` mocks `strtotime()`, BrowserKit history assertions.
- PHP 8.4: DomCrawler/HtmlSanitizer use the native HTML5 parser; HTTP `QUERY` method supported.
- `#[AutoconfigureResourceTag('my.tag')]` / `resource_tags:`; `_query` route parameter forces query-string values.
- Doctrine types `day_point` / `time_point`; `WebLink\HttpHeaderParser`; DynamoDB lock store.

---

## Symfony 8.0

8.0 = 7.4 minus all deprecated code; every 7.4 feature exists in 8.0. Path: reach 7.4 with zero deprecations, then
switch.

### What differs from 7.4 (8.0)

- **PHP 8.4.0 minimum.** `LazyGhostTrait`, `LazyProxyTrait`, `ProxyHelper::generateLazyGhost()` removed → native lazy
  objects; `ProxyHelper::generateLazyProxy()` limited to abstraction-based lazy decorators.
- **Native HTML5 parser always:** `Crawler` `$useHtml5Parser`, `AbstractBrowser::useHtml5Parser()` and HtmlSanitizer
  `MastermindsParser` removed (use `NativeParser`).
- **Config formats: YAML and PHP only.** XML for DI/routing and the fluent config builders are removed (use
  `new AcmeConfig(['color' => 'red'])` or `App::config([...])`); PHP config can no longer use `$this` (use `$loader`).
  XML *validator mapping* files still exist; only implicit options in them are gone.
- **Return types enforced** on all components: overriding classes need native return types.
- Changed defaults: `UrlType` `default_protocol` is `null` (was `'http'`); `Url` `requireTld` defaults to `true`; Yaml
  duplicate mapping keys are a parse error; the property-info constructor extractor is enabled by default.

### BC breaks vs. 7.4 (8.0)

- HttpFoundation: `Request::get()` removed; method override for GET/HEAD/CONNECT/TRACE removed; session options
  `sid_length`, `sid_bits_per_character`, `referer_check`, `use_only_cookies`, `use_trans_sid`, `trans_sid_*` removed.
- HttpKernel: `KernelInterface::getShareDir()` added (custom kernels implement it); `__sleep/__wakeup` →
  `__serialize/__unserialize`; `AddAnnotatedClassesToCachePass` removed.
- Security: `UserInterface::eraseCredentials()` / `TokenInterface::eraseCredentials()` removed → clear data in
  `__serialize()`; `hide_user_not_found` → `expose_security_errors`; OIDC `algorithm`/`key` → `algorithms`/`keyset`;
  empty `UserBadge` identifier throws `BadCredentialsException`.
- Security: mandatory `$vote` on `VoterInterface::vote()` / `Voter::voteOnAttribute()`; `$accessDecision` on
  `AccessDecisionManagerInterface::decide()`, `AuthorizationCheckerInterface::isGranted()`,
  `AccessDecisionStrategyInterface::decide()`; `$token` on `UserCheckerInterface::checkPostAuth()`.
- Security: callable firewall listeners → `AbstractListener` / `FirewallListenerInterface`; user FQCN removed from
  remember-me cookies; `RememberMeToken::getSecret()` removed; `RateLimiterFactory` aliases →
  `RateLimiterFactoryInterface`.
- Console: `Application::add()` → `addCommand()`; `getDefaultName()`/`getDefaultDescription()` → `#[AsCommand]`
  (now `final`); `setCode()` closures need typed parameters and an `int` return.
- DI: `#[TaggedIterator]`/`#[TaggedLocator]` → `#[AutowireIterator]`/`#[AutowireLocator]`; `!tagged` →
  `!tagged_iterator`; a class-less service whose id is a non-existing FQCN throws.
- DoctrineBridge: entity auto-mapping in controllers removed → explicit mapping (`#[Route('/user/{id:user}')]`,
  `#[MapEntity]`); `DoctrineExtractor::getTypes()` → `getType()`.
- Validator: associative-array options removed for custom constraints (constructor arguments;
  `getRequiredOptions()`, `getDefaultOption()`, `normalizeOptions()` gone); implicit XML/YAML mapping options and
  associative arrays in `GroupSequence` removed.
- Serializer/PropertyInfo: `PropertyInfo\Type` → `Symfony\Component\TypeInfo\Type`; `getTypes()` → `getType()`;
  `NameConverterInterface` methods get `$class`, `$format`, `$context`; `AdvancedNameConverterInterface` removed;
  `Annotation` class aliases (Routing, Serializer) removed; `Type::iterable(..., asList: true)` → `Type::list()`.
- Form/Twig/Translation: `TranslatableMessage::__toString()` → `trans()` / `getMessage()`; TwigBundle
  `base_template_class` removed.
- FrameworkBundle: `session.sid_length`, `session.sid_bits_per_character`, `router.cache_dir`, `validation.cache`,
  `debug:container --show-arguments` removed; XML routing files `errors.xml`, `webhook.xml`, `profiler.xml`, `wdt.xml`
  → PHP equivalents; `Router`, `Translator`, several cache warmers are `final`.
- Other: `OptionsResolver::setDefault()` nested closures → `setOptions()`; `CachingHttpClient` needs
  `TagAwareCacheInterface`; `messenger:stats` `text` format removed; `ExpressionLanguage::lint($expr, null)` → `[]` +
  `IGNORE_UNKNOWN_VARIABLES`; `EmojiTransliterator` → `Symfony\Component\Emoji\`; `CouchbaseBucketAdapter` →
  `CouchbaseCollectionAdapter`; `OutputInterface::isSilent()` added.

---

## Symfony 8.1

`UPGRADE-8.1.md` lists 2 `[BC BREAK]` entries.

### Method-based console commands (8.1)

`#[AsCommand]` on individual methods: several commands share one class and constructor; each method is registered via
autoconfiguration. Standalone: `$application->addCommand($instance->create(...))`.

```php
final class UserCommands
{
    public function __construct(private UserRepository $users)
    {
    }

    #[AsCommand('app:user:create', description: 'Creates a new user')]
    public function create(OutputInterface $output): int
    {
        return Command::SUCCESS;
    }
}
```

### Console argument resolvers and validated #[MapInput] (8.1)

Invokable commands use controller-style value resolvers: `#[MapEntity]`, `#[MapDateTime]`, backed enums, UUID/ULID;
services (incl. `#[Autowire]`, `#[Target]`) can be injected into `__invoke()`; custom resolvers implement
`ValueResolverInterface`. `#[MapInput]` objects are validated when symfony/validator is installed
(`InputValidationFailedException`; `#[MapInput(validationGroups: ['registration'])]`).

```php
use Symfony\Bridge\Doctrine\Attribute\MapEntity;
use Symfony\Component\Console\Attribute\MapDateTime;

#[AsCommand(name: 'app:report:generate')]
final class GenerateReportCommand
{
    public function __invoke(
        ReportGenerator $reports,
        #[Argument, MapEntity] User $user,
        #[Option, MapDateTime(format: 'Y-m-d')] \DateTimeInterface $date,
    ): int {
        return 0; // app:report:generate 42 --date=2026-05-08
    }
}
```

### #[MapRequestHeader] (8.1)

Maps headers to arguments (camelCase → kebab-case). `array` gets all values, `AcceptHeader` a parsed object; a missing
required header → 400 (`validationFailedStatusCode`). Examples (`Symfony\Component\HttpKernel\Attribute`):
`#[MapRequestHeader] string $acceptLanguage`, `#[MapRequestHeader(name: 'x-request-id')] ?string $requestId`.

### #[Serialize] (8.1)

Return an object/array from a controller; Symfony serializes it in the request format (JSON default), sets
`Content-Type` and builds the `Response`. Unsupported formats → 415.

```php
use Symfony\Component\HttpKernel\Attribute\Serialize;

final readonly class CreateProductController
{
    #[Serialize(code: 201, headers: ['X-Custom-Header' => 'abc'])]
    public function __invoke(): ProductCreated
    {
        return new ProductCreated(101);
    }
}
```

### Request payload mapping: files, empty payloads, dynamic groups (8.1)

`#[MapRequestPayload]` merges `multipart/form-data` fields and files (an `UploadedFile` DTO property is filled).
`mapWhenEmpty: true` (also on `#[MapQueryString]`) denormalizes empty input. `validationGroups` accepts an
`Expression` or `Closure` with access to resolved `args`:
`#[MapRequestPayload(validationGroups: [new Expression('args["user"].getType()')])] UpdateUserDto $dto`.

### #[Cache] with closures, conditions and repetition (8.1)

`lastModified` and `etag` accept closures `(array $args, Request $request)`; new `if` option (expression or closure);
repeatable; expressions get `request` and `args`. Closures in attributes need PHP 8.5.

```php
use Symfony\Component\HttpKernel\Attribute\Cache;

final class PageController
{
    #[Cache(public: true, maxage: 3600, if: static function (array $args, Request $request): bool {
        return !$request->query->has('preview');
    })]
    public function show(Request $request): Response
    {
    }
}
```

### #[RateLimit] (8.1)

`#[RateLimit('api')]` (`Symfony\Component\HttpKernel\Attribute\RateLimit`) references a `framework.rate_limiter`
limiter; excess → 429 with `Retry-After`. Default key: client IP + method + path. Options `methods`, `key`
(Expression/closure, e.g. `key: new Expression('request.request.get("email")')`), `tokens`; repeatable; usable on the
class.

### Env vars autowired as Closure / Stringable (8.1)

Plain-string env vars are frozen at compile time; `\Closure` or `\Stringable` return the current value per call
(long-running workers, with `Container::resetEnvCache()`). YAML: `!env_closure`. `ContainerConfigurator::import()`
gets an `exclude` argument for glob imports. Examples: `#[Autowire(env: 'DB_URL')] private \Closure $dbUrl`,
`#[Autowire('redis://%env(HOST)%:%env(PORT)%')] private \Stringable $redisDsn`.

### Forms: unchecked checkboxes submit false; daisyUI theme (8.1)

A checkbox absent from the request is submitted as `false`, so a `true` default becomes `false` when unchecked (PATCH
excluded) — a behaviour change. New theme: `twig.form_themes: ['daisyui_5_layout.html.twig']`.

### Smaller additions (8.1)

- `CommandTester::run()` returns an `ExecutionResult` (`getDisplay()`, `getOutput()`, `getErrorOutput()`,
  `statusCode`, `interactiveInputs`); `ConsoleAssertionsTrait`; `static::runCommand('app:create-user', [...])` in
  `KernelTestCase` with `assertCommandIsSuccessful($result)`.
- ObjectMapper: `#[Map(source: Quote::class)]` on the target class; `$mapper->map($quote)` needs no target;
  `TargetClass`/new `SourceClass` accept arrays.
- `#[Assert\Xml(schemaPath: 'config/schemas/report.xsd')]`; comparison constraints and `Range` resolve relative dates
  (`'-18 years'`) via the Clock (`MockClock` applies).
- `private function getAllowedEnvs(): array` in a `MicroKernelTrait` kernel rejects unknown `APP_ENV` values (`[]` =
  old behaviour).
- `DeepCloner::deepClone($object)` / `new DeepCloner($prototype)` (VarExporter); `Hydrator`/`Instantiator` deprecated →
  `deepclone_hydrate(User::class, ['name' => 'Alice'])`.
- Tui component (`Symfony\Component\Tui\Tui`, widgets such as `InputWidget`, `TextWidget`): full-screen,
  keystroke-driven terminal UIs (CSS-like styling, Fibers/Revolt event loop); complements Console.
- `assertSessionHasFlashMessage('success', 'Your changes were saved.')`.
- Non-shared services can be mocked: `static::getContainer()->set('id', function () { return $mock; })`.
- HttpClient `mock_response_factory` per scoped client: `true` (empty 200), `false`, or a service id.
- `GuzzleHttpHandler`: `new Client(['handler' => new GuzzleHttpHandler()])` lets Guzzle SDKs use Symfony HttpClient;
  also persistent cURL connections, `max_connect_duration`, custom DNS resolution.
- `framework.enabled_locales: ['%env(LOCALE_1)%', '%env(LOCALE_2)%']`; empty values are filtered out.
- DI: stronger `#[Target]`, service stacks as decorators, env vars with dots.

---

## Symfony 8.2

`UPGRADE-8.2.md` lists 9 `[BC BREAK]` entries.

### One bundle per component; config without framework: (8.2)

29 component bundles (e.g. CacheBundle, HttpClientBundle, MailerBundle, MessengerBundle) auto-register when the
component is installed. `framework.*` keys keep working (nothing deprecated), but the root can be dropped
(`config/packages/mailer.yaml`: `mailer: { dsn: '%env(MAILER_DSN)%' }`). Renamed roots: `framework.assets` → `asset`,
`framework.translator` → `translation`, `framework.workflows` → `workflow`. Side effects: `debug:config mailer`
replaces `debug:config framework mailer`; enabling forms no longer enables validation; `RedirectController`,
`TemplateController`, `AsRoutingConditionService` moved (old classes deprecated); `RouteLoaderInterface` →
`#[AsRouteLoader]`.

### Attribute-based forms and type guessing (8.2)

`#[AsFormType]` on a DTO plus `#[FormField]` on properties defines a form without a type class
(`$this->createForm(EventDto::class, $dto)`). A new guesser derives types from PHP property types (`?int` →
IntegerType, `bool` → CheckboxType, `?\DateTimeImmutable` → DateTimeType with `input: datetime_immutable`, nullable →
not required), also for `->add('capacity')`. Form classes remain recommended beyond simple field lists.

```php
use Symfony\Component\Form\Attribute\AsFormType;
use Symfony\Component\Form\Attribute\FormField;
use Symfony\Component\Form\Extension\Core\Type\EmailType;

#[AsFormType]
final class EventDto
{
    #[FormField] // IntegerType, not required
    public ?int $capacity = null;

    #[FormField(EmailType::class)]
    public ?string $contact = null;
}
```

### Attribute-based workflows (8.2)

`#[AsWorkflow(supports: ...)]` plus `#[Transition]` on constants; name = class name minus `Workflow`; places inferred,
first is initial; marking stored in the subject's `marking` property; `WorkflowTrait` gives `can()`/`apply()`.

```php
use Symfony\Component\Workflow\Attribute\AsWorkflow;
use Symfony\Component\Workflow\Attribute\Transition;
use Symfony\Component\Workflow\WorkflowTrait;

#[AsWorkflow(supports: Task::class)]
final class TaskWorkflow
{
    use WorkflowTrait;

    #[Transition(from: 'new', to: 'processing')]
    public const START = 'start';
}
```

### Console sub-commands (8.2)

`tenant users import` equals `tenant:users:import`; each registered level parses its own options
(`tenant --name=acme users import customers.csv --dry-run`). A parent without `execute()` lists its sub-commands.

### #[Lock] (8.2)

Needs the Lock component. `#[Lock('catalog', methods: 'POST')]` (`Symfony\Component\HttpKernel\Attribute\Lock`)
allows one request per key; others get 409 (or wait with `blocking: true`). Options `methods`, `factory`, `ttl`
(default 30 s, not refreshed), `read: true`. Acquired before `#[IsGranted]`, so 409 can precede 403.

### Sudo mode: IS_AUTHENTICATED_RECENTLY (8.2)

`IS_AUTHENTICATED_RECENTLY` (credentials within 2 h) and `IS_AUTHENTICATED_VERY_RECENTLY` (5 min); remember-me never
passes. Lifetimes: `security.recent_authentication_lifetime` / `very_recent_authentication_lifetime` (seconds).
Expressions: `is_recently_authenticated()`, `is_very_recently_authenticated()`. Usage:
`#[IsGranted('IS_AUTHENTICATED_VERY_RECENTLY')]`.

### OpenID Connect login (8.2)

Built-in `oidc_login` authenticator; endpoints from the provider's `.well-known/openid-configuration`. Needs
`symfony/http-client` and `web-token/jwt-library`; callback `/oidc/callback` (routes from the Flex recipe).

```yaml
security:
    providers:
        oidc_users: { oidc: ~ }
    firewalls:
        main:
            provider: oidc_users
            oidc_login:
                provider_uri: '%env(OIDC_PROVIDER_URI)%'
                client_id: '%env(OIDC_CLIENT_ID)%'
                client_authentication: { client_secret_basic: '%env(OIDC_CLIENT_SECRET)%' }
                scope: ['openid', 'profile', 'email']
```

### Doctrine entity discovery and #[Encrypted] columns (8.2)

`#[Entity]`/`#[MappedSuperclass]` classes found by the container scan are tagged `doctrine.orm.entity`; DoctrineBundle
3.4 registers them, so `mappings`/`auto_mapping` can go (Doctrine ORM 3.6+; remove `exclude: '../src/Entity/'`). The
new KeyManagement component's `#[Encrypted(key: 'customer.contact')]`
(`Symfony\Component\KeyManagement\Bridge\DoctrineOrm\Attribute\Encrypted`) encrypts a mapped property transparently.

### Messenger outbox and #[AsMessageMiddleware] (8.2)

Transport option `outbox: db_outbox` stores messages in a Doctrine transport
(`db_outbox: 'doctrine://default?queue_name=outbox'`) inside the business transaction; a relay worker
(`messenger:consume <outbox>`) forwards them. Same DB connection required; ordering not guaranteed.
`#[AsMessageMiddleware(bus: 'command.bus', after: 'validation')]` registers middleware (`before:` also available).

### Listener ordering and compiled dispatcher (8.2)

`#[AsEventListener(before: LocaleListener::class.'::onKernelRequest')]` / `after:` (also tagged services, decorators,
Doctrine listeners, Messenger handlers) order listeners at compile time. Runtime `addListener()`, `addSubscriber()`,
`removeListener()`, `removeSubscriber()` on the shared `event_dispatcher` are **deprecated** (check functional tests) →
register services or use `ScopedEventDispatcher`.

### trans_html filter (8.2)

Translations use attribute-less pseudo-tags mapped to real elements in the template; everything else is escaped (no
`|raw`); `script`/`style` not allowed.

```twig
{# auth_prompt: 'Please <signin_link>sign in</signin_link>.' #}
{{ 'auth_prompt'|trans_html(tags: {signin_link: {tag: 'a', attr: {href: path('login')}}}) }}
```

### Smaller additions (8.2)

- `#[MapEntity(class: Post::class, mapping: ['authorId' => 'author'])] array $posts` uses `findBy()`; no match → `[]`
  (not 404). Also union/intersection types, more `#[MapQueryParameter]`/`#[MapRequestHeader]` types, closures.
- Logout via POST: route `methods: [POST]` plus Twig `logout_button('Sign out')` / `logout_form()` (CSRF included);
  `impersonation_button()` / `impersonation_exit_button()`.
- Role-hierarchy wildcards (`ROLE_BLOG_*: ROLE_BLOG_READER`; only `ROLE_*_FOO` or trailing `*`; patterns, never roles);
  `debug:roles`; `current_user()` in constraints (`'value != current_user()?.getEmail()'`) and `#[MapEntity]`
  expressions (DoctrineBundle 3.4).
- `#[EntityExists(entityClass: User::class)]` (`Symfony\Bridge\Doctrine\Validator\Constraints`): `null`/`''` are valid,
  combine with `NotBlank`; also new `Cron` and `Audio` constraints.
- `MessengerAssertionsTrait` (`in-memory://`): `assertQueuedMessageCount(1, 'async', Foo::class)`,
  `static::consumeQueuedMessages('async')`; `ClockMock` follows `MockClock`; with `framework.test` hashers use minimal
  cost and `NotCompromisedPassword` accepts all (recipe `when@test` blocks removable).
- HTTP recorder: `http_client.recorder: true` + `#[UseRecord]` (`Symfony\Bridge\PhpUnit\Attribute\UseRecord`); record
  with `SYMFONY_HTTP_RECORDER=missing vendor/bin/phpunit`; unknown requests throw `HarEntryNotFoundException`.
- Single-use signed URLs: `$uriSigner->sign($url, new \DateInterval('PT30M'), $user->getPassword())` and
  `verify($request, $user->getPassword())`; the `$version` value is signed but not in the URL.
- `#[RateLimit('api', exposeHeaders: true)]` adds `X-RateLimit-Limit/Remaining/Reset` (responses become private); off by
  default, do not enable for login/password-reset limiters.
- Debug mode + symfony/yaml writes `config/schema.json` (`# yaml-language-server: $schema=../schema.json`).
- `debug:autoconfiguration [filter]`; `debug:container --env-vars` gains a `Used` column and lists unread `.env` vars.

---

## Sources

- Release pages: https://symfony.com/releases (per version `https://symfony.com/releases/X.Y` and `X.Y.json`)
- Release announcements (`https://symfony.com/blog/symfony-X-Y-0-released`), e.g.
  https://symfony.com/blog/symfony-7-4-0-released, https://symfony.com/blog/symfony-8-2-0-released
- Curated feature posts: https://symfony.com/blog/symfony-6-3-curated-new-features,
  https://symfony.com/blog/symfony-7-1-curated-new-features, https://symfony.com/blog/symfony-7-2-curated-new-features,
  https://symfony.com/blog/symfony-7-3-curated-new-features, https://symfony.com/blog/symfony-7-4-curated-new-features
- "Living on the Edge" categories: https://symfony.com/blog/category/living-on-the-edge/7.0-6.4,
  https://symfony.com/blog/category/living-on-the-edge/8.0-7.4,
  https://symfony.com/blog/category/living-on-the-edge/8.1, https://symfony.com/blog/category/living-on-the-edge/8.2
- Beta changelogs: https://symfony.com/blog/symfony-7-0-0-beta1-released,
  https://symfony.com/blog/symfony-8-0-0-beta1-released
- UPGRADE files: https://github.com/symfony/symfony/blob/6.4/UPGRADE-6.4.md,
  https://github.com/symfony/symfony/blob/7.0/UPGRADE-7.0.md,
  https://github.com/symfony/symfony/blob/8.0/UPGRADE-8.0.md,
  https://github.com/symfony/symfony/blob/8.1/UPGRADE-8.1.md,
  https://github.com/symfony/symfony/blob/8.2/UPGRADE-8.2.md
- Type declarations in 7.0: https://symfony.com/blog/symfony-7-0-type-declarations
- Docs roots: https://symfony.com/doc/6.4/, https://symfony.com/doc/7.4/, https://symfony.com/doc/8.0/
