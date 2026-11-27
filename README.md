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
