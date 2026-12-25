"use server";

import type { ActionState } from "@/lib/action-utils";
import { currentSid, requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sendPush, subscriptionSchema, vapidKeys } from "@/lib/push";

const MAX_DEVICES = 10;

export async function getPushKey(): Promise<string> {
  await requireUserId();
  return vapidKeys().publicKey;
}

/** Asocia este dispositivo a la sesión abierta. `welcome` manda un aviso de prueba. */
export async function savePushSubscription(input: unknown, welcome: boolean): Promise<ActionState> {
  const userId = await requireUserId();
  const sid = await currentSid();
  const parsed = subscriptionSchema.safeParse(input);
  if (!sid || !parsed.success) {
    return { ok: false, message: "Este navegador no permite recibir avisos." };
  }

  const { endpoint, keys } = parsed.data;
  const data = { userId, sid, p256dh: keys.p256dh, auth: keys.auth };
  const row = await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { endpoint, ...data },
    update: data,
  });

  const extra = await prisma.pushSubscription.findMany({
    where: { userId, id: { not: row.id } },
    orderBy: { createdAt: "desc" },
    skip: MAX_DEVICES - 1,
    select: { id: true },
  });
  if (extra.length > 0) {
    await prisma.pushSubscription.deleteMany({ where: { id: { in: extra.map(({ id }) => id) } } });
  }

  if (welcome) {
    const delivered = await sendPush([row], {
      title: "Avisos activados",
      body: "Te recordaremos anotar tus gastos, pagar tus tarjetas y cuidar tus presupuestos.",
      url: "/",
      tag: "bienvenida",
    });
    if (delivered === 0) {
      await prisma.pushSubscription.deleteMany({ where: { id: row.id } });
      return { ok: false, message: "No se pudieron activar los avisos. Inténtalo de nuevo." };
    }
  }
  return { ok: true, message: "Avisos activados en este dispositivo." };
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const userId = await requireUserId();
  await prisma.pushSubscription.deleteMany({ where: { endpoint: String(endpoint), userId } });
}
