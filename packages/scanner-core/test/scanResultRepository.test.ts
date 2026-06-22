import { describe, expect, it, vi } from "vitest";
import { createScanResultRepository } from "../src/db/scanResultRepository.js";
import type { ScanResult } from "../src/schemas.js";

function createScanResult(overrides: Partial<ScanResult> = {}): ScanResult {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    chain: "ethereum",
    target: "https://api.example/scan",
    targetType: "endpoint",
    status: "healthy",
    latency: { p50: 1, p95: 2, p99: 3 },
    vulnerabilities: [],
    checkedAt: new Date("2026-05-26T00:00:00.000Z"),
    metadata: { adapter: "evm" },
    ...overrides,
  };
}

describe("createScanResultRepository", () => {
  it("inserts a validated scan result with serialized JSONB columns", async () => {
    const query = vi.fn(async () => ({ rows: [], rowCount: 1 }));
    const end = vi.fn(async () => undefined);
    const pool = { query, end } as never;

    const repository = createScanResultRepository({ pool });
    const result = createScanResult({
      vulnerabilities: [
        {
          id: "vuln-1",
          severity: "high",
          type: "dangerous-opcode",
          description: "SELFDESTRUCT present",
          location: "opcode:SELFDESTRUCT",
        },
      ],
    });

    await repository.save(result);

    expect(query).toHaveBeenCalledTimes(1);
    const [, params] = query.mock.calls[0] as [string, unknown[]];
    expect(params[0]).toBe(result.id);
    expect(params[3]).toBe("endpoint");
    expect(params[5]).toBe(JSON.stringify(result.latency));
    expect(params[6]).toBe(JSON.stringify(result.vulnerabilities));
    expect(params[8]).toBe(JSON.stringify(result.metadata));
  });

  it("rejects malformed scan results before touching the database", async () => {
    const query = vi.fn(async () => ({ rows: [], rowCount: 0 }));
    const pool = { query, end: vi.fn() } as never;
    const repository = createScanResultRepository({ pool });

    await expect(
      repository.save({ ...createScanResult(), id: "not-a-uuid" }),
    ).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });

  it("closes the underlying pool", async () => {
    const end = vi.fn(async () => undefined);
    const pool = { query: vi.fn(), end } as never;
    const repository = createScanResultRepository({ pool });

    await repository.close();

    expect(end).toHaveBeenCalledTimes(1);
  });
});
