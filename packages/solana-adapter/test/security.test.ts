import pino from "pino";
import { PublicKey } from "@solana/web3.js";
import { describe, expect, it, vi } from "vitest";
import { SolanaAdapter } from "../src/adapter.js";
import { UnconstrainedProgramAccountsError } from "../src/errors.js";
import { redactSecrets } from "../src/redact.js";
import type { SolanaConnection, SolanaRpcProvider } from "../src/types.js";

const logger = pino({ level: "silent" });
const PROGRAM = new PublicKey("11111111111111111111111111111111");

function createProvider(connection: SolanaConnection): SolanaRpcProvider {
  return { name: "helius", url: "https://helius.example", connection };
}

function baseConnection(): SolanaConnection {
  return {
    async getAccountInfo() {
      return null;
    },
    async getProgramAccounts() {
      return [];
    },
    async getSlot() {
      return 1;
    },
    onAccountChange() {
      return 1;
    },
    async removeAccountChangeListener() {
      return undefined;
    },
  };
}

describe("redactSecrets", () => {
  it("masks Helius api-key query parameters", () => {
    const url = "https://mainnet.helius-rpc.com/?api-key=secret-key-123456";
    expect(redactSecrets(url)).toBe(
      "https://mainnet.helius-rpc.com/?api-key=***",
    );
  });

  it("masks URL userinfo credentials", () => {
    expect(redactSecrets("https://user:pass@rpc.example")).toBe(
      "https://***@rpc.example",
    );
  });
});

describe("SolanaAdapter.getProgramAccounts guard", () => {
  it("rejects an unconstrained request", async () => {
    const adapter = new SolanaAdapter({
      providers: [createProvider(baseConnection())],
      logger,
    });

    await expect(
      adapter.getProgramAccounts(PROGRAM.toBase58(), {}),
    ).rejects.toBeInstanceOf(UnconstrainedProgramAccountsError);
  });

  it("rejects an empty filters array", async () => {
    const adapter = new SolanaAdapter({
      providers: [createProvider(baseConnection())],
      logger,
    });

    await expect(
      adapter.getProgramAccounts(PROGRAM.toBase58(), { filters: [] }),
    ).rejects.toBeInstanceOf(UnconstrainedProgramAccountsError);
  });

  it("allows a dataSlice-constrained request", async () => {
    const getProgramAccounts = vi.fn(async () => []);
    const adapter = new SolanaAdapter({
      providers: [
        createProvider({ ...baseConnection(), getProgramAccounts }),
      ],
      logger,
    });

    await expect(
      adapter.getProgramAccounts(PROGRAM.toBase58(), {
        dataSlice: { offset: 0, length: 8 },
      }),
    ).resolves.toEqual([]);
    expect(getProgramAccounts).toHaveBeenCalledTimes(1);
  });
});

describe("SolanaAdapter.checkEndpoint SSRF guard", () => {
  it("marks a private endpoint as down without fetching", async () => {
    const fetchFn = vi.fn<typeof fetch>(
      async () => new Response("ok", { status: 200 }),
    );
    const adapter = new SolanaAdapter({
      providers: [],
      fetchFn,
      logger,
      urlResolver: async () => ["10.0.0.5"],
    });

    const health = await adapter.checkEndpoint("https://internal.example");

    expect(health.status).toBe("down");
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
