---
name: playwright
description: Use when writing, running or debugging Playwright tests (E2E, acceptance, visual, screenshot tests), when a browser is needed to look at a page, HTML output or report, when recording tests with codegen, opening the Playwright report, UI mode or trace viewer, or when "playwright install" fails, browsers are missing, the host OS is unsupported by Playwright, or tests fail with certificate errors against *.ddev.site — in web and non-web projects alike.
---

# Playwright — Only via the DDEV Add-on

## Overview

Playwright and its browsers run **exclusively inside DDEV**, provided by the add-on
[`Lullabot/ddev-playwright`](https://github.com/Lullabot/ddev-playwright). It builds Chromium, Firefox and WebKit plus
their system libraries into the project's `web` image, adds KasmVNC for headed runs and trusts DDEV's certificates.

**Why DDEV:** on Linux, Playwright officially supports only Ubuntu and Debian. Its browser builds are compiled
against their libraries, and `playwright install --with-deps` / `install-deps` work only with `apt`. On openSUSE,
Fedora, Arch and others you get missing-library errors, "unsupported distribution" warnings and hand-collected
`zypper`/`dnf` packages. DDEV's web image is Debian, so inside it Playwright runs on a supported platform on
every host OS — the distribution problem never arises.

**Core rule:** a project without `.ddev/` gets a DDEV environment first — even a Python CLI, a library or a
test-only repository. The browser comes from DDEV, never from the host.

| Never | Instead |
|---|---|
| `npx playwright install` / `playwright install --with-deps` on the host | add-on + `ddev install-playwright` |
| `ddev exec npx playwright install` (gone after the next restart) | `ddev install-playwright` (bakes browsers into the image) |
| `pip install pytest-playwright` / host venv for browser tests | Node test package in `test/playwright` inside DDEV |
| Microsoft Playwright Docker image, other Playwright add-ons | `Lullabot/ddev-playwright` |
| `ignoreHTTPSErrors: true` for `*.ddev.site` | nothing — the add-on makes all three browsers trust DDEV's CA |
| A host-side browser tool that happens to be available (host Playwright MCP, `agent-browser`) | screenshot or spec via `ddev playwright`, or the in-container MCP (below) |

Time pressure does not change this. The first `ddev install-playwright` builds for several minutes — tell the user
up front and let it run; later starts reuse the image.

> Related: `ddev` (DDEV config, generic projects, persistence) · `content-testing` (what to assert).
> Requires Playwright ≥ 1.64.1 in `package.json` (older WebKit crashes on the Debian trixie base image).

## Setup

### 1. DDEV Environment

| Project | Command |
|---|---|
| Has `.ddev/` | `ddev start` |
| Web project without `.ddev/` | `ddev config --project-type=<type> --docroot=<dir>` → `ddev start` |
| Not a web project | `ddev config --project-type=generic --webserver-type=generic --omit-containers=db` → `ddev start` |

### 2. Add-on, Test Package, Browsers

```bash
ddev add-on get Lullabot/ddev-playwright
mkdir -p test/playwright
ddev exec -d /var/www/html/test/playwright npm init playwright@latest -- --quiet --lang=ts --no-browsers
ddev install-playwright        # first build takes several minutes
ddev playwright --version      # must be >= 1.64.1
```

- When committing (only if asked): include `.ddev/` and `test/playwright/`; `.ddev/config.playwright.yml` needs
  `git add -f`.
- `--quiet` makes `npm init playwright` non-interactive; `--no-browsers` is mandatory (browsers installed there are
  wiped on restart). Add `--no-examples` to skip the example spec — then create `tests/` yourself.
- `ddev install-playwright` enables `.ddev/web-build/Dockerfile.playwright` and restarts; the image now contains all
  browsers in `~/.cache/ms-playwright`.
- Different test directory: `PLAYWRIGHT_TEST_DIR=tests/e2e` in `.ddev/.env`, `ddev restart`, then initialise there.
- Existing `package.json` with `@playwright/test` in the test directory: skip `npm init`, run `ddev install-playwright`.
- The test directory is a self-contained Node package. Every dependency must resolve from inside it (no
  `file:../../x.tgz` pointing outside) because only its manifests are copied into the image build.
- Python, PHP or other projects still keep their browser tests in this Node package.

### 3. Configuration

```typescript
// test/playwright/playwright.config.ts (excerpt)
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './tests',
    reporter: [['line'], ['html', { open: 'never' }]],
    use: {
        baseURL: process.env.DDEV_PRIMARY_URL,     // web projects: https://<project>.ddev.site
        trace: 'on-first-retry',
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
```

| Project | Target URL |
|---|---|
| Web project | `process.env.DDEV_PRIMARY_URL` (tests run in the `web` container, certificates are trusted) |
| Other DDEV project | `https://<other>.ddev.site` (the other project must be running) |
| Non-web project with HTML output | `file:///var/www/html/<path>.html` — **not** `DDEV_PRIMARY_URL`, which points to the report port `:9324` when there is no web server |
| Non-web project serving HTTP | daemon on `0.0.0.0:<port>` → `http://localhost:<port>` (see `ddev` skill) |

For `file://` targets leave `baseURL` unset and call `page.goto('file:///var/www/html/reports/index.html')` with the
absolute URL — a relative `goto('/…')` would resolve against nothing. Generate such files inside DDEV first
(`ddev exec python -m mytool …`, runtime setup per `ddev` skill) so they exist under `/var/www/html`.

Shopware: the storefront only answers on a sales channel domain — it must equal `DDEV_PRIMARY_URL`. Check with
`ddev exec bin/console sales-channel:list`, fix with
`ddev exec bin/console sales-channel:update:domain <project>.ddev.site`. If the project already has an E2E setup
(e.g. Shopware's acceptance test suite in a root `package.json`), point `PLAYWRIGHT_TEST_DIR` at it instead of
creating a second one. What to assert: `content-testing` skill.

## Running

| Task | Command | Where to look |
|---|---|---|
| Run all tests headless | `ddev playwright test` | terminal |
| One file / one project | `ddev playwright test tests/checkout.spec.ts --project=chromium` | terminal |
| Headed run | `ddev playwright test --headed` | KasmVNC `https://<project>.ddev.site:8444` |
| Record a test | `ddev playwright codegen https://<project>.ddev.site` | KasmVNC `:8444` |
| HTML report | `ddev playwright show-report` | `https://<project>.ddev.site:9324` |
| UI mode | `ddev playwright test --ui --ui-host=0.0.0.0 --ui-port=9323` | `:9324` |
| Trace viewer | `ddev playwright show-trace --host=0.0.0.0 --port=9323 test-results/<dir>/trace.zip` | `:9324` |
| Screenshot of a page | `ddev playwright screenshot --full-page <url> screenshots/page.png` | file in the test directory |

- `ddev playwright` = `cd test/playwright && npm ci && npx playwright "$@"` (yarn if `yarn.lock` exists).
- Open KasmVNC / the report with `ddev launch :8444` / `ddev launch :9324`.
- Report, UI mode and trace viewer share the single routed port 9323 → 9324: run one at a time.
  `show-report` gets `--host=0.0.0.0` from the wrapper automatically; UI mode and trace viewer need the explicit
  `0.0.0.0` / `9323` flags shown above (otherwise the router answers 502).

## Looking at a Page as an Agent

The agent's own browser also comes from DDEV — do not start a browser on the host.

1. **Screenshot** (no setup): `ddev playwright screenshot --full-page <url> screenshots/x.png`, then view the PNG
   from `test/playwright/screenshots/`.
2. **Scripted inspection:** a throwaway spec that navigates, asserts and prints `await page.content()` or
   accessibility snapshots, run with `ddev playwright test <file>`.
3. **Interactive (MCP):** the `playwright-chromium` / `playwright-firefox` MCP servers start inside the `web`
   container via `ddev exec` and use the add-on's browsers. They need a running DDEV project with the add-on set up
   before the session starts. Wiring, flags, troubleshooting: [references/mcp.md](references/mcp.md).

## Maintenance

| Change | Action |
|---|---|
| Playwright version bump in `package.json` | `ddev restart` (rebuilds the image with matching browsers) |
| Dependency added in the test directory | `ddev restart` (not `ddev utility rebuild` — it skips the staging hook) |
| `ddev start` fails: `package.json` missing | run `npm init playwright` as above, or delete `.ddev/web-build/Dockerfile.playwright` |
| Disable browsers for a developer | delete `.ddev/web-build/Dockerfile.playwright`, `ddev restart` |
| Remove the add-on | `ddev add-on remove ddev-playwright` |

- `.ddev/web-build/Dockerfile.playwright` is gitignored on purpose: each developer opts in with `ddev install-playwright`.
- Only manifests are baked in — editing specs, fixtures or snapshots never triggers a rebuild.
- `/tmp/ddev-playwright` is a tmpfs (browser profiles, SQLite) and is cleared on restart.

## Common Mistakes

| Symptom | Cause | Fix |
|---|---|---|
| `Executable doesn't exist at …/ms-playwright/…` | browsers installed ad hoc, lost on restart, or version bumped | `ddev restart` (after `ddev install-playwright` once) |
| `Host system is missing dependencies` / unsupported distro | Playwright run on the host | run via `ddev playwright …` |
| `NET::ERR_CERT_AUTHORITY_INVALID` | tests run on the host, or a non-DDEV browser | run inside DDEV; remove `ignoreHTTPSErrors` |
| 502 on `:9324` | server bound to `localhost` or a non-routed port | `--host=0.0.0.0`, port 9323 |
| Headed browser "opens nowhere" | no display on the host | KasmVNC `:8444` (`DISPLAY=:1` is preset) |
| `Error: No tests found` | `--no-examples` created no `tests/` | create `test/playwright/tests/*.spec.ts` |
| `baseURL` hits the report server | non-web project, `DDEV_PRIMARY_URL` = `:9324` | use `file:///var/www/html/…` or a daemon URL |
