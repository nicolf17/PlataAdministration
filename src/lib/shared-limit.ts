import { createHmac } from "node:crypto";

import { prisma } from "@/lib/db";
import { consume, reset, type LimitResult } from "@/lib/rate-limit";
import { sessionSecret } from "@/lib/session-token";

const hashKey = (key: string) => createHmac("sha256", sessionSecret()).update(key).digest("base64url");

/**
 * Límite que cuenta en la base. En Vercel hay varias instancias y cada una
 * arranca con la memoria vacía: lo que cuida contraseñas, códigos y correos no
 * puede depender de ella. La memoria va primero para que una ráfaga no llegue
 * a la base.
 */
export async function consumeShared(
  key: string,
  max: number,
  windowMs: number,
): Promise<LimitResult> {
  const local = consume(key, max, windowMs);
  if (!local.ok) return local;

  const now = Math.floor(Date.now() / 1000);
  const resetAt = now + Math.ceil(windowMs / 1000);
  if (Math.random() < 0.02) await prisma.rateLimit.deleteMany({ where: { resetAt: { lte: now } } });

  // En una sola sentencia: varios intentos a la vez no se saltan el tope.
  const [row] = await prisma.$queryRaw<{ count: number | bigint; resetAt: number | bigint }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${hashKey(key)}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "resetAt" <= ${now} THEN 1 ELSE "count" + 1 END,
      "resetAt" = CASE WHEN "resetAt" <= ${now} THEN ${resetAt} ELSE "resetAt" END
    RETURNING "count", "resetAt"`;
  const count = Number(row.count);
  return {
    ok: count <= max,
    remaining: Math.max(0, max - count),
    retryAfterMs: Math.max(0, Number(row.resetAt) - now) * 1000,
  };
}

export async function resetShared(key: string): Promise<void> {
  reset(key);
  await prisma.rateLimit.deleteMany({ where: { key: hashKey(key) } });
}
