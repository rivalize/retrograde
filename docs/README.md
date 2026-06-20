# Retrograde Documentation

Trust infrastructure for the multi-chain agentic economy. Retrograde scans x402
endpoints, smart contracts, and code repositories across major chains, normalizes
every finding into a canonical `ScanResult`, and publishes verified state through a
decentralized registry.

This folder is the single entry point for all project documentation.

## Map

| Area | Document | What it covers |
| ---- | -------- | -------------- |
| Architecture | [architecture/overview.md](architecture/overview.md) | System diagrams, data flow, scan sequence |
| Architecture | [architecture/packages.md](architecture/packages.md) | Package responsibilities and dependency graph |
| Architecture | [ARCHITECTURE.md](ARCHITECTURE.md) | Locked stack, schemas, adapter contracts |
| Guides | [guides/getting-started.md](guides/getting-started.md) | Clone, install, run for the first time |
| Guides | [guides/local-development.md](guides/local-development.md) | Day-to-day dev workflow, scripts, services |
| Guides | [guides/running-a-scan.md](guides/running-a-scan.md) | How to enqueue and run endpoint/contract scans |
| Process | [guides/documentation-maintenance.md](guides/documentation-maintenance.md) | The rule: docs must be reviewed on every push |
| Planning | [ROADMAP.md](ROADMAP.md) | Phase-by-phase delivery plan |
| Token | [TOKENOMICS.md](TOKENOMICS.md) | `$RETRO` utility, staking, treasury |

## Quick orientation

Retrograde is a TypeScript pnpm monorepo. The shipped surface today:

- **`@retrograde/scanner-core`** — canonical zod schemas, the Bull scan queue,
  typed jobs, the EVM endpoint worker, and PostgreSQL migrations.
- **`@retrograde/evm-adapter`** — viem-based EVM adapter with multi-provider
  failover and latency measurement (Ethereum, Base, Arbitrum, Optimism).
- **`@retrograde/solana-adapter`** — Solana JSON-RPC adapter with Helius,
  Chainstack, public fallback, and Yellowstone Geyser subscriptions.
- **`@retrograde/vulnerability-scanner`** — static and dynamic EVM contract
  analysis normalized to `ScanResult`.
- **`@retrograde/frontend`** — Next.js 14 marketing and dashboard site.

## Contributing to docs

Documentation is part of the definition of done. See
[guides/documentation-maintenance.md](guides/documentation-maintenance.md) — every
push that changes behavior must review and update the affected docs. A `pre-push`
git hook flags source changes that ship without documentation updates.
