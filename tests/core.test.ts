import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { test } from "node:test";

import { DatabaseSync } from "node:sqlite";

import { ipFrom } from "../src/lib/request-ip";
import { previousMonths, todayKey } from "../src/lib/dates";
import { effectiveBudgets } from "../src/lib/budgets";
import { categoryEmoji } from "../src/lib/category-emoji";
import { fieldMessage } from "../src/lib/field-message";
import { goalProgress } from "../src/lib/goals";
import { buildInsights, netWorthEffect, type InsightTx } from "../src/lib/insights";
import { formatAmountInput, formatMoney, parseAmountToMinor, toMajor } from "../src/lib/money";
import { cardProblem, chosenCategories, missingCategories, startingBalance } from "../src/lib/onboarding";
import { detectMoneyMove } from "../src/lib/money-moves";
import { buildNotices } from "../src/lib/notices";
import { buildRecommendations } from "../src/lib/recommendations";
import { buildReminder, momentAt } from "../src/lib/reminders";
import { dateInMonth, nextDueDate } from "../src/lib/recurring";
import { matchesSearch } from "../src/lib/search";
import { detectCategory, matchRule, normalizeText } from "../src/lib/rules";
import { createSessionToken, verifySessionToken } from "../src/lib/session-token";

test("los montos no se escalan por 100", () => {
  assert.equal(parseAmountToMinor("50.000"), 50_000);
  assert.equal(toMajor(50_000), 50_000);
  assert.match(formatMoney(50_000), /50\.000/);
});

test("los montos que no caben en la base se rechazan", () => {
  assert.equal(parseAmountToMinor("2.000.000.000"), 2_000_000_000);
  assert.equal(parseAmountToMinor("3.000.000.000"), null);
  assert.equal(formatAmountInput("30000000000"), "300.000.000");
});

test("hoy se calcula en hora de Colombia", () => {
  assert.equal(todayKey(new Date("2026-02-01T02:00:00Z")), "2026-01-31");
  assert.equal(todayKey(new Date("2026-02-01T05:00:00Z")), "2026-02-01");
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

test("pagar la tarjeta no cambia el patrimonio, ni desde efectivo", () => {
  const active = { archived: false };
  const pay = { date: new Date(), type: "TRANSFER" as const, amountMinor: 50, transferAccount: null, creditCard: active, category: null };
  assert.equal(netWorthEffect({ ...pay, account: active }), 0);
  assert.equal(netWorthEffect({ ...pay, account: null }), 0);
});

test("insights: saldo por día, calendario y comparación hasta el mismo día", () => {
  const tx = (date: string, amountMinor: number, extra: Partial<InsightTx> = {}): InsightTx => ({
    date: new Date(`${date}T12:00:00Z`), type: "EXPENSE", amountMinor,
    account: null, transferAccount: null, creditCard: null,
    category: { id: "c", name: "Comida", color: "#fff" }, ...extra,
  });
  const active = { archived: false };
  const result = buildInsights({
    month: "2026-03", today: "2026-03-03", netWorthMinor: 1000,
    txs: [
      tx("2026-02-02", 10), tx("2026-02-20", 999),
      tx("2026-03-01", 500, { type: "INCOME", category: null }),
      tx("2026-03-02", 40), tx("2026-03-02", 60, { creditCard: active }),
      tx("2026-03-03", 300, { type: "TRANSFER", account: active, creditCard: active }),
      tx("2026-03-02", 77, { account: { archived: true } }),
      tx("2026-03-30", 50), tx("2026-04-01", 100, { type: "INCOME" }),
    ],
  });
  // Lo futuro (30 mar, 1 abr) se descuenta: hoy hay 1000 + 50 - 100.
  assert.deepEqual(result.balance.map((p) => p.balanceMinor), [550, 1050, 950, 950]);
  assert.equal(result.days[1].spentMinor, 177);
  assert.equal(result.days.length, 31);
  assert.deepEqual(
    [result.changes[0].previousMinor, result.changes[0].currentMinor],
    [10, 177],
  );
  const past = buildInsights({ month: "2026-02", today: "2026-03-03", netWorthMinor: 0, txs: [tx("2026-02-20", 9)] });
  assert.equal(past.throughDay, null);
  assert.equal(past.balance.length, 29);
});

test("reglas: ignora mayúsculas y tildes, y gana el texto más largo", () => {
  const rules = [{ pattern: "uber" }, { pattern: "uber eats" }, { pattern: normalizeText(" Éxito ") }];
  assert.equal(matchRule("UBER *TRIP", rules)?.pattern, "uber");
  assert.equal(matchRule("Uber  Eats cena", rules)?.pattern, "uber eats");
  assert.equal(matchRule("Almacenes ÉXITO", rules)?.pattern, "exito");
  assert.equal(matchRule("Taxi", rules), null);
});

test("metas: aporte mensual, cumplida y vencida", () => {
  const goal = { targetMinor: 1000, savedMinor: 100, targetDate: "2027-02-10" };
  assert.equal(goalProgress(goal, "2026-12-23").monthlyMinor, 300);
  assert.equal(goalProgress({ ...goal, savedMinor: 1200 }, "2026-12-23").done, true);
  assert.equal(goalProgress(goal, "2027-02-11").overdue, true);
  assert.equal(goalProgress({ ...goal, targetDate: null }, "2026-12-23").monthlyMinor, null);
});

test("detecta la categoría por la descripción", () => {
  const cats = ["Alimentación", "Transporte", "Hogar", "Mascotas"].map((name) => ({ id: name, name }));
  const find = (text: string, rules: { pattern: string; categoryId: string }[] = []) =>
    detectCategory(text, "EXPENSE", cats, rules);
  assert.equal(find("UBER *TRIP").category?.id, "Transporte");
  assert.equal(find("Gasolina moto").category?.id, "Transporte");
  assert.equal(find("uber eats").category?.id, "Alimentación");
  assert.equal(find("Recibo de la luz").category?.id, "Hogar");
  assert.equal(find("mascotas varias").category?.id, "Mascotas");
  assert.equal(find("búsqueda").category, null);
  assert.equal(find("Farmacia").missing, "salud");
  assert.equal(find("uber", [{ pattern: "uber", categoryId: "Hogar" }]).category?.id, "Hogar");
});

test("cada categoría recibe un emoji según su nombre", () => {
  const expected = {
    Mercado: "🛒", Compras: "🛍️", Alimentación: "🍲", Transporte: "🚌", Hogar: "🏠", Servicios: "💡",
    Salud: "💊", Entretenimiento: "🎬", Ropa: "👕", Educación: "🎓", Suscripciones: "📺",
    Salario: "💼", Mascotas: "🐾", "Sin categoría": "❔", Xyz: "🏷️",
  };
  for (const [name, emoji] of Object.entries(expected)) assert.equal(categoryEmoji(name), emoji, name);
});

test("presupuestos: se repiten hasta que cambian o se quitan", () => {
  const rows = [
    { categoryId: "a", month: "2026-10", limitMinor: 100 },
    { categoryId: "a", month: "2026-12", limitMinor: 150 },
    { categoryId: "b", month: "2026-10", limitMinor: 500 },
    { categoryId: "b", month: "2027-01", limitMinor: 0 },
  ];
  const at = (month: string) => effectiveBudgets(rows, month).map((r) => [r.categoryId, r.limitMinor]);
  assert.deepEqual(at("2026-09"), []);
  assert.deepEqual(at("2026-11"), [["b", 500], ["a", 100]]);
  assert.deepEqual(at("2026-12"), [["b", 500], ["a", 150]]);
  assert.deepEqual(at("2027-03"), [["a", 150]]);
});

test("gastos fijos: el día se ajusta al mes y no se salta ninguno", () => {
  assert.equal(dateInMonth("2027-02", 31), "2027-02-28");
  assert.equal(nextDueDate("2026-12-23", 23), "2026-12-23");
  assert.equal(nextDueDate("2026-12-23", 5), "2027-01-05");
  assert.equal(nextDueDate("2027-02-28", 31), "2027-02-28");
});

test("avisa el pago de la tarjeta solo si hay deuda y falta poco", () => {
  const base = { month: "2026-12", incomeMinor: 100, expenseMinor: 85, spendingByCategory: [], budgets: [] };
  const card = { id: "c", name: "Visa", limitMinor: 1000, debtMinor: 10, dueDay: 2 };
  const ids = (today: string | undefined, debtMinor = 10) =>
    buildRecommendations({ ...base, today, cards: [{ ...card, debtMinor }] }).map((item) => item.id);
  assert.ok(ids("2026-12-28").includes("due-c"));
  assert.ok(!ids("2026-12-27").includes("due-c"));
  assert.ok(!ids("2026-12-28", 0).includes("due-c"));
  assert.ok(!ids(undefined).includes("due-c"));
});

test("la búsqueda ignora tildes y encuentra por monto", () => {
  const row = { description: "Éxito Laureles", amountMinor: 45_000, categoryName: "Alimentación", accountName: "Nequi", cardName: null };
  assert.ok(matchesSearch(row, "exito nequi"));
  assert.ok(matchesSearch(row, "45.000"));
  assert.ok(!matchesSearch(row, "exito visa"));
});

test("los campos inválidos explican qué falta", () => {
  const field = { type: "text", value: "", autocomplete: "", inputMode: "", validationMessage: "x", validity: { valueMissing: true } };
  assert.equal(fieldMessage(field), "Completa este campo.");
  assert.equal(fieldMessage({ ...field, autocomplete: "current-password" }), "Escribe la contraseña.");
  assert.equal(fieldMessage({ ...field, type: "date", validity: { valueMissing: true, badInput: true } }), "Completa la fecha.");
  assert.equal(fieldMessage({ ...field, value: "abc", minLength: 10, validity: { tooShort: true } }), "Mínimo 10 caracteres. Llevas 3.");
  assert.equal(fieldMessage({ ...field, validity: { customError: true } }), "x");
});

test("los avisos salen a tiempo y con una clave por etapa", () => {
  const card = { id: "c", name: "Visa", debtMinor: 10, dueDay: 2 };
  const budget = { categoryId: "k", categoryName: "Hogar", limitMinor: 100, spentMinor: 80 };
  const keys = (today: string, debtMinor = 10, spentMinor = 0) =>
    buildNotices({ today, cards: [{ ...card, debtMinor }], budgets: [{ ...budget, spentMinor }] }).map(({ key }) => key);
  assert.deepEqual(keys("2026-12-29"), []);
  assert.deepEqual(keys("2026-12-30"), ["card:c:2027-01-02:pronto"]);
  assert.deepEqual(keys("2027-01-02"), ["card:c:2027-01-02:hoy"]);
  assert.deepEqual(keys("2027-01-02", 0), []);
  assert.deepEqual(keys("2026-12-10", 0, 80), ["budget:k:2026-12:near"]);
  assert.deepEqual(keys("2026-12-10", 0, 100), ["budget:k:2026-12:near"]);
  assert.deepEqual(keys("2026-12-10", 0, 101), ["budget:k:2026-12:over"]);
});

test("la IP sale solo de la cabecera de la plataforma", () => {
  const spoofed = new Headers({
    "x-real-ip": "1.1.1.1",
    "fly-client-ip": "2.2.2.2",
    "x-forwarded-for": "3.3.3.3, 4.4.4.4",
  });
  process.env.VERCEL = "1";
  try {
    assert.equal(ipFrom(spoofed), "1.1.1.1");
    assert.equal(ipFrom(new Headers({ "fly-client-ip": "2.2.2.2" })), "local");
  } finally {
    delete process.env.VERCEL;
  }
});

test("los recordatorios salen a las horas programadas en vercel.json", () => {
  const { crons } = JSON.parse(readFileSync("vercel.json", "utf8")) as { crons: Array<{ schedule: string }> };
  const at = (hour: number, minute: number) => momentAt(new Date(Date.UTC(2026, 11, 25, hour, minute)));
  const moments = crons.map(({ schedule }) => {
    const hour = Number(schedule.split(" ")[1]);
    assert.equal(at(hour, 0), at(hour, 59));
    return at(hour, 0);
  });
  assert.deepEqual(moments, ["morning", "afternoon", "night"]);
  assert.equal(at(8, 0), null);
  assert.equal(buildReminder("night", "2026-12-25").key, "reminder:2026-12-25:night");
});

test("el asistente inicial pide al menos 3 categorías distintas", () => {
  assert.deepEqual(chosenCategories(["Hogar", "hogar ", "A", "", "Salud"]), ["Hogar", "Salud"]);
  assert.match(missingCategories([]) ?? "", /te faltan 3/);
  assert.match(missingCategories(["Hogar", "Salud"]) ?? "", /te falta 1/);
  assert.equal(missingCategories(["Hogar", "Salud", "Ropa"]), null);
});

test("el asistente valida la tarjeta y calcula el saldo de arranque", () => {
  assert.match(cardProblem("", "25", "10") ?? "", /cupo/);
  for (const [closing, due] of [["", "10"], ["25", "32"], ["0", "10"], ["1.", "10"]]) {
    assert.match(cardProblem("1.000.000", closing, due) ?? "", /del 1 al 31/);
  }
  assert.equal(cardProblem("1.000.000", "31", "1"), null);
  assert.equal(startingBalance("", 2_000_000), 0);
  assert.equal(startingBalance("0", 2_000_000), -2_000_000);
  assert.equal(startingBalance("2.500.000", 2_000_000), 500_000);
  assert.equal(startingBalance("abc", 0), null);
});

test("avisa cuando un gasto es en realidad un pago de tarjeta o un retiro", () => {
  const cards = [{ id: "v", name: "Visa" }];
  const kind = (text: string, own = cards, accounts = 1) => detectMoneyMove(text, own, accounts)?.kind ?? null;
  for (const text of ["Pago tarjeta", "pagué la Visa", "abono visa", "Pago TC", "Pago tarjeta con Nequi"]) {
    assert.equal(kind(text), "card", text);
  }
  for (const text of ["Retiro", "Retiré plata", "saqué del cajero", "retiro cajero"]) {
    assert.equal(kind(text), "cash", text);
  }
  for (const text of ["Almuerzo pago con tarjeta", "pago con Visa", "Pago arriendo", "Comisión cajero", "Retiro espiritual", "Mercado", ""]) {
    assert.equal(kind(text), null, text);
  }
  assert.equal(kind("Pago tarjeta", []), null);
  assert.equal(kind("Retiro cajero", cards, 0), null);
});

test("retirar efectivo no cambia el total", () => {
  const active = { archived: false };
  const tx = { date: new Date(), type: "TRANSFER" as const, amountMinor: 50, transferAccount: null, creditCard: null, category: null };
  assert.equal(netWorthEffect({ ...tx, account: active }), 0);
});
