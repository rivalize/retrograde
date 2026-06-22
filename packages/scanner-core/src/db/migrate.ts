import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Client } from "pg";
import { z } from "zod";
import { createLogger } from "../logger.js";

const DatabaseUrlSchema = z.string().url();
const logger = createLogger({ name: "scanner-core-migrate" });

const SCHEMA_MIGRATIONS_TABLE = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
`;

/**
 * Runs scanner-core PostgreSQL migrations in filename order.
 *
 * Each migration is applied inside its own transaction and recorded in the
 * `schema_migrations` table so already-applied migrations are skipped on later
 * runs. A failing migration rolls back without leaving partial schema changes.
 *
 * @param databaseUrl - PostgreSQL connection string.
 * @returns Resolves after all pending migrations are applied.
 */
export async function runMigrations(
  databaseUrl = process.env.DATABASE_URL,
): Promise<void> {
  const parsedDatabaseUrl = DatabaseUrlSchema.parse(databaseUrl);
  const client = new Client({ connectionString: parsedDatabaseUrl });
  const currentDir = dirname(fileURLToPath(import.meta.url));
  const migrationsDir = join(currentDir, "../../migrations");

  await client.connect();

  try {
    await client.query(SCHEMA_MIGRATIONS_TABLE);

    const appliedResult = await client.query<{ filename: string }>(
      "SELECT filename FROM schema_migrations",
    );
    const applied = new Set(appliedResult.rows.map((row) => row.filename));

    const migrationFiles = (await readdir(migrationsDir))
      .filter((fileName) => fileName.endsWith(".sql"))
      .sort();

    for (const fileName of migrationFiles) {
      if (applied.has(fileName)) {
        logger.debug({ fileName }, "migration already applied; skipping");
        continue;
      }

      const sql = await readFile(join(migrationsDir, fileName), "utf8");

      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (filename) VALUES ($1)",
          [fileName],
        );
        await client.query("COMMIT");
        logger.info({ fileName }, "migration applied");
      } catch (error) {
        await client.query("ROLLBACK");
        logger.error({ fileName, error }, "migration failed; rolled back");
        throw error;
      }
    }
  } finally {
    await client.end();
  }
}

/**
 * True when this module was executed directly (e.g. `node migrate.js`) rather
 * than imported, so importing the runner never triggers a migration.
 */
function isMainModule(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  return import.meta.url === pathToFileURL(entry).href;
}

if (isMainModule()) {
  runMigrations().catch((error: unknown) => {
    logger.error({ error }, "migration run failed");
    process.exitCode = 1;
  });
}
