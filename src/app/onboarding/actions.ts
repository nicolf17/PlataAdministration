"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUserId } from "@/lib/auth";
import { monthKey, parseInputDate, toInputDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { parseAmountToMinor } from "@/lib/money";

/** Guarda el asistente inicial. Todo va en una transacción: o queda completo o no queda nada. */
export async function completarOnboarding(formData: FormData): Promise<void> {
  const userId = await requireUserId();
  const text = (key: string) => String(formData.get(key) ?? "").trim();

  const names = [
    ...new Set(
      [...formData.getAll("categoria").map(String), text("categoriaPersonalizada")]
        .map((name) => name.trim().slice(0, 30))
        .filter((name) => name.length >= 2),
    ),
  ];
  const income = parseAmountToMinor(text("ingreso"));
  const method = text("metodoPago");
  const methodName = text("nombreMetodo").slice(0, 30);
  const cardLimit = parseAmountToMinor(text("cupo"));
  const month = monthKey(new Date());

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
        data: { userId, name: methodName || "Cuenta de ahorros", type: "SAVINGS" },
      });
      accountId = account.id;
    } else if (method === "tarjeta" && cardLimit) {
      await db.creditCard.create({
        data: {
          userId,
          name: methodName || "Tarjeta de crédito",
          limitMinor: cardLimit,
          closingDay: 25,
          dueDay: 10,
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
          date: parseInputDate(toInputDate(new Date())),
        },
      });
    }

    await db.user.update({ where: { id: userId }, data: { onboardingCompleted: true } });
  });

  revalidatePath("/", "layout");
  redirect("/");
}
