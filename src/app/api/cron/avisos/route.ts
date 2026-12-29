import { inMaintenance } from "@/lib/maintenance";
import { momentAt } from "@/lib/reminders";
import { sendNotices } from "@/lib/send-notices";
import { consumeShared } from "@/lib/shared-limit";

/**
 * Lo llama Vercel tres veces al día (ver vercel.json). Cada aviso se manda una
 * sola vez. Con CRON_SECRET definido solo puede llamarlo Vercel. Fuera de las
 * horas programadas no hace nada: nadie puede adelantar los avisos a la
 * madrugada ni poner a trabajar la base.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const moment = momentAt(new Date());
  if (!moment || (secret && request.headers.get("authorization") !== `Bearer ${secret}`)) {
    return new Response(null, { status: 401 });
  }
  if (!(await consumeShared("cron:avisos", 5, 60 * 60 * 1000)).ok) return new Response(null, { status: 429 });
  if (await inMaintenance()) return Response.json({ ok: true, maintenance: true });
  await sendNotices(moment);
  return Response.json({ ok: true });
}
