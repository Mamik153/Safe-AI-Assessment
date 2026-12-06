# Types of AI Service Brief

The public homepage shows the sample-backed [daily brief](docs/product/overview.md). See its [implementation plan](docs/plan/daily-brief.md) and [architecture](docs/architecture/daily-brief.md).

The brief combines weekly fleet totals, a service trend explorer, traffic and spend charts, and a searchable records table. Chart and table filters are independent. Latest readings shows a searchable, sortable, paginated grid for the most recent reported day. The former Operations URL redirects to the brief.

## Sample Auth Accounts

- **Operations Lead** (can mark readings reviewed & revalidate ISR cache): `maya.chen@safeai.ops` / `ops-morning-2026`
- **Service Viewer** (read-only): `devon.patel@safeai.ops` / `viewer-2026`

## Scripts

```bash
bun run dev        # Vite dev server with HMR + SSR/ISR/SSG + /api/v1/*
bun run dev:api    # Standalone Data API server on :4001
bun run typecheck  # TypeScript check across client, server, scripts, and tests
bun run lint       # ESLint check
bun run test       # Automated unit & API integration tests
bun run build      # Client build + SSR bundle + SSG/ISR prerender
bun run start      # Production full-stack server on :3000
```
