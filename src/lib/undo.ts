import { z } from "zod";

/** Movimiento tal como estaba, para poder devolverlo con «Deshacer». */
const snapshotSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
  amountMinor: z.number().int().positive().max(2_000_000_000),
  description: z.string().min(1).max(200),
  date: z.coerce.date(),
  notes: z.string().max(2000).nullable(),
  categoryId: z.string().nullable(),
  accountId: z.string().nullable(),
  creditCardId: z.string().nullable(),
  transferAccountId: z.string().nullable(),
  createdAt: z.coerce.date(),
});

/** `remove`: borrar lo que se acaba de crear. `restore`: volver a como estaba. */
export const undoSchema = z.union([
  z.object({ remove: z.string().min(1).max(64) }),
  z.object({ restore: snapshotSchema }),
]);

export type Undo = z.infer<typeof undoSchema>;

/** Campos del movimiento que viajan en `restore`. */
export const SNAPSHOT_SELECT = {
  id: true,
  type: true,
  amountMinor: true,
  description: true,
  date: true,
  notes: true,
  categoryId: true,
  accountId: true,
  creditCardId: true,
  transferAccountId: true,
  createdAt: true,
} as const;
