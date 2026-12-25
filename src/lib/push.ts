import { createECDH, hkdfSync } from "node:crypto";

import { WebPushError, sendNotification } from "web-push";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { sessionSecret } from "@/lib/session-token";

/**
 * Los servidores de avisos de cada navegador. El servidor le escribe a la
 * dirección que manda el celular: sin esta lista se lo podría usar para
 * alcanzar cualquier otra.
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^jmt17\.google\.com$/,
  /\.push\.services\.mozilla\.com$/,
  /\.push\.apple\.com$/,
  /\.notify\.windows\.com$/,
];

export const subscriptionSchema = z.object({
  endpoint: z
    .url()
    .max(1000)
    .refine((value) => {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        url.port === "" &&
        PUSH_HOSTS.some((host) => host.test(url.hostname))
      );
    }),
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{80,100}=*$/),
    auth: z.string().regex(/^[\w-]{20,30}=*$/),
  }),
});

let cachedKeys: { publicKey: string; privateKey: string } | null = null;

/** Las llaves salen de SESSION_SECRET: así no hay que configurar otras. */
export function vapidKeys() {
  if (cachedKeys) return cachedKeys;
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(Buffer.from(hkdfSync("sha256", sessionSecret(), "plata", "vapid", 32)));
  cachedKeys = {
    publicKey: ecdh.getPublicKey().toString("base64url"),
    privateKey: ecdh.getPrivateKey().toString("base64url").padStart(43, "A"),
  };
  return cachedKeys;
}

type Target = { id: string; endpoint: string; p256dh: string; auth: string };

/** Manda el aviso a esos dispositivos y dice a cuántos llegó. Olvida los que ya no existen. */
export async function sendPush(
  targets: Target[],
  payload: { title: string; body: string; url: string; tag: string },
  /** Segundos que se guarda si el celular está sin conexión. */
  ttl = 12 * 60 * 60,
): Promise<number> {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const results = await Promise.all(
    targets.map(async ({ id, endpoint, p256dh, auth }) => {
      try {
        await sendNotification(
          { endpoint, keys: { p256dh, auth } },
          JSON.stringify(payload),
          {
            vapidDetails: {
              subject: host ? `https://${host}` : "mailto:avisos@example.com",
              ...vapidKeys(),
            },
            TTL: ttl,
            timeout: 10_000,
          },
        );
        return true;
      } catch (error) {
        const status = error instanceof WebPushError ? error.statusCode : 0;
        // 404 y 410: el celular desactivó los avisos o desinstaló la app.
        if (status === 404 || status === 410) {
          await prisma.pushSubscription.deleteMany({ where: { id } });
        } else {
          console.error("[plata] no se pudo mandar un aviso:", status || error);
        }
        return false;
      }
    }),
  );
  return results.filter(Boolean).length;
}
