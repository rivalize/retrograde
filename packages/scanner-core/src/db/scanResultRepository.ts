import { Pool } from "pg";
import { ScanResultSchema, type ScanResult } from "../schemas.js";

/**
 * Persists canonical {@link ScanResult} records to PostgreSQL.
 */
export interface ScanResultRepository {
  /**
   * Inserts a single scan result. Existing rows with the same id are left
   * untouched so retried jobs do not error or duplicate.
   *
   * @param result - Canonical scan result to persist.
   */
  save(result: ScanResult): Promise<void>;
  /** Releases the underlying connection pool. */
  close(): Promise<void>;
}

export interface ScanResultRepositoryOptions {
  /** PostgreSQL connection string. Defaults to `process.env.DATABASE_URL`. */
  databaseUrl?: string;
  /** Pre-built pool, primarily for tests. Takes precedence over `databaseUrl`. */
  pool?: Pool;
}

const INSERT_SCAN_RESULT = `
  INSERT INTO scan_results (
    id, chain, target, target_type, status,
    latency, vulnerabilities, checked_at, metadata
  )
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
  ON CONFLICT (id) DO NOTHING
`;

/**
 * Creates a PostgreSQL-backed {@link ScanResultRepository}.
 *
 * @param options - Connection options or an injected pool.
 * @returns A repository for persisting scan results.
 */
export function createScanResultRepository(
  options: ScanResultRepositoryOptions = {},
): ScanResultRepository {
  const pool =
    options.pool ??
    new Pool({
      connectionString: options.databaseUrl ?? process.env.DATABASE_URL,
    });

  return {
    async save(result: ScanResult): Promise<void> {
      const parsed = ScanResultSchema.parse(result);
      await pool.query(INSERT_SCAN_RESULT, [
        parsed.id,
        parsed.chain,
        parsed.target,
        parsed.targetType,
        parsed.status,
        JSON.stringify(parsed.latency),
        JSON.stringify(parsed.vulnerabilities),
        parsed.checkedAt,
        JSON.stringify(parsed.metadata),
      ]);
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}
