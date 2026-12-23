import { headers } from "next/headers";

/**
 * IP del cliente para limitar por origen. Cada plataforma pone la suya y pisa
 * la que mande el visitante; las demás cabeceras las puede inventar cualquiera,
 * así que solo se mira la de la plataforma donde corre.
 */
export function ipFrom(h: Pick<Headers, "get">): string {
  if (process.env.VERCEL) return h.get("x-real-ip") ?? "local";
  if (process.env.FLY_APP_NAME) return h.get("fly-client-ip") ?? "local";
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function clientIp(): Promise<string> {
  return ipFrom(await headers());
}
