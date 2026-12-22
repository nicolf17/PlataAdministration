// Aplica en Turso las migraciones pendientes (Prisma Migrate no se conecta a Turso).
// Sin TURSO_DATABASE_URL no hace nada.
import { createClient } from "@libsql/client";
import { readdirSync, readFileSync } from "node:fs";

const url = process.env.TURSO_DATABASE_URL;
if (!url) process.exit(0);

const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
await db.execute('CREATE TABLE IF NOT EXISTS "_turso_migrations" (name TEXT PRIMARY KEY)');
const done = new Set(
  (await db.execute('SELECT name FROM "_turso_migrations"')).rows.map((r) => r.name),
);

const dir = new URL("./migrations/", import.meta.url);
const names = readdirSync(dir, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();

for (const name of names) {
  if (done.has(name)) continue;
  let sql = readFileSync(new URL(`${name}/migration.sql`, dir), "utf8");
  // add_user crea índices sobre columnas antes de agregarlas. SQLite local lo
  // tolera y Turso no: se agregan primero las columnas, sin editar la migración.
  if (name === "20261110140000_add_user") {
    const alter = /^ALTER TABLE .* ADD COLUMN .*;$/gm;
    const columns = sql.match(alter) ?? [];
    sql = sql.replace(alter, "").replace("-- CreateIndex", `${columns.join("\n")}\n\n-- CreateIndex`);
  }
  const record = `INSERT INTO "_turso_migrations" (name) VALUES ('${name}');`;
  await db.executeMultiple(`${sql}\n;${record}`);
  console.log(`[turso] migración aplicada: ${name}`);
}
db.close();
