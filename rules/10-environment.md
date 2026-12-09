## 10) Environment

- If a project uses **DDEV** (`.ddev/` exists): run PHP / Composer / Node commands inside the container via `ddev exec …` or `ddev ssh`, unless project docs say otherwise.
- Do not install global tools on the host if the project provides a containerised equivalent.
- **Playwright runs only via the DDEV add-on `Lullabot/ddev-playwright`** — tests, codegen, reports and the agent's own browser (MCP) alike. Never install Playwright browsers on the host (`npx playwright install`, `--with-deps`, `pytest-playwright`): Linux support is limited to Ubuntu/Debian, while DDEV's Debian web image works on every host. Projects without `.ddev/` (Node CLI, Python tools, libraries) get a DDEV environment for this (`ddev config --project-type=generic --webserver-type=generic --omit-containers=db`). Host-side browser tools (e.g. `agent-browser`, a host Playwright MCP) are not used for project pages; they are limited to tasks outside any project. Details: `playwright` skill.
