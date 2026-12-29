import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { applyRecurring } from "@/lib/apply-recurring";
import { parseInputDate, todayKey } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { MAX_PASSWORD_LENGTH } from "@/lib/password";
import {
  SESSION_COOKIE,
  createSessionToken,
  SESSION_TTL_SECONDS,
  sessionCookieOptions,
  verifySessionToken,
} from "@/lib/session-token";

export { SESSION_COOKIE };

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  onboardingCompleted: boolean;
};

// Asíncrono: calcularlo tarda, y así no frena las demás peticiones.
const derive = promisify<string, string, number, Buffer>(scrypt);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(password, salt, 64)).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

// De nadie. Con un correo sin cuenta se compara igual contra esta: si se
// respondiera antes, el tiempo delataría qué correos están registrados.
const NOBODY = `scrypt:${"0".repeat(32)}:${"0".repeat(128)}`;

export async function verifyPassword(password: string, stored = NOBODY): Promise<boolean> {
  const [algo, salt, hash] = stored.split(":");
  if (algo !== "scrypt" || !salt || !hash || password.length > MAX_PASSWORD_LENGTH) return false;
  const candidate = await derive(password, salt, 64);
  const target = Buffer.from(hash, "hex");
  return candidate.length === target.length && timingSafeEqual(candidate, target);
}

export async function createSession(userId: string, sid: string): Promise<void> {
  const token = await createSessionToken(userId, sid);
  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await prisma.session.create({
    data: { sid, userId, expiresAt: new Date(Date.now() + SESSION_TTL_SECONDS * 1000) },
  });
  // Setea la cookie de sesión (httpOnly) para que la request actual quede autenticada.
  const cookieStore = await cookies();
  cookieStore.set(
    SESSION_COOKIE,
    token,
    sessionCookieOptions(process.env.NODE_ENV === "production"),
  );
}

/** `cache`: todas las consultas de una misma pantalla comparten esta lectura. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Se lee el token firmado de las cookies de la request actual.
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await verifySessionToken(token);
  if (!session) return null;

  // La sesión tiene que existir en BD: así el logout revoca de verdad y un
  // token robado deja de servir en cuanto se cierra sesión.
  const row = await prisma.session.findUnique({
    where: { sid: session.sid },
    select: {
      expiresAt: true,
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          onboardingCompleted: true,
          recurring: {
            where: { nextDate: { lte: parseInputDate(todayKey()) } },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
  });
  if (!row || row.user.id !== session.userId) return null;
  const remainingMs = row.expiresAt.getTime() - Date.now();
  if (remainingMs < 0) return null;

  // Sesión deslizante. Se mira la fila y no el token: el token se renueva mucho
  // después, y mirarlo a él escribía en la base en cada visita.
  if (remainingMs < 25 * 24 * 60 * 60 * 1000) {
    await prisma.session.update({
      where: { sid: session.sid },
      data: { expiresAt: new Date(Date.now() + SESSION_TTL_SECONDS * 1000) },
    });
  }

  const { recurring, ...user } = row.user;
  // Toda pantalla pasa por acá antes de leer datos: ya los ve registrados.
  if (recurring.length > 0) {
    await applyRecurring(user.id).catch((error) => {
      console.error("[plata] no se pudieron registrar los movimientos fijos:", error);
    });
  }
  return user;
});

/** Sesión de la cookie. Usar después de `requireUserId`, que la valida contra la base. */
export async function currentSid(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? ((await verifySessionToken(token))?.sid ?? null) : null;
}

/** Sin terminar el asistente inicial solo se puede usar el asistente (`onboarding`). */
export async function requireUserId({ onboarding = false } = {}): Promise<string> {
  const user = await getSessionUser();
  // `redirect` lanza una excepción que Next convierte en 307 hacia /login,
  // tanto en server components como en server actions.
  if (!user) redirect("/login");
  if (!user.onboardingCompleted && !onboarding) redirect("/onboarding");
  return user.id;
}

export async function clearSession(): Promise<void> {
  // 1. Borrar la fila de Session en BD (revocar sesión permanente).
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    const session = await verifySessionToken(token);
    if (session?.sid) {
      await prisma.session.delete({ where: { sid: session.sid } }).catch(() => {
        // Ignorar si ya fue borrado.
      });
    }
  }
  // 2. Borrar la cookie.
  cookieStore.delete(SESSION_COOKIE);
}