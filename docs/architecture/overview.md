# Architecture Overview

Retrograde is a TypeScript pnpm monorepo. Chain adapters perform reads, the scanner
core orchestrates jobs and normalizes results, the vulnerability scanner analyzes
contracts, and everything is persisted to PostgreSQL as a canonical `ScanResult`.
Redis backs the Bull job queue.

For the locked technology stack, canonical schemas, and adapter contracts see
[ARCHITECTURE.md](../ARCHITECTURE.md).

## System context

```mermaid
flowchart TB
    user["Developer / Agent"]
    fe["@retrograde/frontend<br/>Next.js 14"]
    core["@retrograde/scanner-core<br/>schemas · queue · worker"]
    redis[("Redis 7<br/>Bull queue")]
    pg[("PostgreSQL 16<br/>scan_results")]
    evm["@retrograde/evm-adapter<br/>viem"]
    sol["@retrograde/solana-adapter<br/>JSON-RPC + Geyser"]
    vuln["@retrograde/vulnerability-scanner<br/>static + dynamic"]

    evmrpc["EVM RPC<br/>Alchemy · Infura · Chainstack · public"]
    solrpc["Solana RPC<br/>Helius · Chainstack · public"]

    user --> fe
    user -->|enqueue scan| core
    core <-->|jobs| redis
    core -->|persist ScanResult| pg
    core --> evm
    core --> vuln
    vuln --> evm
    core --> sol
    evm --> evmrpc
    sol --> solrpc
```

## Package dependency graph

```mermaid
flowchart LR
    core["scanner-core<br/>(canonical schemas)"]
    evm["evm-adapter"]
    sol["solana-adapter"]
    vuln["vulnerability-scanner"]
    fe["frontend"]

    evm --> core
    sol --> core
    vuln --> core
    vuln --> evm
    fe -. uses types .-> core
```

`scanner-core` owns the canonical schemas. Every other package conforms its output
to those schemas; nothing imports upward into a consumer.

## Endpoint scan sequence

```mermaid
sequenceDiagram
    participant Caller
    participant Queue as Bull queue (Redis)
    participant Worker as evmEndpointScan worker
    participant Adapter as EvmAdapter (viem)
    participant RPC as EVM RPC providers
    participant DB as PostgreSQL

    Caller->>Queue: enqueueEndpointScan({ chain, url, samples })
    Queue->>Worker: scan:endpoint job
    Worker->>Adapter: checkEndpoint(url, samples)
    Adapter->>RPC: timed requests (primary)
    alt primary fails
        Adapter->>RPC: failover + exponential backoff
    end
    RPC-->>Adapter: responses
    Adapter-->>Worker: EndpointHealth + p50/p95/p99
    Worker->>Worker: buildEndpointScanResult() → ScanResult
    Worker->>DB: persist ScanResult
    DB-->>Caller: stored result id
```

## Contract vulnerability scan flow

```mermaid
flowchart TB
    start["Contract address + chain"]
    bytecode["EvmAdapter.getContractBytecode()"]
    static["Static analysis<br/>dangerous opcodes · upgradeability ·<br/>missing bytecode · miner-influenced ops"]
    dynamic["Dynamic probes<br/>simulateTransaction()"]
    norm["Normalize → Vulnerability[]"]
    result["ScanResult<br/>targetType: contract<br/>status: vulnerable"]

    start --> bytecode
    bytecode --> static
    bytecode --> dynamic
    static --> norm
    dynamic --> norm
    norm --> result
```

## Provider failover model

Both adapters share the same failover philosophy: an ordered provider chain with
exponential backoff and retry before failing over to the next provider.

```mermaid
flowchart LR
    subgraph EVM
        a1["Alchemy"] --> i1["Infura"] --> c1["Chainstack"] --> p1["public RPC"]
    end
    subgraph Solana
        h2["Helius<br/>(+ Yellowstone Geyser)"] --> c2["Chainstack"] --> p2["public RPC"]
    end
```

## Canonical result

Every scan path converges on a single `ScanResult` shape (`id`, `chain`, `target`,
`targetType`, `status`, `latency`, `vulnerabilities`, `checkedAt`, `metadata`). The
authoritative zod definitions live in
[`packages/scanner-core/src/schemas.ts`](../../packages/scanner-core/src/schemas.ts).
