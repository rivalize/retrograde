interface RedactionRule {
  pattern: RegExp;
  replacement: string;
}

const REDACTION_RULES: readonly RedactionRule[] = [
  // API keys / tokens passed as query parameters (Helius ?api-key=<key>).
  {
    pattern:
      /([?&](?:api[-_]?key|access[-_]?token|token|key|secret)=)[^&\s"']+/gi,
    replacement: "$1***",
  },
  // Provider API keys embedded in URL paths (/v2/<key>, /v3/<key>).
  { pattern: /(\/v[23]\/)[A-Za-z0-9_-]{8,}/g, replacement: "$1***" },
  // Credentials embedded in URL userinfo (https://user:pass@host).
  { pattern: /(https?:\/\/)[^/\s:@]+:[^/\s@]+@/g, replacement: "$1***@" },
];

/**
 * Redacts RPC provider secrets (API keys, tokens, credentials) from a string so
 * that error messages, logs, and persisted metadata never leak them.
 *
 * @param input - Text that may contain provider URLs or credentials.
 * @returns The input with detected secrets masked.
 */
export function redactSecrets(input: string): string {
  let output = input;
  for (const rule of REDACTION_RULES) {
    output = output.replace(rule.pattern, rule.replacement);
  }
  return output;
}
