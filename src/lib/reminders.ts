import type { Notice } from "@/lib/notices";

export type Moment = "morning" | "afternoon" | "night";

/** Hora UTC de cada llamada, igual que en vercel.json. En Colombia: 9 a. m., 3 p. m. y 8 p. m. */
const HOURS: Record<Moment, number> = { morning: 14, afternoon: 20, night: 1 };

/** Vercel llama en cualquier minuto de esa hora. Fuera de ahí no toca nada. */
export function momentAt(now: Date): Moment | null {
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const found = (Object.keys(HOURS) as Moment[]).find((moment) => {
    const start = HOURS[moment] * 60;
    return minutes >= start - 5 && minutes < start + 90;
  });
  return found ?? null;
}

const TEXT: Record<Moment, { title: string; body: string }> = {
  morning: {
    title: "¡Buenos días!",
    body: "Recuerda registrar tus gastos de hoy y llevar tus cuentas al día.",
  },
  afternoon: {
    title: "¿Cómo va tu día?",
    body: "Si has gastado o recibido algo, recuerda registrarlo.",
  },
  night: {
    title: "Hoy no has registrado nada",
    body: "Si gastaste o recibiste algo, anótalo antes de terminar el día.",
  },
};

/** Recordatorio de anotar los movimientos. Al tocarlo abre «Nuevo movimiento». */
export function buildReminder(moment: Moment, today: string): Notice {
  return { key: `reminder:${today}:${moment}`, ...TEXT[moment], url: "/movimientos#nuevo" };
}
