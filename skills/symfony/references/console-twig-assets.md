# Console Commands, Twig, AssetMapper

Load this file when writing console commands, Twig extensions and templates, or setting up AssetMapper.

## Console Commands

### Invokable Commands (7.3+, recommended)

No base class, no `configure()`: arguments and options are typed `__invoke()` parameters.

```php
use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Attribute\Option;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(name: 'app:import-users', description: 'Import users from CSV file')]
final class ImportUsersCommand
{
    public function __construct(private readonly UserImporter $importer)
    {
    }

    public function __invoke(
        SymfonyStyle $io,
        #[Argument(description: 'Path to CSV file')] string $file,
        #[Option(description: 'Do not persist changes')] bool $dryRun = false,   // --dry-run
    ): int {
        if (!is_file($file)) {
            $io->error("File not found: {$file}");

            return Command::FAILURE;
        }

        $this->importer->import($file, $dryRun);
        $io->success('Import completed.');

        return Command::SUCCESS;
    }
}
```

- Names derive from the parameter in kebab-case (`$dryRun` → `--dry-run`); `name:` overrides it.
- Options always need a default; an argument with a default is optional.
- **7.4:** backed enums as argument/option types, input DTOs via `#[MapInput]`, prompts via `#[Ask]` / `#[Interact]`.
- **8.1:** `#[AsCommand]` on methods: several related commands in one class sharing one constructor.
- **8.0:** `Application::add()` is removed, use `addCommand()`.

### Classic Commands (before 7.3)

```php
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:import-users',
    description: 'Import users from CSV file',
)]
class ImportUsersCommand extends Command
{
    protected function configure(): void
    {
        $this
            ->addArgument('file', InputArgument::REQUIRED, 'Path to CSV file')
            ->addOption('dry-run', null, InputOption::VALUE_NONE, 'Do not persist changes');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $file = $input->getArgument('file');
        $dryRun = $input->getOption('dry-run');

        if (!file_exists($file)) {
            $io->error("File not found: {$file}");
            return Command::FAILURE;
        }

        $io->progressStart(100);
        // ... process
        $io->progressFinish();

        $io->success('Import completed.');
        return Command::SUCCESS;
    }
}
```

---

## Twig (Templating)

### Custom Extension via Attributes (7.3+, recommended)

No `AbstractExtension`, no `getFilters()`; extensions are lazy-loaded.

```php
use Twig\Attribute\AsTwigFilter;
use Twig\Attribute\AsTwigFunction;

final class AppExtension
{
    #[AsTwigFilter('price')]
    public function formatPrice(int $cents, string $currency = 'EUR'): string
    {
        return number_format($cents / 100, 2, ',', '.') . ' ' . $currency;
    }

    #[AsTwigFunction('app_version')]
    public function getVersion(): string
    {
        return '2.0.0';
    }
}
```

### Custom Extension (before 7.3)

```php
use Twig\Extension\AbstractExtension;
use Twig\TwigFilter;
use Twig\TwigFunction;

class AppExtension extends AbstractExtension
{
    public function getFilters(): array
    {
        return [
            new TwigFilter('price', $this->formatPrice(...)),
        ];
    }

    public function getFunctions(): array
    {
        return [
            new TwigFunction('app_version', $this->getVersion(...)),
        ];
    }

    public function formatPrice(int $cents, string $currency = 'EUR'): string
    {
        return number_format($cents / 100, 2, ',', '.') . ' ' . $currency;
    }

    public function getVersion(): string
    {
        return '2.0.0';
    }
}
```

### Template Patterns

```twig
{# Template inheritance #}
{% extends 'base.html.twig' %}

{% block title %}Product Detail{% endblock %}

{% block body %}
    <h1>{{ product.name }}</h1>
    <p>{{ product.price|price }}</p>

    {# Conditionals #}
    {% if product.stock > 0 %}
        <span class="badge bg-success">{{ 'product.in_stock'|trans }}</span>
    {% endif %}

    {# Loops #}
    {% for review in product.reviews %}
        <div>{{ review.text|nl2br }}</div>
    {% else %}
        <p>{{ 'product.no_reviews'|trans }}</p>
    {% endfor %}

    {# Include partial #}
    {{ include('product/_sidebar.html.twig') }}
{% endblock %}
```

---

## AssetMapper (Modern JS without Webpack)

Since Symfony 6.3, AssetMapper replaces Webpack Encore for projects that don't need a build step.

```bash
bin/console importmap:require lodash               # add JS dependency
bin/console asset-map:compile                       # compile for production
```

```twig
{# base.html.twig #}
{% block importmap %}{{ importmap('app') }}{% endblock %}
```

```javascript
// assets/app.js
import './bootstrap.js';
import { debounce } from 'lodash';
```

---

