import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import type { Undo } from "@/lib/undo";

export type ActionState = {
  ok: boolean;
  message: string;
  /** "verify": el registro quedó pendiente y hay que ingresar el código. */
  step?: "verify";
  email?: string;
  /** Solo en desarrollo, para poder probar sin servidor de correo configurado. */
  devCode?: string;
  /** Con qué se revierte lo que se acaba de hacer: habilita «Deshacer». */
  undo?: Undo;
} | null;

export function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

export const isEmail = (value: string) => z.email().max(254).safeParse(value).success;

/** Tope de cuentas, tarjetas, categorías, reglas, metas y movimientos fijos por persona. */
const MAX_ITEMS = 100;

export function limitReached(count: number): ActionState {
  return count < MAX_ITEMS
    ? null
    : { ok: false, message: `Llegaste al máximo de ${MAX_ITEMS}. Borra alguno que ya no uses.` };
}

export async function refreshAll() {
  // SQLite trabaja en modo WAL: el commit queda en el archivo `-wal` hasta que
  // alguien hace checkpoint. Si el proceso muere de golpe (reinicio de la
  // máquina), ese `-wal` puede quedar huérfano y el último movimiento "se
  // pierde" aunque la transacción haya respondido OK. Forzamos el checkpoint
  // en cada escritura para que el dato quede en el archivo principal.
  // Turso no usa ese archivo: el commit ya es durable.
  try {
    if (!process.env.TURSO_DATABASE_URL) await prisma.$queryRawUnsafe("PRAGMA wal_checkpoint(TRUNCATE)");
  } catch (error) {
    // Si falla (por ejemplo, un lector activo), no rompemos la action:
    // el dato ya está commiteado y el próximo request reintenta.
    console.error("[plata] wal_checkpoint falló:", error);
  }
  revalidatePath("/", "layout");
}

