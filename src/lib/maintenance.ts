import { prisma } from "@/lib/db";

const ID = "on";
const TTL_MS = 10_000;

let cached: { on: boolean; until: number } | null = null;

/** Se recuerda unos segundos: todas las peticiones preguntan por esto. */
export async function inMaintenance(): Promise<boolean> {
  if (cached && cached.until > Date.now()) return cached.on;
  const on = (await prisma.maintenance.count({ where: { id: ID } })) > 0;
  cached = { on, until: Date.now() + TTL_MS };
  return on;
}

export async function saveMaintenance(on: boolean): Promise<void> {
  if (on) await prisma.maintenance.upsert({ where: { id: ID }, create: { id: ID }, update: {} });
  else await prisma.maintenance.deleteMany({ where: { id: ID } });
  cached = null;
}

/**
 * Quien administra la app: OWNER_EMAIL o, si no está, el correo con el que se
 * envían los códigos. Para entrar con ese correo hay que haberlo confirmado.
 */
export function isOwner(email: string): boolean {
  const from = process.env.EMAIL_FROM ?? "";
  const owner = process.env.OWNER_EMAIL || (/<([^>]+)>/.exec(from)?.[1] ?? from);
  return owner !== "" && owner.trim().toLowerCase() === email.trim().toLowerCase();
}

export async function isOwnerSession(sid: string): Promise<boolean> {
  const row = await prisma.session.findUnique({
    where: { sid },
    select: { expiresAt: true, user: { select: { email: true } } },
  });
  return row !== null && row.expiresAt > new Date() && isOwner(row.user.email);
}
