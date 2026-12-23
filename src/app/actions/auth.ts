"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { generateVerificationCode, hashVerificationCode, verificationCodeMatches, CODE_TTL_MINUTES, MAX_CODE_ATTEMPTS, RESEND_COOLDOWN_SECONDS, codeExpiresAt } from "@/lib/verification";
import { prisma } from "@/lib/db";
import { sendCodeEmail } from "@/lib/email";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { clearSession, createSession, hashPassword, requireUserId, verifyPassword } from "@/lib/auth";
import { clientIp } from "@/lib/request-ip";
import { consume, reset, waitMessage } from "@/lib/rate-limit";
import { str, type ActionState } from "@/lib/action-utils";

export async function logout(): Promise<ActionState> {
  await clearSession();
  return redirect("/login?salida=1");
}

export async function signup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = str(formData, "name");
  const email = str(formData, "email").trim().toLowerCase();
  const password = str(formData, "password");
  if (name.trim().length < 2) return { ok: false, message: "Pon tu nombre." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Pon un email válido." };
  if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, message: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` };

  // Validación temprana: verificar si el correo ya está registrado
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return { ok: false, message: "Este email ya está registrado. ¿Ya tienes una cuenta? Ingresa con tus datos." };
  }

  // 5 registros por hora por IP: frena el spam de códigos y el abuso de Brevo.
  const ip = await clientIp();
  const limit = consume(`signup:${ip}`, 5, 60 * 60 * 1000);
  if (!limit.ok) return { ok: false, message: waitMessage(limit.retryAfterMs) };

  // Evitar enumeración por timing: responder siempre igual.
  const code = generateVerificationCode();
  const passwordHash = hashPassword(password);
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
  const limit = consume(`verify:${ip}:${email}`, 10, 15 * 60 * 1000);
  if (!limit.ok) return { ok: false, step: "verify", email, message: waitMessage(limit.retryAfterMs) };

  const pending = await prisma.pendingSignup.findUnique({ where: { email } });
  if (!pending) {
    return { ok: false, step: "verify", email, message: "Pide un código nuevo para continuar." };
  }

  if (pending.expiresAt.getTime() < Date.now()) {
    await prisma.pendingSignup.deleteMany({ where: { email } });
    return { ok: false, step: "verify", email, message: "El código venció. Pide uno nuevo." };
  }

  if (pending.attempts >= MAX_CODE_ATTEMPTS) {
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
    await prisma.pendingSignup.update({ where: { email }, data: { attempts } });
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

  // Dos cubos: por IP (evita rociar muchas cuentas) y por IP+email (evita
  // martillar una sola cuenta desde el mismo origen).
  const ip = await clientIp();
  const byIp = consume(`login:${ip}`, 10, 15 * 60 * 1000);
  if (!byIp.ok) return { ok: false, message: waitMessage(byIp.retryAfterMs) };

  const byAccount = consume(`login:${ip}:${email}`, 5, 15 * 60 * 1000);
  if (!byAccount.ok) return { ok: false, message: waitMessage(byAccount.retryAfterMs) };

  const user = await prisma.user.findUnique({ where: { email } });
  // Responder siempre igual para evitar enumeración por timing (email existe o no).
  if (!user) return { ok: false, message: "Correo o contraseña incorrectos." };
  const ok = verifyPassword(password, user.passwordHash);
  if (!ok) return { ok: false, message: "Correo o contraseña incorrectos." };
  if (!user.emailVerifiedAt) {
    return { ok: false, message: "Confirma tu cuenta con el código que te enviamos por correo." };
  }

  // Login correcto: se libera el cubo para no arrastrar intentos viejos.
  reset(`login:${ip}:${email}`);

  // Crea la fila de Session y setea la cookie httpOnly en esta misma request.
  await createSession(user.id, randomUUID());
  return redirect(user.onboardingCompleted ? "/?ingreso=1" : "/onboarding");
}


export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const current = str(formData, "current");
  const next = str(formData, "next");

  const limit = consume(`password:${userId}`, 5, 15 * 60 * 1000);
  if (!limit.ok) return { ok: false, message: waitMessage(limit.retryAfterMs) };
  if (next.length < MIN_PASSWORD_LENGTH) return { ok: false, message: `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` };
  if (next !== str(formData, "confirm")) return { ok: false, message: "Las contraseñas no coinciden." };

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !verifyPassword(current, user.passwordHash)) {
    return { ok: false, message: "La contraseña actual no es correcta." };
  }

  // Cambiar la clave cierra todas las sesiones y abre una nueva en este equipo.
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash: hashPassword(next) } }),
    prisma.session.deleteMany({ where: { userId } }),
  ]);
  await createSession(userId, randomUUID());
  return { ok: true, message: "Contraseña actualizada." };
}
