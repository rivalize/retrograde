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
  drives the EVM adapter, normalizes output, and optionally persists the
  resulting `ScanResult` when a repository is supplied.
- **Persistence** (`migrations/001_create_scan_results.sql`, `src/db/migrate.ts`,
  `src/db/scanResultRepository.ts`): the `scan_results` table with JSONB latency,
  vulnerabilities, and metadata. `createScanResultRepository()` inserts validated
  results (idempotent on `id`). `runMigrations()` applies each migration in its
  own transaction, tracks applied files in `schema_migrations`, and only runs
  automatically when the module is executed directly.

Run migrations: `pnpm db:migrate`.

## @retrograde/evm-adapter

Single viem-based adapter shared across all EVM chains.

- Public API: `EvmAdapter` class and `createEvmAdapter(options)` factory.
- Provider chain: Alchemy → Infura → public RPC (Chainstack where configured),
  with exponential backoff before failover (`src/failover.ts`, `src/providers.ts`).
- Capabilities: `checkEndpoint()` with p50/p95/p99 latency (`src/latency.ts`),
  `getContractBytecode()`, and `getBlockNumber()` liveness.
- Hardening: outbound scan URLs are validated against a private/loopback/reserved
  address denylist before any request and redirects are not followed
  (`src/ssrf.ts`); provider keys and URL credentials are masked in errors and logs
  (`src/redact.ts`).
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
- Hardening: `checkEndpoint()` applies the same SSRF denylist and no-redirect
  policy (`src/ssrf.ts`); secrets are redacted from errors (`src/redact.ts`);
  `getProgramAccounts()` requires explicit filters or a data slice to avoid
  unbounded scans.

## @retrograde/vulnerability-scanner

Security analysis emitting canonical `ScanResult` records for vulnerable targets.

- **Static** (`src/static.ts`): opcode-aware bytecode heuristics for dangerous
  opcodes, upgradeability markers, missing bytecode, and miner-influenced
  primitives. PUSH1-PUSH32 immediate data is skipped so data bytes are never
  mistaken for opcodes.
- **Dynamic** (`src/dynamic.ts`): read-only probes via `simulateTransaction()`.
  Probes may be flagged `informationalOnly` so non-security outcomes (e.g. an
  empty call that legitimately reverts) are recorded without raising findings.
- **Normalization** (`src/evmContractScanner.ts`, `src/schemas.ts`): findings →
  `Vulnerability[]` → `ScanResult` with `targetType: "contract"`;
  `status: "vulnerable"` when findings exist, and `status: "down"` when the
  address has no deployed bytecode. Analyzer evidence is preserved in `metadata`.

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
