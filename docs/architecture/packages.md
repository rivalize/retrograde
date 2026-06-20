# Package Reference

The monorepo is managed with pnpm workspaces. Source packages live under
`packages/`. All shipped packages are strict TypeScript and conform their output to
the canonical schemas owned by `@retrograde/scanner-core`.

## At a glance

| Package | Name | Status | Responsibility |
| ------- | ---- | ------ | -------------- |
| [scanner-core](#retrogradescanner-core) | `@retrograde/scanner-core` | Live | Canonical schemas, Bull queue, jobs, EVM endpoint worker, migrations |
| [evm-adapter](#retrogradeevm-adapter) | `@retrograde/evm-adapter` | Live | viem EVM adapter with provider failover and latency measurement |
| [solana-adapter](#retrogradesolana-adapter) | `@retrograde/solana-adapter` | Live | Solana JSON-RPC + Yellowstone Geyser adapter |
| [vulnerability-scanner](#retrogradevulnerability-scanner) | `@retrograde/vulnerability-scanner` | Live | Static + dynamic EVM contract analysis |
| [frontend](#retrogradefrontend) | `@retrograde/frontend` | Live | Next.js 14 marketing + dashboard site |

Planned packages from [ARCHITECTURE.md](../ARCHITECTURE.md): `contracts-evm`
(Phase 6), `contracts-solana` (Phase 7), `registry-api`.

---

## @retrograde/scanner-core

Chain-agnostic orchestration layer and the source of truth for canonical types.

- **Schemas** (`src/schemas.ts`): `ChainId`, `ScanResult`, `Vulnerability`,
  `EndpointHealth`, latency distribution, and status enums as zod schemas plus
  inferred types.
- **Jobs** (`src/jobs.ts`): `ScanEndpointJob` payload schema, `parseScanJob()`,
  and `buildEndpointScanResult()` which produces a canonical `ScanResult`.
- **Queue** (`src/queue.ts`): `createScanQueue()` and `enqueueEndpointScan()` over
  Bull on Redis, with retry/backoff defaults.
- **Worker** (`src/workers/evmEndpointScan.ts`): consumes `scan:endpoint` jobs,
  drives the EVM adapter, normalizes output.
- **Persistence** (`migrations/001_create_scan_results.sql`, `src/db/migrate.ts`):
  the `scan_results` table with JSONB latency, vulnerabilities, and metadata.

Run migrations: `pnpm db:migrate`.

## @retrograde/evm-adapter

Single viem-based adapter shared across all EVM chains.

- Public API: `EvmAdapter` class and `createEvmAdapter(options)` factory.
- Provider chain: Alchemy → Infura → public RPC (Chainstack where configured),
  with exponential backoff before failover (`src/failover.ts`, `src/providers.ts`).
- Capabilities: `checkEndpoint()` with p50/p95/p99 latency (`src/latency.ts`),
  `getContractBytecode()`, and `getBlockNumber()` liveness.
- Chains: Ethereum, Base, Arbitrum, Optimism (`src/chains.ts`).

## @retrograde/solana-adapter

Solana JSON-RPC access plus realtime account subscriptions.

- Public API: `SolanaAdapter` class and `createSolanaAdapter(options)` factory.
- Provider chain: Helius (primary) → Chainstack → public RPC fallback.
- Realtime: prefers Yellowstone Geyser when `HELIUS_GEYSER_URL` +
  `HELIUS_API_KEY` are set, otherwise websocket account subscriptions
  (`src/yellowstone.ts`, `src/failover.ts`).
- Validates all public keys, normalizes account data to base64, exposes `getSlot()`
  liveness.

## @retrograde/vulnerability-scanner

Security analysis emitting canonical `ScanResult` records for vulnerable targets.

- **Static** (`src/static.ts`): bytecode heuristics for dangerous opcodes,
  upgradeability markers, missing bytecode, and miner-influenced primitives.
- **Dynamic** (`src/dynamic.ts`): read-only probes via `simulateTransaction()`.
- **Normalization** (`src/evmContractScanner.ts`, `src/schemas.ts`): findings →
  `Vulnerability[]` → `ScanResult` with `targetType: "contract"` and
  `status: "vulnerable"` when findings exist; analyzer evidence preserved in
  `metadata`.

## @retrograde/frontend

Next.js 14 App Router site (`packages/frontend`).

- Pages: home, how-to-use, roadmap, tokenomics (`app/`).
- Shared content in `lib/site-content.ts`; layout in `components/`.
- Dev: `pnpm dev` (root) or `pnpm --filter @retrograde/frontend dev`.
- Validate: `pnpm --filter @retrograde/frontend build`.

---

## Conventions

From [CONTRIBUTING.md](../../CONTRIBUTING.md): TypeScript strict mode, zod for
external data, pino for logs, viem for EVM, Bull (not BullMQ), Fastify (not
Express), conventional scoped commits.
