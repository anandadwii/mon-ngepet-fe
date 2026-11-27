# mon-ngepet-fe

SvelteKit SPA (adapter-static) for the mon-ngepet web dashboard: live board, signal history,
performance, price chart, configs, lot calculator, team and activity.

- Spec: [`../docs/specs/2026-11-27-web-dashboard-design.md`](../docs/specs/2026-11-27-web-dashboard-design.md)
- Design: [`../DESIGN.md`](../DESIGN.md), [`../PRODUCT.md`](../PRODUCT.md)
- Contract: `api/openapi.yaml`, vendored from `mon-ngepet-be` tag `contract-v1`

Requires Node ≥ 22.17 and bun 1.3.

## Commands

| Command | What it does |
|---|---|
| `bun run dev` | Dev server; `/api` proxies to `localhost:8080` |
| `bun run test` | Unit tests (`TZ=America/New_York vitest run`) |
| `bun run check` | `svelte-kit sync && svelte-check` |
| `bun run build` | Static build into `build/` |
| `bun run gen:api` | Regenerate `src/lib/api/schema.d.ts` from `api/openapi.yaml` |
| `bun run sync:contract` | Copy `openapi.yaml` from `../mon-ngepet-be` at `contract-v1`, then `gen:api` |

Copy `.env.example` to `.env`. `PUBLIC_API_MOCK=1` serves the API from MSW in the browser.

## Mock mode

With `PUBLIC_API_MOCK=1` the browser serves the whole contract from MSW (`src/lib/mocks/`):
deterministic fixtures (6–27 Nov 2026 WIB) plus a small in-memory bot that executes commands
about 4 s after they are queued. Sign in as owner / operator / viewer on `/login`. The **Mock**
panel (bottom right) switches role, marks the bot stale, forces the next commands to fail or
expire, and resets the data. State persists in `localStorage['mock']`.

Production builds (`PUBLIC_API_MOCK=0`) tree-shake the mock out.

## Contract sync

The API types come only from `api/openapi.yaml`. To move to a new contract tag, change the tag
in the `sync:contract` script, run `bun run sync:contract`, then `bun run check`.

## Container

```sh
docker build -t mon-ngepet-fe --build-arg PUBLIC_TELEGRAM_BOT_USERNAME=<bot> .
docker run --rm -p 8088:80 mon-ngepet-fe
```

nginx serves `build/` with SPA fallback to `index.html`; `/_app/immutable/` is cached for a
year, `index.html` is `no-cache`. `/api/` is routed to the Go API by Nginx Proxy Manager on the
same host (same origin, cookie session).
