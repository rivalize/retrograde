# Documentation Maintenance

**Rule: every push that changes behavior must review and update the affected
documentation in the same change.** Documentation is part of the definition of done,
not a follow-up task.

This is enforced two ways:

1. A **`pre-push` git hook** that inspects the commits you are about to push and
   flags source changes that ship without matching documentation updates.
2. An **agent requirement** (`.github/copilot-instructions.md`) so AI assistants run
   the same review before proposing a push.

## What "review" means

Before every push, ask: *does anything I changed make a doc stale?* Update whichever
of these are affected:

| If you changed... | Review / update... |
| ----------------- | ------------------ |
| Canonical schemas / `ScanResult` | [ARCHITECTURE.md](../ARCHITECTURE.md), [architecture/overview.md](../architecture/overview.md), [running-a-scan.md](running-a-scan.md) |
| A package's public API | [architecture/packages.md](../architecture/packages.md) and that package's section |
| Queue, jobs, or worker behavior | [running-a-scan.md](running-a-scan.md), diagrams in [overview.md](../architecture/overview.md) |
| Provider/failover behavior | [overview.md](../architecture/overview.md#provider-failover-model), [packages.md](../architecture/packages.md) |
| Scripts, services, env vars | [getting-started.md](getting-started.md), [local-development.md](local-development.md), `.env.example` |
| Roadmap phase status | [ROADMAP.md](../ROADMAP.md) |
| Token mechanics | [TOKENOMICS.md](../TOKENOMICS.md) |
| New chain / package | All of the above as relevant, plus [docs/README.md](../README.md) |

## Enabling the hook

The hook lives in `.githooks/pre-push` (version controlled). Point git at it once
per clone:

```bash
git config core.hooksPath .githooks
```

After that, `git push` runs the check automatically. On Windows, run the command in
Git Bash or PowerShell — git uses its bundled shell to execute the hook.

## How the hook behaves

For the commit range being pushed it compares two sets of changed files:

- **Source/behavioral**: `packages/**/src`, `migrations/**`, `*.sql`,
  `docker-compose.yml`, `.env.example`, root `package.json`, workflow files.
- **Documentation**: `docs/**`, any `README.md`, `CONTRIBUTING.md`.

If source changed but no documentation changed, the hook prints the changed files
and a reminder, then **blocks the push** so the omission is intentional, never
accidental.

### When docs genuinely don't need changes

Some changes (a pure test fix, an internal refactor with no behavior change) don't
need doc edits. To proceed, either:

- Add `docs:` to a commit message in the push (the hook treats this as an
  acknowledgement), or
- Bypass once with `git push --no-verify` (use sparingly and intentionally).

## Checklist (paste into PRs)

- [ ] Re-read the docs touching the area I changed.
- [ ] Updated affected guides / architecture / diagrams.
- [ ] Updated `ROADMAP.md` if phase status moved.
- [ ] Updated `.env.example` if config changed.
- [ ] `pnpm typecheck && pnpm test && pnpm build` pass.
