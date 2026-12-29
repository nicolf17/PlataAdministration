"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { generateVerificationCode, hashVerificationCode, verificationCodeMatches, CODE_TTL_MINUTES, MAX_CODE_ATTEMPTS, RESEND_COOLDOWN_SECONDS, codeExpiresAt } from "@/lib/verification";
import { prisma } from "@/lib/db";
import { sendCodeEmail } from "@/lib/email";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password";
import { clearSession, createSession, currentSid, hashPassword, requireUserId, verifyPassword } from "@/lib/auth";
import { clientIp } from "@/lib/request-ip";
import { waitMessage } from "@/lib/rate-limit";
import { consumeShared, resetShared } from "@/lib/shared-limit";
import { isEmail, str, type ActionState } from "@/lib/action-utils";

const HOUR = 60 * 60 * 1000;

/** Correos de registro: por destinatario, para no llenarle el buzón a nadie, y en total, para no agotar el envío del día. */
async function canSendSignupCode(email: string): Promise<boolean> {
  return (
    (await consumeShared(`signup-mail:${email}`, 5, HOUR)).ok &&
    (await consumeShared("signup-mail", 150, 24 * HOUR)).ok
  );
}

const NO_MORE_CODES = "Se enviaron demasiados códigos. Prueba de nuevo más tarde.";

export async function logout(): Promise<ActionState> {
  await clearSession();
  return redirect("/login?salida=1");
}

export async function signup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = str(formData, "name");
  const email = str(formData, "email").trim().toLowerCase();
  const password = str(formData, "password");
  if (name.length < 2 || name.length > 40) return { ok: false, message: "Pon tu nombre (hasta 40 letras)." };
  // El nombre va en el correo: que no sirva para mandarle enlaces a otra persona.
  if (/[/:@<>]|www\./i.test(name)) return { ok: false, message: "Pon solo tu nombre, sin símbolos ni enlaces." };
  if (!isEmail(email)) return { ok: false, message: "Pon un email válido." };
  if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, message: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` };
  if (password.length > MAX_PASSWORD_LENGTH) return { ok: false, message: "Esa contraseña es demasiado larga." };
  // Sin esto no se crea ninguna cuenta: la fecha de registro prueba la autorización.
  if (!str(formData, "privacy")) {
    return { ok: false, message: "Para crear la cuenta, acepta la política de privacidad." };
  }

  // Antes de mirar si el correo existe: así no se pueden probar correos sin fin.
  const limit = await consumeShared(`signup:${await clientIp()}`, 10, HOUR);
  if (!limit.ok) return { ok: false, message: waitMessage(limit.retryAfterMs) };

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return { ok: false, message: "Este email ya está registrado. ¿Ya tienes una cuenta? Ingresa con tus datos." };
  }

  if (!(await canSendSignupCode(email))) return { ok: false, message: NO_MORE_CODES };

  const code = generateVerificationCode();
  const passwordHash = await hashPassword(password);
  const codeHash = hashVerificationCode(email, code);
  const expiresAt = codeExpiresAt();
  const lastSentAt = new Date();

  // Limpieza oportunista: registros pendientes que ya vencieron no sirven.
  await prisma.pendingSignup.deleteMany({ where: { expiresAt: { lt: new Date() } } });

  await prisma.pendingSignup.upsert({
    where: { email },
    create: { email, name: name.trim(), passwordHash, codeHash, expiresAt, lastSentAt },
    update: { name: name.trim(), passwordHash, codeHash, attempts: 0, expiresAt, lastSentAt },
  });

  const sent = await sendCodeEmail("signup", email, name.trim(), code, CODE_TTL_MINUTES);
  if (!sent.ok) {
    await prisma.pendingSignup.deleteMany({ where: { email } });
    return { ok: false, message: sent.message };
  }

  return {
    ok: true,
    step: "verify",
    email,
    message: `Te enviamos un código a ${email}.`,
    ...(process.env.NODE_ENV === "production" ? {} : { devCode: code }),
  };
}

export async function verifySignup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = str(formData, "email").trim().toLowerCase();
  const code = str(formData, "code").replace(/\D/g, "");
  if (code.length !== 6) {
    return { ok: false, step: "verify", email, message: "El código son 6 dígitos." };
  }

  // El contador de intentos por registro ya existe en la DB; esto además evita
  // que alguien pruebe códigos salteando el registro.
  const ip = await clientIp();
  const limit = await consumeShared(`verify:${ip}`, 20, 15 * 60 * 1000);
  if (!limit.ok) return { ok: false, step: "verify", email, message: waitMessage(limit.retryAfterMs) };

  const pending = await prisma.pendingSignup.findUnique({ where: { email } });
  if (!pending) {
    return { ok: false, step: "verify", email, message: "Pide un código nuevo para continuar." };
  }

  if (pending.expiresAt.getTime() < Date.now()) {
    await prisma.pendingSignup.deleteMany({ where: { email } });
    return { ok: false, step: "verify", email, message: "El código venció. Pide uno nuevo." };
  }

  // Se cuenta el intento antes de comparar: varios a la vez no se saltan el tope.
  const counted = await prisma.pendingSignup.updateMany({
    where: { email, attempts: { lt: MAX_CODE_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) {
    await prisma.pendingSignup.deleteMany({ where: { email } });
    return {
      ok: false,
      step: "verify",
      email,
      message: "Demasiados intentos con ese código. Empieza el registro de nuevo.",
    };
  }

  if (!verificationCodeMatches(email, code, pending.codeHash)) {
    const attempts = pending.attempts + 1;
    const left = MAX_CODE_ATTEMPTS - attempts;
    return {
      ok: false,
      step: "verify",
      email,
      message:
        left > 0
          ? `Código incorrecto. Te quedan ${left} ${left === 1 ? "intento" : "intentos"}.`
          : "Código incorrecto. Pide uno nuevo.",
    };
  }

  const alreadyExists = await prisma.user.findUnique({ where: { email } });
  if (alreadyExists) {
    await prisma.pendingSignup.deleteMany({ where: { email } });
    return { ok: false, message: "Ya existe una cuenta con ese email." };
  }

  const user = await prisma.user.create({
    data: {
      name: pending.name,
      email,
      passwordHash: pending.passwordHash,
      emailVerifiedAt: new Date(),
    },
  });
  await prisma.pendingSignup.deleteMany({ where: { email } });

  await createSession(user.id, randomUUID());
  redirect("/onboarding");
}

export async function resendSignupCode(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = str(formData, "email").trim().toLowerCase();
  const limit = await consumeShared(`resend:${await clientIp()}`, 20, HOUR);
  if (!limit.ok) return { ok: false, step: "verify", email, message: waitMessage(limit.retryAfterMs) };

  const pending = await prisma.pendingSignup.findUnique({ where: { email } });
  if (!pending) {
    return { ok: false, step: "verify", email, message: "Empieza el registro de nuevo." };
  }

  const elapsed = (Date.now() - pending.lastSentAt.getTime()) / 1000;
  if (elapsed < RESEND_COOLDOWN_SECONDS) {
    const wait = Math.ceil(RESEND_COOLDOWN_SECONDS - elapsed);
    return {
      ok: false,
      step: "verify",
      email,
      message: `Espera ${wait} s antes de pedir otro código.`,
    };
  }

  if (!(await canSendSignupCode(email))) {
    return { ok: false, step: "verify", email, message: NO_MORE_CODES };
  }

  const code = generateVerificationCode();
  await prisma.pendingSignup.update({
    where: { email },
    data: {
      codeHash: hashVerificationCode(email, code),
      attempts: 0,
      expiresAt: codeExpiresAt(),
      lastSentAt: new Date(),
    },
  });

  const sent = await sendCodeEmail("signup", email, pending.name, code, CODE_TTL_MINUTES);
  if (!sent.ok) return { ok: false, step: "verify", email, message: sent.message };

  return {
    ok: true,
    step: "verify",
    email,
    message: "Te enviamos un código nuevo.",
    ...(process.env.NODE_ENV === "production" ? {} : { devCode: code }),
  };
}

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = str(formData, "email").trim().toLowerCase();
  const password = str(formData, "password");

  // Por origen (rociar muchas cuentas), por origen y cuenta, y por cuenta desde
  // cualquier lado: cambiar de IP no da más intentos.
  const ip = await clientIp();
  const byIp = await consumeShared(`login:${ip}`, 30, 15 * 60 * 1000);
  if (!byIp.ok) return { ok: false, message: waitMessage(byIp.retryAfterMs) };

  const byAccount = await consumeShared(`login:${ip}:${email}`, 5, 15 * 60 * 1000);
  if (!byAccount.ok) return { ok: false, message: waitMessage(byAccount.retryAfterMs) };

  const everywhere = await consumeShared(`login-account:${email}`, 30, HOUR);
  if (!everywhere.ok) return { ok: false, message: waitMessage(everywhere.retryAfterMs) };

  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await verifyPassword(password, user?.passwordHash);
  if (!user || !ok) return { ok: false, message: "Correo o contraseña incorrectos." };
  if (!user.emailVerifiedAt) {
    return { ok: false, message: "Confirma tu cuenta con el código que te enviamos por correo." };
  }

  // Login correcto: se libera el cubo para no arrastrar intentos viejos.
  await Promise.all([
    resetShared(`login:${ip}:${email}`),
    resetShared(`login-account:${email}`),
  ]);

  // Crea la fila de Session y setea la cookie httpOnly en esta misma request.
  await createSession(user.id, randomUUID());
  return redirect(user.onboardingCompleted ? "/?ingreso=1" : "/onboarding");
}


export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const current = str(formData, "current");
  const next = str(formData, "next");

  const limit = await consumeShared(`password:${userId}`, 5, 15 * 60 * 1000);
  if (!limit.ok) return { ok: false, message: waitMessage(limit.retryAfterMs) };
  if (next.length < MIN_PASSWORD_LENGTH) return { ok: false, message: `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` };
  if (next.length > MAX_PASSWORD_LENGTH) return { ok: false, message: "Esa contraseña es demasiado larga." };
  if (next !== str(formData, "confirm")) return { ok: false, message: "Las contraseñas no coinciden." };

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !(await verifyPassword(current, user.passwordHash))) {
    return { ok: false, message: "La contraseña actual no es correcta." };
  }

  // Cambiar la clave cierra todas las sesiones y abre una nueva en este equipo.
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } }),
    prisma.session.deleteMany({ where: { userId } }),
  ]);
  await createSession(userId, randomUUID());
  return { ok: true, message: "Contraseña actualizada." };
}

export async function closeOtherSessions(): Promise<ActionState> {
  const userId = await requireUserId();
  const sid = await currentSid();
  if (!sid) return { ok: false, message: "No se pudo. Vuelve a iniciar sesión." };
  const { count } = await prisma.session.deleteMany({ where: { userId, sid: { not: sid } } });
  revalidatePath("/seguridad");
  return {
    ok: true,
    message: count === 0 ? "No había otras sesiones abiertas." : "Listo: solo queda abierta esta sesión.",
  };
}

/** Borra a la persona y todo lo suyo. Pide la contraseña: una sesión olvidada no alcanza. */
export async function deleteOwnAccount(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const limit = await consumeShared(`password:${userId}`, 5, 15 * 60 * 1000);
  if (!limit.ok) return { ok: false, message: waitMessage(limit.retryAfterMs) };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, passwordHash: true },
  });
  if (!user || !(await verifyPassword(str(formData, "password"), user.passwordHash))) {
    return { ok: false, message: "La contraseña no es correcta." };
  }

  // Los movimientos van primero: la base no deja borrar cuentas ni tarjetas que
  // los tengan. Lo demás se borra en cascada con la persona.
  await prisma.$transaction([
    prisma.transaction.deleteMany({ where: { userId } }),
    prisma.user.delete({ where: { id: userId } }),
    prisma.pendingSignup.deleteMany({ where: { email: user.email } }),
  ]);
  await clearSession();
  redirect("/login?salida=cuenta");
}
