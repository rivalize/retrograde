import pino from "pino";
import { describe, expect, it, vi } from "vitest";
import { EvmAdapter } from "../src/adapter.js";
import {
  assertSafeScanUrl,
  BlockedUrlError,
  isPrivateAddress,
} from "../src/ssrf.js";

const logger = pino({ level: "silent" });

describe("isPrivateAddress", () => {
  it("flags loopback, private, link-local, and reserved IPv4 ranges", () => {
    for (const ip of [
      "0.0.0.0",
      "127.0.0.1",
      "10.1.2.3",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.1.1",
      "169.254.169.254",
      "100.64.0.1",
      "198.18.0.1",
      "224.0.0.1",
    ]) {
      expect(isPrivateAddress(ip)).toBe(true);
    }
  });

  it("allows public IPv4 addresses", () => {
    for (const ip of ["8.8.8.8", "1.1.1.1", "93.184.216.34", "172.32.0.1"]) {
      expect(isPrivateAddress(ip)).toBe(false);
    }
  });

  it("flags loopback, link-local, unique-local, and mapped IPv6", () => {
    for (const ip of ["::1", "::", "fe80::1", "fc00::1", "fd12::1", "::ffff:127.0.0.1"]) {
      expect(isPrivateAddress(ip)).toBe(true);
    }
  });

  it("allows public IPv6 addresses", () => {
    expect(isPrivateAddress("2606:4700:4700::1111")).toBe(false);
  });
});

describe("assertSafeScanUrl", () => {
  it("rejects non-http(s) protocols", async () => {
    await expect(
      assertSafeScanUrl("file:///etc/passwd"),
    ).rejects.toBeInstanceOf(BlockedUrlError);
    await expect(assertSafeScanUrl("ftp://example.com")).rejects.toBeInstanceOf(
      BlockedUrlError,
    );
  });

  it("rejects localhost and private IP literals without resolving", async () => {
    await expect(assertSafeScanUrl("http://localhost/x")).rejects.toBeInstanceOf(
      BlockedUrlError,
    );
    await expect(
      assertSafeScanUrl("http://169.254.169.254/latest/meta-data"),
    ).rejects.toBeInstanceOf(BlockedUrlError);
    await expect(
      assertSafeScanUrl("http://127.0.0.1:5432"),
    ).rejects.toBeInstanceOf(BlockedUrlError);
    await expect(assertSafeScanUrl("http://[::1]/x")).rejects.toBeInstanceOf(
      BlockedUrlError,
    );
  });

  it("rejects hostnames that resolve to private addresses", async () => {
    const resolver = async () => ["10.0.0.5"];
    await expect(
      assertSafeScanUrl("https://internal.example", { resolver }),
    ).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("allows hostnames that resolve to public addresses", async () => {
    const resolver = async () => ["93.184.216.34"];
    await expect(
      assertSafeScanUrl("https://api.example/scan", { resolver }),
    ).resolves.toBe("https://api.example/scan");
  });
});

describe("EvmAdapter SSRF protection", () => {
  it("blocks endpoint scans against private targets before fetching", async () => {
    const fetchFn = vi.fn<typeof fetch>(
      async () => new Response("ok", { status: 200 }),
    );
    const adapter = new EvmAdapter({
      chain: "ethereum",
      fetchFn,
      providers: [],
      logger,
      resolveHostname: async () => ["10.0.0.1"],
    });

    await expect(
      adapter.scanEndpoint("https://internal.example/scan"),
    ).rejects.toBeInstanceOf(BlockedUrlError);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
