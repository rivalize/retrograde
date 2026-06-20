# Getting Started

Get Retrograde running locally for the first time.

## Prerequisites

| Tool | Version |
| ---- | ------- |
| Node.js | >= 20.11.0 |
| pnpm | 8.15.9 (`corepack enable`) |
| Docker | for PostgreSQL 16 + Redis 7 |

## 1. Clone and install

```bash
git clone https://github.com/rivalize/retrograde.git
cd retrograde
pnpm install
```

## 2. Configure environment

```bash
cp .env.example .env
```

Fill in the keys you have. The adapters fall back to public RPC, so you can start
without paid keys, but Alchemy/Helius keys are recommended for reliability.

| Variable | Purpose |
| -------- | ------- |
| `ALCHEMY_API_KEY`, `INFURA_API_KEY`, `CHAINSTACK_EVM_URL` | EVM RPC providers |
| `HELIUS_API_KEY`, `HELIUS_GEYSER_URL`, `CHAINSTACK_SOLANA_URL` | Solana RPC + Geyser |
| `DATABASE_URL`, `REDIS_URL` | Persistence and queue |

## 3. Start backing services

```bash
docker compose up -d postgres redis
```

## 4. Run database migrations

```bash
pnpm db:migrate
```

Creates the `scan_results` table.

## 5. Verify the workspace

```bash
pnpm typecheck
pnpm test
pnpm build
```

All three should pass on a clean checkout.

## 6. Run the frontend

```bash
pnpm dev
```

Opens the Next.js 14 site (home, how-to-use, roadmap, tokenomics).

## Next steps

- [Local development workflow](local-development.md)
- [Run a scan](running-a-scan.md)
- [Architecture overview](../architecture/overview.md)
