# Local Development

Day-to-day workflow for working in the Retrograde monorepo.

## Workspace scripts

Run from the repo root. Scripts fan out across packages with `pnpm -r`.

| Command | What it does |
| ------- | ------------ |
| `pnpm dev` | Run the frontend dev server |
| `pnpm build` | Build every package |
| `pnpm test` | Run all package test suites (Vitest) |
| `pnpm typecheck` | Typecheck + build adapters, then typecheck the rest |
| `pnpm format` | Prettier write across the repo |
| `pnpm db:migrate` | Apply scanner-core SQL migrations |
| `pnpm clean` | Clean build artifacts |

## Working in a single package

Use `--filter` to scope a command to one package:

```bash
pnpm --filter @retrograde/evm-adapter test
pnpm --filter @retrograde/evm-adapter test --watch
pnpm --filter @retrograde/frontend build
```

Package names: `@retrograde/scanner-core`, `@retrograde/evm-adapter`,
`@retrograde/solana-adapter`, `@retrograde/vulnerability-scanner`,
`@retrograde/frontend`.

## Services

PostgreSQL 16 and Redis 7 run via Docker Compose:

```bash
docker compose up -d postgres redis   # start
docker compose ps                      # status
docker compose logs -f postgres        # tail logs
docker compose down                    # stop (keeps volumes)
```

Data persists in the `postgres-data` and `redis-data` named volumes.

## Coding standards

From [CONTRIBUTING.md](../../CONTRIBUTING.md):

- TypeScript strict mode everywhere.
- Validate external data with zod.
- Structured logging with pino.
- EVM code uses viem.
- Use Bull (not BullMQ) and Fastify (not Express).
- Conventional, scoped commits (e.g. `feat(evm-adapter): ...`).

## Tests and coverage

Each adapter ships a Vitest config and a `coverage/` report. Target 80%+ on
adapters. Run a focused suite while iterating:

```bash
pnpm --filter @retrograde/vulnerability-scanner test
```

## Before you push

Documentation review is part of the workflow. If your change alters behavior,
update the affected docs in the same change. A `pre-push` git hook flags source
changes that ship without doc updates — see
[documentation-maintenance.md](documentation-maintenance.md).

```bash
pnpm typecheck && pnpm test && pnpm build
```
