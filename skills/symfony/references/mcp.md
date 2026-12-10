# MCP (Model Context Protocol) with Symfony and Shopware

Load this file when an AI agent (Claude, Cursor, Codex, …) should call into an application, when deciding whether
to build an MCP server, when `symfony/mcp-bundle` or `mcp/sdk` shows up in `composer.lock`, or when working with
Shopware's `/api/_mcp` and `/store-api/_mcp` endpoints. Status: December 2026.

## When MCP Is Worth It

MCP gives an AI agent a discoverable set of **tools** (actions), **resources** (read-only reference data at a URI)
and **prompts** (instruction templates). It does not replace an API for ordinary programs.

| Situation | Recommendation |
|-----------|----------------|
| **Shopware 6.7 project** | Use Shopware's **built-in MCP server**. It already brings authentication (integrations, OAuth since 6.7.17), Admin API ACL, a per-integration allowlist, rate limiting, tool discovery and dry-run writes. Add capabilities as plugin tools or app tools. Never configure a second bundle server or import the bundle's `type: mcp` routes. |
| Plain Symfony app, agents are a real consumer (support staff asking an assistant, internal ops tooling, developer agents) | Build a server with `symfony/mcp-bundle` if the team accepts 0.x breaks: pin versions tightly and read both changelogs on every bump. |
| Local developer tooling (an agent inspects the local app or DB) | **STDIO** transport via `bin/console mcp:server`: no network endpoint, no firewall needed. |
| Consumers are conventional programs (frontend, ERP, PIM, mobile app) | **REST / Store API**. MCP adds sessions, a second security surface and a fast-moving dependency, with no gain. |
| A stable contract or BC promise is required | Wait. `mcp/sdk` is experimental until 1.0; Symfony AI's BC promise starts at 1.0.0 final (1.0.0-BETA1 came out 2026-10-26); Shopware's MCP server is experimental until 6.8. |
| Small project without an agent use case | Not worth it. |

These recommendations are derived from the sources below, not stated by them.

**Tool design** (Shopware best practices, valid everywhere): design for outcomes, not CRUD; add an outcome tool when
an intent needs three or more calls; flatten parameters; default write tools to a dry run; validate every input;
keep the exposed set small.

## Packages and Versions

| Package | What | Latest (Dec 2026) | Requirements | Stability |
|---------|------|-------------------|--------------|-----------|
| `mcp/sdk` | Official PHP MCP SDK (Symfony team with The PHP Foundation and Anthropic's MCP team), framework-agnostic, root namespace `Mcp\` | 0.10.0 (2026-11-10) | PHP ^8.2 (0.10), ^8.1 (≤ 0.9) | Experimental until 1.0, then Symfony BC promise |
| `symfony/mcp-bundle` | Symfony integration (part of Symfony AI), root namespace `Symfony\AI\McpBundle\` | 0.15.0 / 1.0.0-BETA1 (2026-10-22), sdk ^0.9 | Symfony ^7.3 \| ^8.0; dev-main ^7.4 \| ^8.0. **Symfony 6.4 is not supported** | No BC promise before 1.0.0 final |

Every 0.x minor so far changed config or namespaces. Breaking milestones:

- **sdk 0.6:** adds CORS and DNS-rebinding protection to the HTTP transport. Older versions have none.
- **bundle 0.11:** `http.allowed_hosts` (DNS-rebinding allowlist).
- **bundle 0.12:** capabilities are registered as container services (autoconfiguration) instead of file scanning; `debug:mcp`.
- **bundle 0.13:** config rewritten to named `servers:` with a required `registry:`.
- **bundle 0.15:** `session.lock`, `http.allowed_origins`.
- **sdk 0.10:** attributes move from `Mcp\Capability\Attribute\*` to `Mcp\Server\Capability\Attribute\*`; PHP 8.2.
- **bundle 1.0 (dev-main):** `#[IsGranted]` on tools over HTTP, sessions bound to the logged-in user.

## Minimal Tool (plain Symfony)

```php
<?php

declare(strict_types=1);

namespace App\Mcp;

use Mcp\Capability\Attribute\McpTool;          // sdk ≤ 0.9; from 0.10: Mcp\Server\Capability\Attribute\McpTool

final class OrderStatusTool
{
    public function __construct(private readonly OrderRepository $orders)
    {
    }

    #[McpTool(name: 'order-status', description: 'Current status of an order by its number')]
    public function __invoke(string $orderNumber): string
    {
        return $this->orders->getByNumber($orderNumber)->getStatus()->value;
    }
}
```

- Attribute on an invokable class or on individual methods. Further attributes: `McpPrompt`, `McpResource`
  (`uri`, `name`), `McpResourceTemplate` (`uriTemplate`, `name`), `Schema` for parameter descriptions.
- Tools may inject `Mcp\Server\RequestContext` for session data or client logging.
- Bundle 0.12+: every service carrying an MCP attribute is registered at compile time; a server exposes only what
  its `registry:` lists. `bin/console debug:mcp` shows exposed and unexposed capabilities.

## Configuration

Bundle **0.13+** (current):

```yaml
# config/packages/mcp.yaml
mcp:
    servers:
        default:
            name: 'my-app'
            transports:
                stdio: false              # served by "bin/console mcp:server default"
                http: true
            http:
                path: /mcp                # default: /mcp/<server name>
                allowed_hosts: ['app.example.com']
                allowed_origins: ['https://app.example.com']
            session:
                store: cache              # file (default) | memory | cache | framework | none (1.0)
                ttl: 3600
            registry: ['App\Mcp\']        # required; never '*' in production
```

```yaml
# config/routes/mcp.yaml
mcp:
    resource: .
    type: mcp
```

- Each server needs its **own session store**: session ids are not namespaced, so sharing a store across a
  firewall boundary is a privilege escalation (rejected at compile time).
- File sessions only work on a single machine; behind a load balancer use `store: cache` with a shared pool and
  enable `session.lock` (needs `symfony/lock`).

Bundle **0.9** (shipped with Shopware 6.7.11/6.7.12) used a flat config instead: `client_transports.{stdio,http}`
(both off by default), `http.path` (default `/_mcp`), `http.session.*`, `discovery.scan_dirs`.

## Security

- The bundle **does not authenticate** its HTTP endpoint. Protect the path with a firewall or
  `access_control` (`- { path: ^/mcp, roles: ROLE_MCP }`). For OAuth, the SDK and bundle act only as resource
  server: validate the bearer token with Symfony Security; issue tokens with a dedicated OAuth server.
- The Flex recipe (bundle 0.13+) creates `config/routes/mcp.yaml` and a `default` server at `/mcp` with
  `registry: '*'` and **no firewall**. Its only guard is the localhost `Host` check, which disappears as soon as
  `allowed_hosts` is set or disabled. After installing the bundle: either secure the route and narrow the registry,
  or remove both recipe files and keep `transports.http: false`. Verify with `bin/console debug:router | grep mcp`.
- `registry: '*'` also exposes MCP services from third-party bundles.
- sdk < 0.6 has no DNS-rebinding protection and bundle < 0.11 no `allowed_hosts`: an enabled HTTP route then relies
  entirely on the application firewall.
- STDIO has no firewall at all: only expose tools there that the local user may run anyway.
- MCP spec: servers must validate `Origin`; local servers should bind to localhost.

## Shopware's Built-in MCP Server

| Shopware | MCP state | Bundle / SDK |
|----------|-----------|--------------|
| 6.7.11 – 6.7.13 | Behind the `MCP_SERVER=1` feature flag | bundle ~0.9 / sdk ^0.5 (6.7.11–6.7.12), then 0.10–0.11 |
| 6.7.14 | Flag removed, progressive tool discovery; **still experimental until 6.8** | bundle ~0.11 |
| 6.7.15 | Two bundle servers `admin` and `store_api` with the bundle's own transports **off**; registration by service tag; toolsets at connect time (`?toolsets`) | bundle ~0.13 |
| 6.7.16 | **Unset allowlist now means nothing allowed** (before: everything); only admin users bypass it, integrations never | bundle ~0.14 → ~0.15 (6.7.16.1) |
| 6.7.17 | OAuth login for MCP clients on `/api/_mcp`; sessions bound to their principal; `Origin` check | bundle ~0.15 / sdk ^0.9 |

Shopware pins these versions itself (`~0.x.0`). Let core own them; do not require the packages separately.

- **Endpoints:** `POST /api/_mcp` (Admin API: integration keys `sw-access-key` + `sw-secret-access-key`, user
  access keys, bearer JWT, OAuth since 6.7.17) and `/store-api/_mcp` (sales channel `sw-access-key`, optional
  `sw-context-token`). The Store API server has **no allowlist and no Admin ACL**: every tool must validate its input
  and scope its data itself.
- **Credentials:** `bin/console integration:create "My MCP Client"` with a dedicated ACL role. `--admin` grants
  full Admin API rights but does **not** bypass the MCP allowlist; select tools under Settings → Integrations →
  Edit MCP Allowlist (users: Settings → Users & Permissions). Enabling a tool adds its declared dependencies.
- **Built-in tools:** discovery (`shopware-tool-search`, `shopware-toolsets-list`, `shopware-toolset-enable`),
  read (`shopware-entity-schema`, `-search`, `-aggregate`, `-read`, `shopware-system-config-read`), write
  (`shopware-entity-upsert`, `-delete`, `shopware-system-config-write`, `shopware-order-state`,
  `shopware-media-upload`, all `dryRun=true` by default), `shopware-theme-config`, prompt `shopware-context`,
  resources such as `shopware://entities`, `shopware://state-machines`, `shopware://flow-actions`.
- **Plugin tools:** class-level `#[McpTool]` with `__invoke()`, extend `Shopware\Core\Framework\Mcp\Tool\McpToolResponse`,
  tag the service `shopware.mcp.tool` (Store API: `shopware.store_api_mcp.*`). Get the context from the injected
  `McpContextProvider` — never `Context::createDefaultContext()`, which bypasses ACL. `#[McpToolRequires(...)]` is
  only declarative; enforce privileges in code. Names `{vendor}-{tool}`; `shopware-*` is reserved. Since 6.7.17
  return `McpToolResult` (returning a string is removed in 6.8). Details:
  https://developer.shopware.com/docs/guides/plugins/plugins/mcp-server.html
- **App tools:** `Resources/mcp.xml`; names are prefixed with the app name; external URLs receive an HMAC-signed
  POST (`shopware-shop-signature`, verify it). See the `shopware-apps` skill.
- **Config:** `shopware.mcp.allowed_tools` (installation-wide), `allowed_origins`, `app_tool_timeout` (10 s),
  rate limits `mcp_admin_api` (300/min) and `mcp_store_api` (120/min). For several app servers set
  `mcp.servers.admin.session` / `mcp.servers.store_api.session` to `store: cache` with a Redis pool. Do not change
  `transports` or `registry` of Shopware's servers.
- **Debug:** `bin/console debug:mcp [--scope=api|store-api]`.
- **Upgrading to ≥ 6.7.16:** integrations and non-admin users lose MCP access until their allowlist is filled.

## Sources

- https://github.com/modelcontextprotocol/php-sdk (README, CHANGELOG)
- https://symfony.com/doc/current/ai/bundles/mcp-bundle.html
- https://github.com/symfony/ai/blob/main/src/mcp-bundle/CHANGELOG.md
- https://symfony.com/blog/symfony-to-provide-the-official-mcp-sdk
- https://symfony.com/blog/symfony-ai-1-0-0-beta1-ai-and-mcp-hackathon
- https://github.com/symfony/recipes/tree/main/symfony/mcp-bundle/0.13
- https://packagist.org/packages/mcp/sdk, https://packagist.org/packages/symfony/mcp-bundle
- https://developer.shopware.com/docs/products/tools/mcp-server/intro.html (and configuration, tools-reference,
  extending, best-practices pages)
- https://github.com/shopware/shopware/blob/trunk/RELEASE_INFO-6.7.md
- https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
