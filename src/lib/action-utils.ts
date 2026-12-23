import { revalidatePath } from "next/cache";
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

