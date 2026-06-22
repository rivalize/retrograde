import { describe, expect, it } from "vitest";
import {
  assertSafeScanUrl,
  isPrivateAddress,
  BlockedUrlError,
} from "../src/ssrf.js";

const publicResolver = async () => ["93.184.216.34"];

describe("assertSafeScanUrl", () => {
  it("allows a public https URL", async () => {
    await expect(
      assertSafeScanUrl("https://rpc.example/path", {
        resolver: publicResolver,
      }),
    ).resolves.toContain("https://rpc.example/");
  });

  it("rejects non-http(s) protocols", async () => {
    await expect(
      assertSafeScanUrl("file:///etc/passwd", { resolver: publicResolver }),
    ).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("rejects localhost", async () => {
    await expect(
      assertSafeScanUrl("http://localhost:8899", { resolver: publicResolver }),
    ).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("rejects private hostnames by resolved address", async () => {
    await expect(
      assertSafeScanUrl("https://internal.example", {
        resolver: async () => ["10.1.2.3"],
      }),
    ).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("rejects the cloud metadata IP literal", async () => {
    await expect(
      assertSafeScanUrl("http://169.254.169.254/latest/meta-data", {
        resolver: publicResolver,
      }),
    ).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("rejects IPv6 loopback", async () => {
    await expect(
      assertSafeScanUrl("http://[::1]:8899", { resolver: publicResolver }),
    ).rejects.toBeInstanceOf(BlockedUrlError);
  });
});

describe("isPrivateAddress", () => {
  it("flags private and reserved ranges", () => {
    expect(isPrivateAddress("127.0.0.1")).toBe(true);
    expect(isPrivateAddress("10.0.0.1")).toBe(true);
    expect(isPrivateAddress("169.254.169.254")).toBe(true);
    expect(isPrivateAddress("::1")).toBe(true);
    expect(isPrivateAddress("fd00::1")).toBe(true);
  });

  it("allows public addresses", () => {
    expect(isPrivateAddress("93.184.216.34")).toBe(false);
    expect(isPrivateAddress("2606:2800:220:1:248:1893:25c8:1946")).toBe(false);
  });
});
