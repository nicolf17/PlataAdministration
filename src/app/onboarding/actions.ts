"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionState } from "@/lib/action-utils";
import { requireUserId } from "@/lib/auth";
import { currentMonthKey, parseInputDate, todayKey } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { parseAmountToMinor } from "@/lib/money";
import { cardProblem, chosenCategories, missingCategories, startingBalance } from "@/lib/onboarding";

/** Guarda el asistente inicial. Todo va en una transacción: o queda completo o no queda nada. */
export async function completarOnboarding(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId({ onboarding: true });
  const text = (key: string) => String(formData.get(key) ?? "").trim();

  const names = chosenCategories([
    ...formData.getAll("categoria").slice(0, 40).map(String),
    text("categoriaPersonalizada"),
  ]);
  const missing = missingCategories(names);
  if (missing) return { ok: false, message: missing };
  const income = parseAmountToMinor(text("ingreso"));
  const method = text("metodoPago");
  const methodName = text("nombreMetodo").slice(0, 30);
  const cardLimit = parseAmountToMinor(text("cupo"));
  const [closingDay, dueDay] = [text("diaCorte"), text("diaPago")];
  const month = currentMonthKey();

  const problem = method === "tarjeta" ? cardProblem(text("cupo"), closingDay, dueDay) : null;
  if (problem) return { ok: false, message: problem };
  const initialBalanceMinor = startingBalance(text("saldo"), income ?? 0);
  if (initialBalanceMinor === null) return { ok: false, message: "El saldo de la cuenta no es válido." };

  await prisma.$transaction(async (db) => {
    const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.onboardingCompleted) return; // Un doble envío no duplica datos.

    for (const name of names) {
      const category =
        (await db.category.findFirst({ where: { userId, name, type: "EXPENSE" } })) ??
        (await db.category.create({ data: { userId, name, type: "EXPENSE" } }));
      const limitMinor = parseAmountToMinor(text(`limite:${name}`));
      if (limitMinor) {
        await db.budget.create({ data: { userId, categoryId: category.id, month, limitMinor } });
      }
    }

    let accountId: string | null = null;
    if (method === "ahorro") {
      const account = await db.account.create({
        data: { userId, name: methodName || "Cuenta de ahorros", type: "SAVINGS", initialBalanceMinor },
      });
      accountId = account.id;
    } else if (method === "tarjeta" && cardLimit) {
      await db.creditCard.create({
        data: {
          userId,
          name: methodName || "Tarjeta de crédito",
          limitMinor: cardLimit,
          closingDay: Number(closingDay),
          dueDay: Number(dueDay),
        },
      });
    }

    // Todo movimiento lleva categoría: sin una de ingreso no se podría registrar ninguno.
    const salary =
      (await db.category.findFirst({ where: { userId, type: "INCOME" } })) ??
      (await db.category.create({
        data: { userId, name: "Salario", type: "INCOME", color: "#34d399" },
      }));

    if (income) {
      await db.transaction.create({
        data: {
          userId,
          accountId,
          categoryId: salary.id,
          type: "INCOME",
          amountMinor: income,
          description: "Ingreso inicial",
          date: parseInputDate(todayKey()),
        },
      });
    }

    await db.user.update({ where: { id: userId }, data: { onboardingCompleted: true } });
  });

  revalidatePath("/", "layout");
  redirect("/");
}
