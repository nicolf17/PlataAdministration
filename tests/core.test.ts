import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { test } from "node:test";

import { DatabaseSync } from "node:sqlite";

import { previousMonths } from "../src/lib/dates";
import { formatMoney, parseAmountToMinor, toMajor } from "../src/lib/money";
import { buildRecommendations } from "../src/lib/recommendations";
import { createSessionToken, verifySessionToken } from "../src/lib/session-token";

test("los montos no se escalan por 100", () => {
  assert.equal(parseAmountToMinor("50.000"), 50_000);
  assert.equal(toMajor(50_000), 50_000);
  assert.match(formatMoney(50_000), /50\.000/);
});

test("previousMonths termina en el mes pedido", () => {
  assert.deepEqual(previousMonths("2026-01", 3), ["2025-11", "2025-12", "2026-01"]);
});

test("recomienda cuando se gasta más de lo que entra", () => {
  const result = buildRecommendations({
    month: "2026-01", incomeMinor: 100, expenseMinor: 200,
    spendingByCategory: [], cards: [], budgets: [],
  });
  assert.equal(result[0].id, "negative-savings");
});

test("el token de sesión rechaza firmas alteradas", async () => {
  const token = await createSessionToken("u1", "s1");
  assert.equal((await verifySessionToken(token))?.userId, "u1");
  assert.equal(await verifySessionToken(`${token.slice(0, -2)}xx`), null);
});

test("las migraciones crean todas las columnas de schema.prisma", () => {
  const db = new DatabaseSync(":memory:", { enableDoubleQuotedStringLiterals: true });
  // Prisma admite identificadores entre comillas dobles que aún no existen.
  const dir = "prisma/migrations";
  for (const name of readdirSync(dir).sort()) {
    const file = `${dir}/${name}/migration.sql`;
    if (existsSync(file)) db.exec(readFileSync(file, "utf8"));
  }
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)];
  const enums = [...schema.matchAll(/^enum (\w+)/gm)].map((m) => m[1]);
  const scalars = new Set(["String", "Int", "Float", "Boolean", "DateTime", ...enums]);
  for (const [, model, body] of models) {
    const columns = (db.prepare(`PRAGMA table_info("${model}")`).all() as { name: string }[]).map((c) => c.name);
    for (const [, field, type] of body.matchAll(/^\s+(\w+)\s+(\w+)\??(?!\[)/gm)) {
      if (scalars.has(type)) assert.ok(columns.includes(field), `falta ${model}.${field}`);
    }
  }
});
