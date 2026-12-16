# agentic-webdev

Skills and coding rules for AI coding agents. The skills follow the open Agent
Skills standard (agentskills.io) and work in Claude Code, Cursor, OpenAI Codex,
GitHub Copilot, Gemini CLI, opencode and ~70 further agents. The rules are
binding coding standards.

## Installation

```bash
git clone git@github.com:alpham8/agentic-webdev.git
cd agentic-webdev
./install.sh
```

The installer detects which agents you have and installs **rules and skills
together**. That pairing is deliberate: skills are recommendations an agent may
follow, rules are binding. If you already have rules, skills, hooks, or an
instruction file installed, `install.sh` backs the existing files up into a
timestamped directory before overwriting anything, and prints where.

### Other agents

```bash
npx skills add alpham8/agentic-webdev --agent '*' -g
```

> **`npx skills add` installs skills only.** The binding coding rules come
> solely from `install.sh`. Pulling skills alone gives you recommendations
> without the rules that constrain them.

**A note on GitHub Copilot.** Copilot reads skills from `~/.copilot/skills` and
`~/.agents/skills`, so `npx skills add` serves it. Its instructions, however, are
repository-scoped — `.github/copilot-instructions.md`, `AGENTS.md`, or
`.github/instructions/*.instructions.md`, all committed into a repository. There is
no file-based user-global mechanism, so the binding rules cannot be installed for
Copilot the way they are for the three agents above; commit them into the
repository instead.

## Why This Exists

AI models are trained on the internet. The internet contains plenty of low-quality, insecure, and outdated code. To get consistently better output from AI coding assistants, you need to guide them with tools and instructions.

I quickly discovered that a single instruction file (`CLAUDE.md`, `AGENTS.md`, …) is not the right approach for implementing all my rules and techniques. The ecosystem already has many excellent skills, plugins, and hooks — but they are scattered across dozens of repositories, marketplaces, and blog posts. Finding, evaluating, and combining them takes hours.

**This is a curated, ready-to-use collection with a one-command installer.**

### Top Features

- **Frontend Design Skills** — Animation engineering (timing, easing, springs), UI audit & redesign workflow (anti-AI-slop patterns), typography, colour systems, micro-interactions
- **Shopware Skills (25)** — Entry-point skill routes to DAL, services and extension events, storefront, themes, apps, administration (Vite, Meteor), CMS elements, checkout and payments, flows and rules, content/SEO, shopware-cli, testing, deployment, version compatibility & EOL dates, upgrade playbook, hosting & performance configuration (incl. PaaS), security plugin, troubleshooting, B2B, Shopware 5 (EOL, safefive) and the 5→6 Migration Assistant, Composable Frontends, DDEV commands, dustin/shopware-utils
- **Symfony Skills** — Full framework coverage + project scaffolding blueprint (Vite, DDEV, i18n, CAPTCHA, deploy)
- **PHP Skills** — Modern PHP 8.0–8.4, strict typing, security (OWASP Top 10), PSR standards
- **ECMAScript Skills** — TypeScript type system, Vue 2/3, Svelte 5, async patterns, decorators
- **Content Testing** — Deep assertion skill ensuring tests verify actual content, not just status codes. 4-level depth pyramid, checklists for pages, APIs, feeds, forms, SEO, i18n
- **Accessibility** — WCAG 2.1 AA checklist, keyboard navigation, ARIA, form accessibility
- **20 Coding Rules** — PER Coding Style (PSR-12 compatible) baseline, security, type safety, clean code, performance, testing, git workflow, CSS Box Model ordering, C++ conventions
- **3 German Writing Skills** — Technical colleague voice, product copywriter, marketing copywriter (sales-psychology, trust ladder, anti-AI-slop)
- **SEO Skill** — On-page SEO reference for blog posts and landing pages: SERP limits (title, meta, slug), heading hierarchy, image SEO, structured data (BlogPosting, BreadcrumbList, FAQPage), Open Graph, E-E-A-T, Core Web Vitals, German SEO specifics (umlauts, Flesch DE, hreflang DACH)
- **5 Safety Hooks** — Format-on-save, static analysis, type checking, destructive command guard, context-mode plugin cache self-heal

## What's Included

| Path | Purpose |
|---|---|
| `install.sh` | Detects installed agents (Claude Code, opencode, Qwen Code) and installs rules and skills for each, backing up existing files first |
| `rules/` | 20 rule files — binding coding standards, tool-independent |
| `skills/` | 31 domain-specific reference skills, tool-independent (Agent Skills standard) |
| `adapters/claude/` | Claude Code specifics: `CLAUDE.md`, `settings.json`, hooks |
| `adapters/opencode/` | opencode specifics: `AGENTS.md`, `opencode.json`, plugin hooks (OpenCode 2 plugin API; V1 plugins do not load in V2) |
| `adapters/qwen/` | Qwen Code specifics: `QWEN.md` with the rule imports |
| `scripts/` | Validation scripts for this repository's own rules and skills (not installed into projects) |

### Hooks

| Script | Trigger | Effect |
|---|---|---|
| `guard-bash.sh` | Before every Bash command | Blocks destructive patterns (`rm -rf /`, `dd of=/dev/…`, force-push to main, etc.) |
| `format-on-save.sh` | After Write / Edit | Runs PHP-CS-Fixer (PHP) or Prettier (TS/JS/Vue/CSS) if available in project |
| `phpstan-check.sh` | After Write / Edit on `*.php` | Runs PHPStan if `vendor/bin/phpstan` exists (non-blocking warning) |
| `tsc-check.sh` | After Write / Edit on `*.ts` / `*.tsx` | Runs TypeScript type-check if `tsconfig.json` exists (non-blocking warning) |
| `context-mode-cache-heal.mjs` | On session start | Repairs stale context-mode plugin cache install paths (symlinks, version-path normalization), honouring `CLAUDE_CONFIG_DIR` |

### Scripts

| Script | Purpose | Exit codes |
|---|---|---|
| `validate-skills.sh` | Validates every skill against the Agent Skills spec: frontmatter present, `name` matches its directory and obeys the charset and 64-character limit, `description` within 1024 characters, `SKILL.md` correctly cased, no loose `.md` files in `skills/`. Warns on skills over 500 lines. | `0` clean, `1` violation, `2` usage error |
| `check-sync.sh` | Checks for drift between the adapters: the dangerous-command patterns and Prettier extensions shared between the shell hooks and `plugins/hooks.ts`, and that every file in `rules/` is wired into all three adapters (`adapters/claude/CLAUDE.md`, `adapters/opencode/opencode.json`, `adapters/qwen/QWEN.md`) with no dangling references in the other direction. | `0` clean, `1` drift |

### Skills

| Skill | Description |
|---|---|
| `php` | Modern PHP 8.0-8.4, strict typing, enums, readonly, OOP, PSR standards, security (LFI/RFI, SQL injection, XSS, CSRF, sessions, passwords, uploads, OWASP Top 10) |
| `symfony` | Symfony framework components: DI, events, routing, forms, serializer, validator, messenger, mailer, security, cache, console, Twig, Doctrine, real-world patterns |
| `symfony-project-setup` | Project scaffolding blueprint: directory structure, bundles, services, Vite/pentatrion, DDEV, PHPUnit, i18n, Altcha CAPTCHA, deploy scripts |
| `shopware` | Entry point: architecture, plugin concept, and which Shopware skill covers which task |
| `shopware-dal` | Data Abstraction Layer, EntityExtension, custom fields |
| `shopware-services` | Event subscribers, Store API routes, service decoration, scheduled tasks, `config.xml` |
| `shopware-storefront` | Controllers, pages, Twig blocks, storefront JavaScript |
| `shopware-administration` | Administration Vue components, modules, overrides, 6.7 Vite build, Meteor components, one plugin for 6.6 and 6.7 |
| `shopware-cms-elements` | Custom CMS elements and blocks (Erlebniswelten) |
| `shopware-deployment` | static-plugins, Store as Composer repository, `shopware/conflicts` via Shopware's own repository, partner wildcards |
| `shopware-versions` | Compatibility matrix (PHP, DB, Node, search), release cadence and EOL dates, breaking changes up to 6.7, 6.8 preview, Vue 2 to Vue 3 admin migration |
| `shopware-upgrade` | Field-tested update playbook: preparation, composer and Flex recipes, `plugin:update` gaps, silent theme/storefront regressions, admin Vite builds, deployment and maintenance windows |
| `shopware-hosting` | Recommended stack, php.ini, security best practices, incident response, Deployment Helper; references for cluster/Redis/cache/queue/S3/staging configuration and PaaS / PaaS Native |
| `shopware-troubleshooting` | Something does not take effect: Twig overrides, JS plugins, cache, install and upgrade failures, gotchas |
| `shopware5` | Shopware 5: Enlight, Smarty, hooks, end of life and safefive, 5.5/5.6 → 5.7.20 update runbook, SW5-vs-SW6 |
| `shopware-composable-frontends` | Headless frontends |
| `shopware-ddev` | Shopware-specific DDEV setup (Elasticsearch, Redis, Varnish, Mailpit) |
| `shopware-utils` | dustin/shopware-utils library (sub-bundles, auto-resources, configuration objects) |
| `shopware-security-plugin` | Shopware 6 Security Plugin in Composer shops: version matrix, first install, fast updates on security releases, no auto-update, `composer audit` ignores, handling Shopware security notices |
| `shopware-apps` | App system: plugin-vs-app decision, manifest, registration and signatures, app scripts, webhooks, gateways, payments, Meteor Admin SDK |
| `shopware-themes` | Themes: `theme.json`, config fields and snippet translations, SCSS variable order, inheritance, assets, build commands |
| `shopware-checkout` | Cart collectors/processors, line items, tax providers, `AbstractPaymentHandler`, state machine, cart locking, documents v2 |
| `shopware-flow-rules` | Flow Builder actions and triggers, deferred flow execution, custom Rule Builder conditions and scopes |
| `shopware-content-seo` | SEO URL routes, sitemap providers, robots.txt events, mail templates, media and stock extension points, agentic files |
| `shopware-cli` | Official CLI: project create/ci/upgrade/dump/validate/fix, extension build/package/validate, Store upload, CI usage, DDEV integration |
| `shopware-testing` | PHPUnit setup and core test guidelines, fakes, feature flags in tests, fixture bundle, Acceptance Test Suite on the DDEV Playwright add-on, 6.8 test runs |
| `shopware-b2b` | B2B Components vs. legacy B2B Suite, Commercial licensing and bundles, feature toggles, Suite → Components migration |
| `shopware-migration-assistant` | Shopware 5 → 6 Migration Assistant: connections, gateways, premapping, runs and error resolution, delta runs, extending profiles |
| `vue` | Vue 2 Options API + Vue 3 Composition API, script setup, reactivity, props/emits, slots, Pinia, TypeScript integration, Shopware Admin patterns |
| `svelte` | Svelte 5 runes ($state, $derived, $effect, $props), TypeScript, mounting in Symfony/Twig apps, lifecycle, transitions, real-world patterns |
| `typescript` | Type system, generics, utility types, type guards, discriminated unions, decorators (TC39 + legacy), tsconfig, DOM typing, async patterns |
| `csharp` | Modern C# 12/13, records, pattern matching, nullable refs, LINQ, async/await, sealed classes, primary constructors |
| `aspnet-core` | ASP.NET Core 9 Minimal APIs, DI, middleware, EF Core, SignalR, JWT auth, caching, MassTransit, rate limiting, Docker |
| `ddev` | DDEV as the runtime for every project (also non-web: Node CLI, Python, test repos): commands, full `config.yaml` reference, generic webserver, persistence rules, web-build Dockerfiles, daemons and exposed ports, hooks, custom commands, add-ons, troubleshooting via `ddev utility` |
| `playwright` | Playwright exclusively via the DDEV add-on `Lullabot/ddev-playwright`: setup in web and non-web projects, base URLs, `ddev playwright` test/codegen/report/UI/trace, KasmVNC for headed runs, screenshots, Playwright MCP inside the DDEV web container |
| `mixxx-cpp` | Mixxx DJ software C++ development: conventions, architecture patterns (beat system, waveform rendering, protobuf serialization, analyzer pipeline), rendergraph pitfalls, build/test and PR workflow |
| `ui-animation-engineering` | Production-grade animation decisions: timing tables, easing rules, spring vs duration, transform-origin, interruptibility, stagger patterns, Sonner principles (based on Emil Kowalski) |
| `ui-audit-redesign` | Systematic UI audit & upgrade workflow: Scan/Diagnose/Fix, anti-AI-slop patterns, typography/colour/layout/states audit, fix priority order, pre-output checklist (based on Taste Skill & Impeccable) |
| `content-testing` | Deep assertion skill for tests: 4-level assertion depth pyramid (response → structure → content → semantics), checklists for web pages, APIs, RSS/XML, forms, SEO, multilingual, pagination. Prevents status-code-only tests. |
| `tech-colleague-de` | German technical writing voice: PR descriptions, READMEs, bug reports, technical emails. Direct, specific, no filler. Anti-AI-slop rules (no em dash, no uniform sentence length, no passive-as-courtesy). |
| `copywriter-de` | German product copywriter: product descriptions, feature announcements, technical blog posts. Benefit-first, concrete numbers, specific CTAs. Anti-AI-slop pattern kills. |
| `marketing-copywriter-de` | German sales copywriter for non-technical readers: homepage, landing pages, booking pages. 7-step trust ladder (AIDA/PAS/BAB), CRAVENS social proof, objection removal, micro-commitment CTAs. Sales-psychology-driven structure. |
| `seo` | On-page SEO reference: SERP pixel/character limits (title, meta description, slug), heading hierarchy, image SEO, internal/external linking, content structure, structured data (BlogPosting, BreadcrumbList, FAQPage), Open Graph, E-E-A-T, Core Web Vitals, XML sitemap, content freshness, German SEO (umlauts, Flesch DE, hreflang DACH). Includes full blog post checklist. |
| `wondelai` | Directory of 24 curated software-engineering and UX reference skills, listed individually below |
| `wondelai/clean-code` | Clean Code principles (Martin) |
| `wondelai/clean-architecture` | Clean Architecture (Martin) |
| `wondelai/domain-driven-design` | DDD building blocks, bounded contexts |
| `wondelai/refactoring-patterns` | Refactoring catalog (Fowler) |
| `wondelai/software-design-philosophy` | Philosophy of Software Design (Ousterhout) |
| `wondelai/pragmatic-programmer` | Pragmatic Programmer principles |
| `wondelai/release-it` | Production-readiness, stability patterns |
| `wondelai/high-perf-browser` | Browser performance, Core Web Vitals |
| `wondelai/system-design` | System design fundamentals |
| `wondelai/ddia-systems` | Designing Data-Intensive Applications |
| `wondelai/refactoring-ui` | Visual hierarchy, spacing systems, colour palettes (Wathan & Schoger) |
| `wondelai/ux-heuristics` | Usability evaluation: Krug's laws + Nielsen's 10 heuristics |
| `wondelai/web-typography` | Typeface selection, pairing, responsive typography (Santa Maria) |
| `wondelai/design-everyday-things` | Affordances, signifiers, constraints, feedback, conceptual models (Norman) |
| `wondelai/microinteractions` | Triggers, rules, feedback, loops for interaction polish (Saffer) |
| `wondelai/top-design` | Award-winning web design: typography, motion, scroll, composition |
| `wondelai/gestalt-ui` | 13 Gestalt principles applied to UI design (custom) |
| `wondelai/laws-of-ux` | Behavioural UX laws: Fitts, Hick, Miller, Jakob, Doherty, etc. (custom) |
| `wondelai/ui-patterns` | Scanning patterns, component patterns, UI decision reference (custom) |
| `wondelai/ux-design-principles` | Combined UX design theory: hierarchy, scanning, forms, buttons (custom) |
| `wondelai/html-accessibility` | Accessible HTML: labels, ARIA, keyboard nav, WCAG checklist (custom) |
| `wondelai/cro-methodology` | Conversion rate optimisation (Blanks & Jesson) |
| `wondelai/improve-retention` | Behaviour design for retention using B=MAP (Fogg) |
| `wondelai/hooked-ux` | Habit-forming product design: Hook Model (Eyal) |

### MCP Servers

| Server | Package | Purpose |
|---|---|---|
| `context7` | `@upstash/context7-mcp` | Up-to-date library documentation |
| `playwright-chromium` | `@playwright/mcp` | Browser automation (Chromium), runs inside the project's DDEV web container via `ddev exec` — needs the `Lullabot/ddev-playwright` add-on (see `playwright` skill) |
| `playwright-firefox` | `@playwright/mcp` | Same as above with Firefox |
| `mysql` | `@benborla29/mcp-server-mysql` | MySQL / MariaDB queries (read-only by default) |
| `github` | `@modelcontextprotocol/server-github` | GitHub API (issues, PRs, repos) |

#### Optional: Jira MCP Server

To enable Claude to read and create Jira issues, add this block to the `mcpServers` section of your `~/.claude/settings.json`:

```json
"jira": {
    "command": "npx",
    "args": ["-y", "mcp-atlassian"],
    "env": {
        "JIRA_URL": "https://your-org.atlassian.net",
        "JIRA_USERNAME": "your@email.com",
        "JIRA_API_TOKEN": "your-api-token"
    }
}
```

Generate an API token at: Atlassian Account → Security → API tokens

---

## System Requirements

Works on **Linux** (Ubuntu, openSUSE, Fedora, etc.) and **macOS**. Homebrew is used as the universal package manager across both platforms.

### 1 — Install Homebrew

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

Follow the post-install instructions to add Homebrew to your PATH:

**macOS** (Apple Silicon):
```bash
echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
source ~/.zprofile
```

**macOS** (Intel):
```bash
echo 'eval "$(/usr/local/bin/brew shellenv)"' >> ~/.zprofile
source ~/.zprofile
```

**Linux** (Ubuntu, Debian, Fedora, openSUSE, etc.):
```bash
echo 'eval "$(/home/linuxbrew/.linuxbrew/bin/brew shellenv)"' >> ~/.bashrc
source ~/.bashrc
```

### 2 — Install Claude Code

```bash
brew install claude-code
```

### 3 — Install System Dependencies

#### Required

**Ubuntu / Debian:**
```bash
sudo apt-get install -y jq nodejs npm
```

**openSUSE:**
```bash
sudo zypper install -y jq nodejs20 npm20
```

**Fedora:**
```bash
sudo dnf install -y jq nodejs npm
```

**macOS:**
```bash
brew install jq node
```

> **Note:** Node.js 20+ is required for MCP servers (npx) and JS/TS projects. If your distro ships an older version, install via [NodeSource](https://github.com/nodesource/distributions) or [nvm](https://github.com/nvm-sh/nvm).

#### Optional (per-project, installed inside DDEV containers)

The hook scripts auto-detect formatters and linters from the project's `vendor/` and `node_modules/` directories. No global installation is needed:

- **PHP-CS-Fixer** — `composer require --dev friendsofphp/php-cs-fixer`
- **PHPStan** — `composer require --dev phpstan/phpstan`
- **Prettier** — `npm install --save-dev prettier`
- **TypeScript** — `npm install --save-dev typescript`

### 4 — Install DDEV (recommended for PHP projects)

**Linux:**
```bash
# Install Docker first if not present
# Ubuntu/Debian:
sudo apt-get install -y docker.io
# openSUSE:
sudo zypper install -y docker
# Fedora:
sudo dnf install -y docker

sudo usermod -aG docker $USER
newgrp docker
```

**macOS:**
```bash
# Install Docker Desktop from https://www.docker.com/products/docker-desktop/
# Or use Colima as a lightweight alternative:
brew install colima docker
colima start
```

**Then install DDEV (all platforms):**
```bash
brew install ddev/ddev/ddev
```

Or follow the official guide: https://ddev.readthedocs.io/en/stable/users/install/ddev-installation/

### 5 — Install tmux (for Claude Code teammate mode)

**Ubuntu / Debian:**
```bash
sudo apt-get install -y tmux
```

**openSUSE:**
```bash
sudo zypper install -y tmux
```

**Fedora:**
```bash
sudo dnf install -y tmux
```

**macOS:**
```bash
brew install tmux
```

### 6 — Install claude-mem Dependencies (optional)

The [claude-mem](https://github.com/thedotmack/claude-mem) plugin requires **bun** (JavaScript runtime) and **uv** (Python package manager by Astral).

#### bun

Install via Homebrew / Linuxbrew (all platforms):
```bash
brew install bun
```

#### uv (Python package manager)

**Ubuntu / Debian** (via Astral's standalone installer):
```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

> Ubuntu does not ship uv in its apt repos. The Astral installer is the officially recommended method. Alternatively: `sudo snap install astral-uv --classic`

**openSUSE Tumbleweed** (in the official repos):
```bash
sudo zypper install -y uv
```

**openSUSE Leap** (via devel:languages:python OBS repo):
```bash
sudo zypper addrepo https://download.opensuse.org/repositories/devel:/languages:/python/openSUSE_Leap_15.6/devel:languages:python.repo
sudo zypper refresh
sudo zypper install -y uv
```

**Fedora:**
```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

**macOS:**
```bash
brew install uv
```

---

### Running `install.sh`

Once the prerequisites above are installed, run `./install.sh` from the cloned
repository root (see [Installation](#installation) at the top of this
document). It copies rules and skills into `~/.claude` for Claude Code,
`~/.config/opencode` for opencode and `~/.qwen` for Qwen Code — only for the
agents it actually detects. Anything it is about to replace is backed up first
to a timestamped `backup-<date>` directory.

An existing `settings.json` is **not** overwritten — merge manually.

An existing `opencode.json` is **kept**, but its `instructions` array is
extended in place: the installer uses `jq` to find rules that are on disk yet
not wired up, and appends only those. Your own entries, ordering, provider
blocks, permissions and MCP servers stay byte-identical, and a
`opencode.json.bak-<date>` is written before any change. Without `jq`, or if
the file is invalid JSON or has no `instructions` array, the installer leaves
it untouched and tells you what to add.

---

## Post-Install Configuration

### GitHub MCP Server

The GitHub MCP server needs a personal access token:

1. Create a token at: GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens
2. Required scopes: `Contents` (read), `Issues` (read/write), `Pull requests` (read/write), `Metadata` (read)
3. Export the token in your shell profile:

```bash
# Linux (bash):
echo 'export GITHUB_TOKEN=ghp_yourtoken' >> ~/.bashrc
source ~/.bashrc

# macOS (zsh):
echo 'export GITHUB_TOKEN=ghp_yourtoken' >> ~/.zprofile
source ~/.zprofile
```

### Jira MCP Server (optional)

See the [Optional: Jira MCP Server](#optional-jira-mcp-server) section under MCP Servers above for setup instructions.

### MySQL MCP Server

The MySQL MCP is pre-configured for DDEV's default credentials (`user: db`, `pass: db`, `host: 127.0.0.1`, `port: 3306`). DDEV maps the database port dynamically — check with `ddev describe` and adjust `MYSQL_PORT` in `settings.json` if needed.

Write operations are **disabled by default**. To enable, set `ALLOW_INSERT_OPERATION`, `ALLOW_UPDATE_OPERATION`, or `ALLOW_DELETE_OPERATION` to `"true"` in `settings.json`.

### Claude Code Plugins

The following plugins are pre-configured in `settings.json` and will be auto-installed by Claude Code on first launch:

- `superpowers` — skill system and agent tooling
- `ask-questions-if-underspecified` — clarifying question prompts
- `skill-improver` — skill quality feedback
- `claude-md-management` — CLAUDE.md file management
- `security-guidance` — security best practices
- `context7` — live library documentation
- `context-mode` — context window management
- `playwright` — **disabled**: it starts Playwright on the host; the `playwright-chromium` / `playwright-firefox` MCP servers run it inside DDEV instead
- `claude-mem` — persistent cross-session memory with tree-sitter code exploration

### Agent Browser (optional, outside of projects only)

[agent-browser](https://github.com/vercel-labs/agent-browser) is a native Rust CLI for browser automation via CDP (Chrome DevTools Protocol), with accessibility-tree snapshots and compact element references.

> **Not for project work.** Rule 10 makes Playwright via the DDEV add-on the only browser for projects: tests, looking at project pages and agent-driven browsing all go through the `playwright` skill and the `playwright-chromium` / `playwright-firefox` MCP servers inside DDEV. agent-browser runs a browser on the host, so it is limited to tasks that belong to no project — automating Electron desktop apps, Slack, or general web research. Its skill's advice to "prefer agent-browser over any built-in browser automation" does not apply to project work.

```bash
# Install as a skill
npx skills add https://github.com/vercel-labs/agent-browser --skill agent-browser
```

Load the documentation matching the installed version with `agent-browser skills get core` (`--full` for the complete command reference). Specialised modules: `agent-browser skills get electron`, `agent-browser skills get slack`.

### claude-mem (persistent memory)

[claude-mem](https://github.com/thedotmack/claude-mem) provides cross-session memory so Claude remembers context between conversations. It runs a lightweight worker service that captures observations during sessions and stores them in a local SQLite database.

**Key capabilities:**
- Automatic session observation (PostToolUse hook captures what you work on)
- Cross-session memory search (`/claude-mem:mem-search`)
- Tree-sitter-powered code exploration (`/claude-mem:smart-explore`) — AST-level structural search without reading full files
- Implementation plan creation and execution (`/claude-mem:make-plan`, `/claude-mem:do`)
- Knowledge agent for building topic-specific "brains" from observation history
- Timeline reports showing project development history
- Plugin version bump automation

**Installation** is handled automatically via `settings.json`. The plugin's hooks start the worker service on session start and capture observations transparently.

**Skills provided:**

| Skill | Description |
|---|---|
| `claude-mem:mem-search` | Search persistent memory database for past work |
| `claude-mem:smart-explore` | Token-optimized AST-based code search |
| `claude-mem:make-plan` | Create phased implementation plans with doc discovery |
| `claude-mem:do` | Execute plans using subagents |
| `claude-mem:knowledge-agent` | Build and query knowledge bases from observations |
| `claude-mem:timeline-report` | Generate narrative project history reports |
| `claude-mem:version-bump` | Automated semantic versioning and release workflow |

---

## Updating

To pull the latest configuration from this repo and reinstall:

```bash
git pull
./install.sh
```

Existing `settings.json` will not be overwritten. Delete `~/.claude/settings.json` first if you want a fresh install.

---

## Acknowledgements

This setup would not exist without the work of dozens of plugin authors, skill writers, designers, and engineers who freely share their craft with the community. **Thank you.** Most of what is in this repository is either a direct copy or a careful adaptation of someone else's idea — the curation is mine, the substance belongs to the people listed below.

If you find this useful, please go and star their original repositories first.

### Plugins & Marketplaces (configured in `settings.json`)

| Marketplace | Source | Plugins used |
|---|---|---|
| `claude-plugins-official` | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | `superpowers`, `claude-md-management`, `security-guidance`, `context7`, `playwright` |
| `trailofbits` | [trailofbits/skills](https://github.com/trailofbits/skills) | `ask-questions-if-underspecified`, `skill-improver` |
| `context-mode` | [mksglu/context-mode](https://github.com/mksglu/context-mode) | `context-mode` |
| `anthropic-agent-skills` | [anthropics/skills](https://github.com/anthropics/skills) | `example-skills` |
| `thedotmack` | [thedotmack/claude-mem](https://github.com/thedotmack/claude-mem) | `claude-mem` |

### Skills under `skills/`

| Skill(s) | Origin |
|---|---|
| `wondelai/*` (24 sub-skills: clean-code, clean-architecture, ddia-systems, system-design, refactoring-patterns, software-design-philosophy, pragmatic-programmer, release-it, high-perf-browser, refactoring-ui, ux-heuristics, web-typography, design-everyday-things, microinteractions, top-design, gestalt-ui, laws-of-ux, ui-patterns, ux-design-principles, html-accessibility, cro-methodology, improve-retention, hooked-ux, domain-driven-design) | [wondelai/skills](https://github.com/wondelai/skills) — full collection by Wondelai |
| `ui-audit-redesign` | Inspired by the `/polish` command from [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (see [impeccable.style](https://impeccable.style/)) |
| `ui-animation-engineering` | Based on [Emil Kowalski](https://emilkowal.ski/)'s design engineering writing (Sonner, Vaul) |
| `content-testing` | Authored for this repo |
| `tech-colleague-de`, `copywriter-de`, `marketing-copywriter-de` | Authored for this repo — see *Writing Skills* sources below |
| `seo` | Authored for this repo — see *SEO Skill* sources below |
| `php`, `symfony`, `symfony-project-setup`, `shopware`, `shopware-dal`, `shopware-services`, `shopware-storefront`, `shopware-administration`, `shopware-cms-elements`, `shopware-deployment`, `shopware-versions`, `shopware-troubleshooting`, `shopware5`, `shopware-composable-frontends`, `shopware-ddev`, `shopware-utils`, `shopware-security-plugin`, `shopware-upgrade`, `shopware-hosting`, `shopware-apps`, `shopware-themes`, `shopware-checkout`, `shopware-flow-rules`, `shopware-content-seo`, `shopware-cli`, `shopware-testing`, `shopware-b2b`, `shopware-migration-assistant`, `vue`, `svelte`, `typescript`, `csharp`, `aspnet-core`, `ddev`, `playwright`, `mixxx-cpp` | Authored for this repo, distilled from each project's official documentation |

### Writing Skills — Research Sources

The `rules/19-css.md` and the three German writing skills (`tech-colleague-de`, `copywriter-de`, `marketing-copywriter-de`) draw on:

**Anti-AI-slop pattern research:**
- [anti-ai-slop-writing](https://github.com/jalaalrd/anti-ai-slop-writing) — jalaalrd — 50+ banned words, 35+ banned phrases, 16 banned sentence openers, 10 structural patterns, punctuation tells; based on Carnegie Mellon (2025), Wikipedia's *Signs of AI Writing*, Buffer's 52M post analysis
- [avoid-ai-writing](https://github.com/conorbronsdon/avoid-ai-writing) — Conor Bronsdon — 42 documented pattern categories with before/after examples; 3-tier vocabulary replacement table (109 entries); structural detection v3.4

**Copywriting frameworks:**
- [Copywriting Formulas (Thrive Themes)](https://thrivethemes.com/copywriting-formulas/) — AIDA, PAS, BAB, TMNTU frameworks
- [PAS Framework (SaasFunnelLab)](https://www.saasfunnellab.com/essay/pas-copywriting-framework/) — Problem → Agitation → Solution structure
- [Social Proof & CRAVENS model (CXL)](https://cxl.com/blog/is-social-proof-really-that-important/) — Credible, Relevant, Attractive, Visual, Enumerated, Nearby, Specific
- [Landing Page Copywriting Tips (Jeremy Mac)](https://www.jeremymac.com/blogs/news/20-landing-page-copywriting-tips-that-convert-like-crazy-in-2025-beginner-friendly) — specificity, micro-commitments, hesitation removal

### SEO Skill — Research Sources

The `seo` skill was compiled from Google's official documentation and leading SEO industry sources (2025-2026):

**Google Official Documentation:**
- [Google Search Central — Article Structured Data](https://developers.google.com/search/docs/appearance/structured-data/article)
- [Google Search Central — URL Structure](https://developers.google.com/search/docs/crawling-indexing/url-structure)
- [Google Search Central — Mobile-First Indexing](https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing)
- [Google Search Central — Helpful Content](https://developers.google.com/search/docs/fundamentals/creating-helpful-content)
- [Google Search Central — Hreflang](https://developers.google.com/search/docs/specialty/international/localized-versions)
- [Google Search Central — Google Images Best Practices](https://developers.google.com/search/docs/appearance/google-images)

**Title & Meta Description:**
- [Zyppy — Meta Title Tag Length](https://zyppy.com/title-tags/meta-title-tag-length/) — character and pixel measurements
- [Search Engine Land — Title Tag Length](https://searchengineland.com/title-tag-length-388468) — desktop/mobile pixel limits
- [The Ocean Marketing — Title Tag Length Best Practices](https://theoceanmarketing.com/blog/title-tag-length-for-seo-best-practices/)
- [Scalenut — Meta Title Length Best Practices 2026](https://www.scalenut.com/blogs/meta-title-length-best-practices-2026)
- [MRS Digital — Meta Length Checker](https://mrs.digital/tools/meta-length-checker/) — pixel width tool

**Content Structure & Readability:**
- [SEO.co — Content Length](https://seo.co/content-length/) — word count benchmarks by content type
- [Lovable.dev — Blog Post Length Guide](https://lovable.dev/guides/how-long-should-blog-post-be-data-backed-guide) — data-backed length analysis
- [Yoast — Flesch Reading Ease Score](https://yoast.com/flesch-reading-ease-score/) — readability scoring
- [Yoast — How to Use Headings](https://yoast.com/how-to-use-headings-on-your-site/) — heading hierarchy rules
- [Conductor — Headings for SEO](https://www.conductor.com/academy/headings/) — semantic heading structure

**URL & Slug:**
- [Slug Genius — URL Slug Best Practices](https://sluggenius.com/blog/url-slug-best-practices) — length, format, keyword placement
- [Shopify — SEO-Friendly URLs](https://www.shopify.com/blog/seo-url)

**Structured Data & Open Graph:**
- [Search Engine Zine — Article vs Blog Schema](https://searchenginezine.com/technical/schema/article-vs-blog-schema/) — BlogPosting vs Article schema
- [Open Graph Protocol](https://ogp.me/) — OG specification
- [Ahrefs — Open Graph Meta Tags](https://ahrefs.com/blog/open-graph-meta-tags/) — practical OG guide

**Image SEO:**
- [AltText.ai — Image Alt Text SEO Best Practices](https://alttext.ai/blog/image-alt-text-seo-best-practices) — alt text length and AI citations
- [Digital Applied — Image SEO Guide 2026](https://www.digitalapplied.com/blog/image-seo-complete-optimization-guide-2026) — format priority, lazy loading

**Internal Linking:**
- [Upward Engine — Internal Linking Best Practices](https://upwardengine.com/internal-linking-best-practices-seo/) — density and link equity
- [Traffic Think Tank — Internal Linking](https://trafficthinktank.com/internal-linking-best-practices/) — anchor text strategy

**Core Web Vitals:**
- [CoreWebVitals.io](https://www.corewebvitals.io/core-web-vitals) — current pass rate data
- [Mewa Studio — SEO Core Web Vitals 2026](https://www.mewastudio.com/en/blog/seo-core-web-vitals-2026) — INP, LCP, CLS thresholds

**E-E-A-T:**
- [BKND Development — EEAT SEO Strategy 2026](https://www.bknddevelopment.com/seo-insights/eeat-seo-strategy-2026-content-quality-signals/) — content quality signals
- [Search Engine Land — Google E-E-A-T for SEO](https://searchengineland.com/guide/google-e-e-a-t-for-seo) — comprehensive E-E-A-T guide

**German SEO:**
- [WebCertain — Umlauts in German SEO](https://blog.webcertain.com/do-umlauts-matter-how-to-handle-the-most-annoying-characters-in-german-seo-2/10/04/2014/) — umlaut handling in URLs
- [Nikolai Sroka — Flesch Index Lesbarkeit](https://nikolai-sroka.de/flesch-index-lesbarkeit-verbessern/) — German Flesch adaptation
- [Seokratie — SEO-Faktor Lesbarkeit](https://www.seokratie.de/seo-faktor-lesbarkeit/) — readability as ranking factor
- [Outreach Monks — Hreflang SEO](https://outreachmonks.com/hreflang-seo/) — DACH hreflang implementation

**Existing Claude Code SEO Skills (inspiration):**
- [AgriciDaniel/claude-seo](https://github.com/AgriciDaniel/claude-seo) — universal SEO skill with 25 sub-skills
- [aaron-he-zhu/seo-geo-claude-skills](https://github.com/aaron-he-zhu/seo-geo-claude-skills) — 20 SEO & GEO skills with CORE-EEAT framework
- [aevans-eng/seo-skill](https://github.com/aevans-eng/seo-skill) — lightweight SEO skill for static sites

---

### Foundational standards & literature

The `rules/` baseline and several skills draw heavily on:

- [PER Coding Style 3.1](https://www.php-fig.org/per/coding-style/), successor of [PSR-12 — Extended Coding Style](https://www.php-fig.org/psr/psr-12/)
- [WCAG 2.1 AA](https://www.w3.org/TR/WCAG21/)
- [Conventional Commits](https://www.conventionalcommits.org/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Refactoring UI](https://www.refactoringui.com/) — Adam Wathan & Steve Schoger
- *Clean Code* / *Clean Architecture* — Robert C. Martin
- *The Pragmatic Programmer* — Hunt & Thomas
- [*A Philosophy of Software Design*](https://web.stanford.edu/~ouster/cgi-bin/book.php) — John Ousterhout
- [*Designing Data-Intensive Applications*](https://dataintensive.net/) — Martin Kleppmann
- [*Refactoring*](https://martinfowler.com/books/refactoring.html) — Martin Fowler
- *Release It!* — Michael T. Nygard
- *Don't Make Me Think* — Steve Krug
- *The Design of Everyday Things* — Don Norman
- *Microinteractions* — Dan Saffer
- *On Web Typography* — Jason Santa Maria
- *Hooked* — Nir Eyal
- *Tiny Habits* / B=MAP behaviour design — BJ Fogg
- [Laws of UX](https://lawsofux.com/) — Jon Yablonski
- [Nielsen Norman Group](https://www.nngroup.com/) — usability heuristics & research
- [Smashing Magazine](https://www.smashingmagazine.com/) — long-form web design articles

### Tooling referenced from skills / hooks

- [Anthropic Claude Code](https://docs.anthropic.com/en/docs/claude-code) — the host harness this configuration targets
- [DDEV](https://ddev.com/) — local containerised development
- [Shopware 6 Developer Portal](https://developer.shopware.com/) — official Shopware 6 docs
- [Shopware 5 Developer Portal](https://developers.shopware.com/) — official Shopware 5 docs
- [Enlight Framework — `enlight.de` (Wayback Machine, 2013-01-06)](https://web.archive.org/web/20130106210925/http://www.enlight.de/) — original docs of the open source eCommerce framework that Shopware 5 is built on; recovered from the Internet Archive since the live site is gone
- [Symfony documentation](https://symfony.com/doc/current/index.html)
- [Vue.js](https://vuejs.org/), [Svelte](https://svelte.dev/), [TypeScript](https://www.typescriptlang.org/), [Microsoft Learn (.NET / C#)](https://learn.microsoft.com/en-us/dotnet/)

If your work is referenced here without proper attribution, please open an issue and it will be fixed immediately.

---

## Disclaimer

I do not — and cannot — claim copyright over the contents of this repository. A large portion of it was assembled with the help of AI tooling, and many of the rules, skills, hooks, and configurations are direct or near-direct copies of work originally created by the authors listed in the *Acknowledgements* section above. All credit and rights belong to the respective original authors.

This repository is provided **"as is", without warranty of any kind**, express or implied, including but not limited to fitness for a particular purpose, security, correctness, or non-infringement. **Use of these tools, skills, hooks, and configurations is entirely at your own risk.** You are responsible for reviewing what gets installed into your environment and for the consequences of running it.

If you are an original author and would like your work removed or its attribution corrected, please open an issue on this repository.
