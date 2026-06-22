# Running a Scan

How scans flow through Retrograde and how to drive an endpoint scan through the
queue. The canonical types referenced here live in
[`packages/scanner-core/src/schemas.ts`](../../packages/scanner-core/src/schemas.ts).

## Prerequisites

- Redis running (`docker compose up -d redis`).
- PostgreSQL running and migrated (`pnpm db:migrate`) if you persist results.
  Migrations run inside transactions and are tracked in `schema_migrations`, so
  re-running `pnpm db:migrate` only applies pending files.
- EVM RPC reachable (public fallback works without keys).

> Scan targets are treated as untrusted: outbound URLs are validated against an
> SSRF denylist (private/loopback/reserved addresses) and redirects are not
> followed.

## Endpoint scan

An endpoint scan measures liveness and latency for an EVM RPC URL and produces a
canonical `ScanResult` with `targetType: "endpoint"`.

### 1. Create the queue and enqueue a job

```ts
import { createScanQueue, enqueueEndpointScan } from "@retrograde/scanner-core";

const queue = createScanQueue(process.env.REDIS_URL);

await enqueueEndpointScan(queue, {
  chain: "base",
  url: "https://mainnet.base.org",
  samples: 5,      // 1–25 timed requests
  timeoutMs: 5000, // 250–60000 per request
});
```

`enqueueEndpointScan` validates the payload against `ScanEndpointJobSchema` before
it reaches Redis, so invalid jobs fail fast.

### 2. The worker processes the job

The `evmEndpointScan` worker consumes `scan:endpoint` jobs, calls the EVM adapter's
`checkEndpoint()`, and normalizes the output with `buildEndpointScanResult()` into a
`ScanResult` carrying `p50`/`p95`/`p99` latency. Pass a `repository` (from
`createScanResultRepository()`) to the processor options to persist each result to
the `scan_results` table; persistence is idempotent on the result `id`.

```mermaid
sequenceDiagram
    participant App
    participant Queue as Bull (Redis)
    participant Worker
    participant Adapter as EvmAdapter
    participant DB as PostgreSQL
    App->>Queue: enqueueEndpointScan(...)
    Queue->>Worker: scan:endpoint
    Worker->>Adapter: checkEndpoint(url, samples)
    Adapter-->>Worker: EndpointHealth + latency
    Worker->>DB: save(ScanResult) (optional)
    Worker-->>App: ScanResult
```

### 3. Result shape

```jsonc
{
  "id": "uuid",
  "chain": "base",
  "target": "https://mainnet.base.org",
  "targetType": "endpoint",
  "status": "healthy",        // healthy | degraded | down | vulnerable
  "latency": { "p50": 42, "p95": 88, "p99": 120 },
  "vulnerabilities": [],
  "checkedAt": "2026-01-01T00:00:00.000Z",
  "metadata": {}
}
```

## Contract vulnerability scan

The vulnerability scanner reads bytecode through the EVM adapter, runs opcode-aware
static heuristics and read-only dynamic probes, and emits a `ScanResult` with
`targetType: "contract"`. Status is `vulnerable` when findings exist and `down`
when the address has no deployed bytecode. Analyzer evidence is preserved under
`metadata`. See
[architecture/overview.md](../architecture/overview.md#contract-vulnerability-scan-flow)
for the flow and
[architecture/packages.md](../architecture/packages.md#retrogradevulnerability-scanner)
for the analyzer surface.

## Using an adapter directly

For one-off checks you can use an adapter without the queue:

```ts
import { createEvmAdapter } from "@retrograde/evm-adapter";

const adapter = createEvmAdapter({ chain: "ethereum" });
const blockNumber = await adapter.getBlockNumber(); // liveness
```

```ts
import { createSolanaAdapter } from "@retrograde/solana-adapter";

const solana = createSolanaAdapter();
const slot = await solana.getSlot(); // liveness
```
