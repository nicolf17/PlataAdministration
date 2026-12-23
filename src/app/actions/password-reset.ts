"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";

import { isEmail, str, type ActionState } from "@/lib/action-utils";
import { createSession, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sendCodeEmail } from "@/lib/email";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password";
import { waitMessage } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request-ip";
import { consumeShared } from "@/lib/shared-limit";
import {
  CODE_TTL_MINUTES,
  MAX_CODE_ATTEMPTS,
  RESEND_COOLDOWN_SECONDS,
  codeExpiresAt,
  generateVerificationCode,
  hashVerificationCode,
  verificationCodeMatches,
} from "@/lib/verification";

const HOUR = 60 * 60 * 1000;
/** Tope por cuenta y por día: sin él se podría probar códigos sin fin pidiendo otros nuevos. */
const MAX_SENDS_PER_DAY = 5;

/** El código queda atado a esta función: uno de registro no sirve para esto. */
const scope = (userId: string) => `reset:${userId}`;

export async function requestPasswordReset(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = str(formData, "email").toLowerCase();
  if (!isEmail(email)) {
    return { ok: false, message: "Pon un email válido." };
  }
  const limit = await consumeShared(`reset:${await clientIp()}`, 10, HOUR);
  if (!limit.ok) return { ok: false, message: waitMessage(limit.retryAfterMs) };

  const sent: ActionState = {
    ok: true,
    step: "verify",
    email,
    message: `Si ${email} tiene una cuenta, te enviamos un código. Si no llega, espera un minuto y pide otro.`,
  };

  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true } });
  if (!user) return sent;

  const now = new Date();
  const previous = await prisma.passwordReset.findUnique({ where: { userId: user.id } });
  const sameDay = previous !== null && now.getTime() - previous.windowStart.getTime() < 24 * HOUR;
  // Misma respuesta que con un correo sin cuenta: así no se puede averiguar cuáles existen.
  const tooSoon =
    previous !== null &&
    now.getTime() - previous.lastSentAt.getTime() < RESEND_COOLDOWN_SECONDS * 1000;
  if (tooSoon || (sameDay && previous.sends >= MAX_SENDS_PER_DAY)) return sent;

  const code = generateVerificationCode();
  const data = {
    codeHash: hashVerificationCode(scope(user.id), code),
    attempts: 0,
    expiresAt: codeExpiresAt(),
    lastSentAt: now,
    sends: sameDay ? previous.sends + 1 : 1,
    windowStart: sameDay ? previous.windowStart : now,
  };
  await prisma.passwordReset.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data },
    update: data,
  });

  const mail = await sendCodeEmail("reset", email, user.name, code, CODE_TTL_MINUTES);
  if (!mail.ok) return { ok: false, message: mail.message };
  return { ...sent, ...(process.env.NODE_ENV === "production" ? {} : { devCode: code }) };
}

export async function resetPassword(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = str(formData, "email").toLowerCase();
  const code = str(formData, "code").replace(/\D/g, "");
  const password = str(formData, "password");
  if (code.length !== 6) return { ok: false, message: "El código son 6 dígitos." };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      message: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, message: "Esa contraseña es demasiado larga." };
  }
  const limit = await consumeShared(`reset-code:${await clientIp()}`, 20, 15 * 60 * 1000);
  if (!limit.ok) return { ok: false, message: waitMessage(limit.retryAfterMs) };

  const invalid: ActionState = { ok: false, message: "El código no es correcto o ya venció." };
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, emailVerifiedAt: true, onboardingCompleted: true },
  });
  if (!user) return invalid;

  // Se cuenta el intento antes de comparar: varios a la vez no se saltan el tope.
  const counted = await prisma.passwordReset.updateMany({
    where: { userId: user.id, expiresAt: { gt: new Date() }, attempts: { lt: MAX_CODE_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  const reset = counted.count
    ? await prisma.passwordReset.findUnique({ where: { userId: user.id } })
    : null;
  if (!reset || !verificationCodeMatches(scope(user.id), code, reset.codeHash)) return invalid;

  // Cierra todas las sesiones: si alguien más entró, queda afuera. El código se
  // vence y no se borra, para que siga contando el tope diario.
  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        // Recibir el código demuestra que el correo es suyo.
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
      },
    }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
    prisma.passwordReset.update({ where: { userId: user.id }, data: { expiresAt: new Date(0) } }),
  ]);
  await createSession(user.id, randomUUID());
  redirect(user.onboardingCompleted ? "/?ingreso=1" : "/onboarding");
}
