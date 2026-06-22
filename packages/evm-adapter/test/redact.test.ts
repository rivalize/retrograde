import { describe, expect, it } from "vitest";
import { redactSecrets } from "../src/redact.js";
import { toErrorMessage } from "../src/errors.js";

describe("redactSecrets", () => {
  it("masks Alchemy and Infura API keys embedded in URL paths", () => {
    expect(
      redactSecrets(
        "request to https://eth-mainnet.g.alchemy.com/v2/abcd1234SECRETkey failed",
      ),
    ).toBe("request to https://eth-mainnet.g.alchemy.com/v2/*** failed");

    expect(
      redactSecrets("https://mainnet.infura.io/v3/0011223344556677 timed out"),
    ).toBe("https://mainnet.infura.io/v3/*** timed out");
  });

  it("masks API keys passed as query parameters", () => {
    expect(
      redactSecrets(
        "https://mainnet.helius-rpc.com/?api-key=super-secret-value error",
      ),
    ).toBe("https://mainnet.helius-rpc.com/?api-key=*** error");
  });

  it("masks credentials embedded in URL userinfo", () => {
    expect(redactSecrets("https://user:p4ssw0rd@node.example/rpc")).toBe(
      "https://***@node.example/rpc",
    );
  });

  it("leaves non-secret text untouched", () => {
    expect(redactSecrets("connection refused")).toBe("connection refused");
  });
});

describe("toErrorMessage", () => {
  it("redacts secrets from error messages", () => {
    const error = new Error(
      "failed: https://eth-mainnet.g.alchemy.com/v2/abcd1234SECRETkey",
    );
    expect(toErrorMessage(error)).toBe(
      "failed: https://eth-mainnet.g.alchemy.com/v2/***",
    );
  });
});
