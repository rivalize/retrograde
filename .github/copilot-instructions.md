# Retrograde — Copilot / AI Agent Instructions

Retrograde is trust infrastructure for the multi-chain agentic economy: a strict
TypeScript pnpm monorepo that scans endpoints, smart contracts, and repositories and
normalizes findings into a canonical `ScanResult`.

Start with the documentation hub: [docs/README.md](../docs/README.md).

## Project conventions

- TypeScript strict mode everywhere; validate external data with zod.
- pino for logs, viem for EVM, Bull (not BullMQ), Fastify (not Express).
- Conventional, scoped commits (e.g. `feat(evm-adapter): ...`).
- `@retrograde/scanner-core` owns canonical schemas; never invert that dependency.

## Verify changes

```bash
pnpm typecheck && pnpm test && pnpm build
```

## REQUIREMENT: Documentation review on every push

**Before proposing or performing any `git push`, review the documentation and update
whatever the pushed commits made stale — in the same change.** Documentation is part
of the definition of done.

Procedure:

1. Determine which files the commits being pushed changed.
2. For each changed source area, consult the mapping table in
   [docs/guides/documentation-maintenance.md](../docs/guides/documentation-maintenance.md)
   and update the affected docs:
   - schemas / `ScanResult` → `docs/ARCHITECTURE.md`, `docs/architecture/overview.md`,
     `docs/guides/running-a-scan.md`
   - package public API → `docs/architecture/packages.md`
   - queue / jobs / worker → `docs/guides/running-a-scan.md`, diagrams in `overview.md`
   - scripts / services / env → `docs/guides/*`, `.env.example`
   - roadmap status → `docs/ROADMAP.md`
   - token mechanics → `docs/TOKENOMICS.md`
3. Keep architecture diagrams (Mermaid) in sync with code.
4. Only skip doc updates when the change is genuinely non-behavioral (pure test fix,
   internal refactor). State that explicitly.

A version-controlled `pre-push` hook (`.githooks/pre-push`) enforces this: it blocks
pushes where source changed without a documentation update. Enable it once per clone
with `git config core.hooksPath .githooks`. Do not bypass it with `--no-verify`
unless the change is truly non-behavioral.
