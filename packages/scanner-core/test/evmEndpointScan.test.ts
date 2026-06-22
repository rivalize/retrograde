import { describe, expect, it, vi } from "vitest";
import { processEvmEndpointScan } from "../src/workers/evmEndpointScan.js";
import type { ScanEndpointJob } from "../src/jobs.js";
import type { ScanResult } from "../src/schemas.js";

const PAYLOAD: ScanEndpointJob = {
  type: "scan:endpoint",
  chain: "ethereum",
  url: "https://api.example/scan",
  samples: 3,
  timeoutMs: 5_000,
};

function createAdapterFactory(checkedAt: Date) {
  return vi.fn(() => ({
    scanEndpoint: vi.fn(async () => ({
      health: {
        url: PAYLOAD.url,
        status: "healthy" as const,
        statusCode: 200,
        latencyMs: 12,
        checkedAt,
        error: undefined,
      },
      latency: { p50: 10, p95: 20, p99: 30 },
      samples: [10, 12, 14],
    })),
  })) as never;
}

describe("processEvmEndpointScan", () => {
  it("produces a canonical ScanResult from the adapter output", async () => {
    const checkedAt = new Date("2026-05-26T00:00:00.000Z");
    const result = await processEvmEndpointScan(PAYLOAD, {
      adapterFactory: createAdapterFactory(checkedAt),
    });

    expect(result).toMatchObject({
      chain: "ethereum",
      target: PAYLOAD.url,
      targetType: "endpoint",
      status: "healthy",
      checkedAt,
      metadata: {
        adapter: "evm",
        statusCode: 200,
        sampleCount: 3,
      },
    });
  });

  it("persists the result when a repository is provided", async () => {
    const checkedAt = new Date("2026-05-26T00:00:00.000Z");
    const saved: ScanResult[] = [];
    const repository = {
      save: vi.fn(async (result: ScanResult) => {
        saved.push(result);
      }),
      close: vi.fn(async () => undefined),
    };

    const result = await processEvmEndpointScan(PAYLOAD, {
      adapterFactory: createAdapterFactory(checkedAt),
      repository,
    });

    expect(repository.save).toHaveBeenCalledTimes(1);
    expect(saved[0]).toEqual(result);
  });

  it("does not require a repository", async () => {
    const checkedAt = new Date("2026-05-26T00:00:00.000Z");

    await expect(
      processEvmEndpointScan(PAYLOAD, {
        adapterFactory: createAdapterFactory(checkedAt),
      }),
    ).resolves.toMatchObject({ status: "healthy" });
  });
});
