# Playwright MCP Inside DDEV

The Playwright MCP server (`@playwright/mcp`) runs **inside the project's `web` container**, started over stdio by
`ddev exec`. It drives the browsers that `Lullabot/ddev-playwright` baked into the image — no host browser, no host
`npx @playwright/mcp`.

## How It Is Wired

The agentic-webdev adapters (`adapters/claude/settings.json`, `adapters/opencode/opencode.json`) define
`playwright-chromium` and `playwright-firefox` like this (Firefox: `--browser firefox` and
`firefox-*/firefox/firefox`):

```json
{
    "command": "ddev",
    "args": [
        "exec", "bash", "-c",
        "cd /var/www/html/${PLAYWRIGHT_TEST_DIR:-test/playwright} && { [ -d node_modules ] || npm ci --silent </dev/null >&2; } && exec npx -y @playwright/mcp@0.0.86 --headless --isolated --browser chromium --executable-path $(ls -d $HOME/.cache/ms-playwright/chromium-*/chrome-linux64/chrome | tail -n 1) --allow-unrestricted-file-access --output-dir .playwright-mcp"
    ]
}
```

| Part | Why |
|---|---|
| `ddev exec` from the agent's working directory | resolves the current DDEV project — no per-project MCP config needed |
| `cd …${PLAYWRIGHT_TEST_DIR}` + `npm ci` if needed | the test package must be installed; `</dev/null` keeps `npm` from eating the MCP's stdin |
| `--executable-path $(ls -d …)` | **required.** Every `@playwright/mcp` release bundles a newer Playwright alpha that expects other browser builds (`firefox-1578` vs. installed `firefox-1572`) — even a "matching" MCP version does. Pointing at the image's browser binary decouples them. |
| `--browser chromium` / `firefox` | default is the `chrome` channel (`/opt/google/chrome/chrome`), which the image does not contain |
| `--allow-unrestricted-file-access` | allows `file:///var/www/html/…` (HTML output of non-web projects) |
| `--output-dir .playwright-mcp` | snapshots and screenshots land in `test/playwright/.playwright-mcp/` |
| No double quotes inside the script | `ddev exec` re-wraps the command in its own `bash -c "…"`; nested double quotes break it. `ddev exec --raw` does not forward stdin. |

WebKit is not wired as an MCP server; use it in tests (`ddev playwright test --project=webkit`).

## Requirements per Project

1. Add-on setup from SKILL.md is done (`ddev install-playwright` ran) and the project is running (`ddev start`)
   **before** the agent session starts — MCP servers are spawned once at session start.
2. Add `.playwright-mcp/` to `test/playwright/.gitignore`.
3. Outside a DDEV project the servers fail to start — that is expected, not a reason to install a host browser.

To watch the agent's browser, drop `--headless` in a project-local MCP override; the window appears in KasmVNC
(`https://<project>.ddev.site:8444`, `DISPLAY=:1` is preset).

## Troubleshooting

| Error | Fix |
|---|---|
| `Browser "firefox" is not installed; expected executable at …/firefox-1578/…` | `--executable-path` missing |
| `Chromium distribution 'chrome' is not found at /opt/google/chrome/chrome` | `--browser chromium` missing |
| `Access to "file:" protocol is blocked` | `--allow-unrestricted-file-access` missing |
| `ls: cannot access '…/ms-playwright/…'` / empty executable path | browsers not built: `ddev install-playwright` |
| Server does not start, no output | project stopped or not a DDEV project — `ddev start`, restart the agent session |
| `syntax error near unexpected token` | double quotes inside the `bash -c` script |

## Manual Smoke Test

Send requests **one after another** (as an MCP client does); parallel calls can race.

```bash
S='cd /var/www/html/${PLAYWRIGHT_TEST_DIR:-test/playwright} && exec npx -y @playwright/mcp@0.0.86 --headless --isolated --browser chromium --executable-path $(ls -d $HOME/.cache/ms-playwright/chromium-*/chrome-linux64/chrome | tail -n 1) --output-dir .playwright-mcp'
{
    printf '%s\n' \
        '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke","version":"1"}}}' \
        '{"jsonrpc":"2.0","method":"notifications/initialized"}' \
        '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"browser_navigate","arguments":{"url":"https://example.com"}}}'
    sleep 20
} | ddev exec bash -c "$S"
```

A response with `Page Title: Example Domain` for `id 2` proves server, browser and network.
