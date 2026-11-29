import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Client } = pg;
const expectedProjectRef = process.env.SUPABASE_DB_PROJECT_REF;
const rawConnectionString = process.env.SUPABASE_DB_URL;

if (!expectedProjectRef || !rawConnectionString) {
  throw new Error(
    "Set SUPABASE_DB_PROJECT_REF and SUPABASE_DB_URL in .env.local before applying migrations.",
  );
}

let connectionUrl;
try {
  connectionUrl = new URL(rawConnectionString);
} catch {
  throw new Error("SUPABASE_DB_URL must be a valid PostgreSQL connection URL.");
}

if (!["postgres:", "postgresql:"].includes(connectionUrl.protocol)) {
  throw new Error("SUPABASE_DB_URL must use the postgres or postgresql protocol.");
}

const username = decodeURIComponent(connectionUrl.username);
const isDirectConnection =
  connectionUrl.hostname === `db.${expectedProjectRef}.supabase.co`;
const isSessionPoolerConnection =
  connectionUrl.hostname.endsWith(".pooler.supabase.com") &&
  username.endsWith(`.${expectedProjectRef}`);

if (!isDirectConnection && !isSessionPoolerConnection) {
  throw new Error(
    "SUPABASE_DB_URL does not match SUPABASE_DB_PROJECT_REF. Check the project's Connect details.",
  );
}

if (connectionUrl.pathname !== "/postgres") {
  throw new Error("SUPABASE_DB_URL must connect to the postgres database.");
}

for (const option of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) {
  connectionUrl.searchParams.delete(option);
}

const migrationDirectory = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "supabase",
  "migrations",
);
const migrationFiles = (await readdir(migrationDirectory))
  .filter((name) => /^\d{4}_.+\.sql$/i.test(name))
  .sort();

if (migrationFiles.length === 0) {
  throw new Error("No SQL migration files were found.");
}

const client = new Client({
  connectionString: connectionUrl.toString(),
  ssl: { rejectUnauthorized: true },
  application_name: "one-hub-migrations",
});

let connected = false;
try {
  await client.connect();
  connected = true;

  for (const filename of migrationFiles) {
    const sql = await readFile(join(migrationDirectory, filename), "utf8");
    console.log(`Applying ${filename}`);

    try {
      await client.query("begin");
      await client.query(sql);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw new Error(`Failed applying ${filename}: ${error.message}`);
    }

    console.log(`Applied ${filename}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (connected) {
    await client.end();
  }
}
