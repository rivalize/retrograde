import { isIP } from "node:net";
import { lookup } from "node:dns/promises";

/**
 * Resolves a hostname to one or more IP addresses.
 *
 * Injectable so scan-time URL validation can be tested deterministically and so
 * callers can supply custom DNS behavior.
 */
export type HostnameResolver = (hostname: string) => Promise<string[]>;

/**
 * Default resolver backed by the Node.js DNS resolver.
 *
 * @param hostname - Hostname to resolve.
 * @returns All resolved IPv4 and IPv6 addresses.
 */
export const defaultHostnameResolver: HostnameResolver = async (hostname) => {
  const records = await lookup(hostname, { all: true });
  return records.map((record) => record.address);
};

export interface SafeUrlOptions {
  resolver?: HostnameResolver;
  allowedProtocols?: readonly string[];
}

export class BlockedUrlError extends Error {
  readonly url: string;
  readonly reason: string;

  /**
   * Creates an error describing why a scan URL was blocked.
   *
   * @param url - The URL that failed validation.
   * @param reason - Human-readable reason the URL was rejected.
   * @returns Blocked URL error instance.
   */
  constructor(url: string, reason: string) {
    super(`Blocked scan URL: ${reason}`);
    this.name = "BlockedUrlError";
    this.url = url;
    this.reason = reason;
  }
}

const DEFAULT_ALLOWED_PROTOCOLS = ["http:", "https:"] as const;

/**
 * Validates that a URL is safe to fetch during a scan, guarding against SSRF.
 *
 * Rejects non-HTTP(S) schemes and any host that resolves to a loopback,
 * link-local, private, or otherwise non-public address.
 *
 * @param rawUrl - Caller-supplied URL to validate.
 * @param options - Optional resolver and protocol allowlist.
 * @returns The normalized URL string when it is safe to fetch.
 * @throws BlockedUrlError when the URL is malformed or resolves to a non-public host.
 */
export async function assertSafeScanUrl(
  rawUrl: string,
  options: SafeUrlOptions = {},
): Promise<string> {
  const resolver = options.resolver ?? defaultHostnameResolver;
  const allowedProtocols =
    options.allowedProtocols ?? DEFAULT_ALLOWED_PROTOCOLS;

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new BlockedUrlError(rawUrl, "malformed URL");
  }

  if (!allowedProtocols.includes(url.protocol)) {
    throw new BlockedUrlError(
      rawUrl,
      `protocol "${url.protocol}" is not allowed`,
    );
  }

  let hostname = url.hostname;
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    hostname = hostname.slice(1, -1);
  }

  if (hostname.length === 0) {
    throw new BlockedUrlError(rawUrl, "missing hostname");
  }

  const lowerHostname = hostname.toLowerCase();
  if (lowerHostname === "localhost" || lowerHostname.endsWith(".localhost")) {
    throw new BlockedUrlError(rawUrl, "localhost is not allowed");
  }

  let addresses: string[];
  if (isIP(hostname) !== 0) {
    addresses = [hostname];
  } else {
    try {
      addresses = await resolver(hostname);
    } catch {
      throw new BlockedUrlError(
        rawUrl,
        `hostname "${hostname}" did not resolve`,
      );
    }

    if (addresses.length === 0) {
      throw new BlockedUrlError(
        rawUrl,
        `hostname "${hostname}" did not resolve`,
      );
    }
  }

  for (const address of addresses) {
    if (isPrivateAddress(address)) {
      throw new BlockedUrlError(
        rawUrl,
        `host resolves to non-public address ${address}`,
      );
    }
  }

  return url.toString();
}

/**
 * Determines whether an IP address is private, loopback, link-local, or reserved.
 *
 * @param ip - IPv4 or IPv6 address literal.
 * @returns `true` when the address is not publicly routable.
 */
export function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    return isPrivateIPv4(ip);
  }
  if (version === 6) {
    return isPrivateIPv6(ip);
  }
  return false;
}

function isPrivateIPv4(ip: string): boolean {
  const octets = ip.split(".").map((part) => Number(part));
  if (
    octets.length !== 4 ||
    octets.some((value) => !Number.isInteger(value) || value < 0 || value > 255)
  ) {
    return false;
  }

  const [a, b] = octets as [number, number, number, number];

  if (a === 0) return true; // 0.0.0.0/8 "this network"
  if (a === 10) return true; // 10.0.0.0/8 private
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 192 && b === 0 && octets[2] === 0) return true; // 192.0.0.0/24
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking
  if (a >= 224) return true; // 224.0.0.0/3 multicast + reserved

  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const address = ip.toLowerCase();

  if (address === "::" || address === "::1") {
    return true; // unspecified + loopback
  }

  const mappedIpv4 = address.match(
    /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/,
  );
  if (mappedIpv4 && mappedIpv4[1]) {
    return isPrivateIPv4(mappedIpv4[1]);
  }

  if (address.startsWith("fe80")) return true; // link-local fe80::/10
  if (address.startsWith("fc") || address.startsWith("fd")) return true; // unique-local fc00::/7
  if (address.startsWith("ff")) return true; // multicast ff00::/8

  return false;
}
