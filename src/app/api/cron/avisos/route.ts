import { sendDailyNotices } from "@/lib/send-notices";
import { consumeShared } from "@/lib/shared-limit";

/**
 * Lo llama Vercel una vez al día (ver vercel.json). Cada aviso se manda una
 * sola vez. Con CRON_SECRET definido solo puede llamarlo Vercel; sin él, afuera
 * de la hora programada no hace nada: nadie puede adelantar los avisos a la
 * madrugada ni poner a trabajar la base.
 */
function inSchedule(now: Date): boolean {
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  return minutes >= 13 * 60 + 55 && minutes < 15 * 60 + 30;
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret ? request.headers.get("authorization") !== `Bearer ${secret}` : !inSchedule(new Date())) {
    return new Response(null, { status: 401 });
  }
  if (!(await consumeShared("cron:avisos", 5, 60 * 60 * 1000)).ok) return new Response(null, { status: 429 });
  await sendDailyNotices();
  return Response.json({ ok: true });
}
