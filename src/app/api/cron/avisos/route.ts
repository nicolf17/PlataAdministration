import { consume } from "@/lib/rate-limit";
import { sendDailyNotices } from "@/lib/send-notices";

/**
 * Lo llama Vercel una vez al día (ver vercel.json). Cada aviso se manda una
 * sola vez, así que llamarlo de más no molesta a nadie; con CRON_SECRET
 * definido, además, solo puede llamarlo Vercel.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response(null, { status: 401 });
  }
  if (!consume("cron:avisos", 5, 60 * 60 * 1000).ok) return new Response(null, { status: 429 });
  await sendDailyNotices();
  return Response.json({ ok: true });
}
