import { NextResponse, type NextRequest } from "next/server";

import { TOO_FAST_MESSAGE, consume } from "@/lib/rate-limit";
import { ipFrom } from "@/lib/request-ip";
import {
  SESSION_COOKIE,
  renewSessionToken,
  sessionCookieOptions,
  shouldRenewSession,
  verifySessionToken,
} from "@/lib/session-token";

const PUBLIC_PATHS = ["/login", "/signup", "/recuperar", "/api/health", "/manifest.webmanifest", "/sw.js", "/offline.html"];

export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;
  const { pathname } = request.nextUrl;

  // Freno a las ráfagas, antes de tocar la base. Con sesión se cuenta por
  // sesión: muchos celulares comparten la IP del operador. Sin sesión, por IP.
  const who = session ? `s:${session.sid}` : `ip:${ipFrom(request.headers)}`;
  const calm =
    consume(`req:${who}`, 300, 60_000).ok &&
    (request.method !== "POST" || consume(`post:${who}`, 60, 60_000).ok);
  if (!calm) {
    return new NextResponse(TOO_FAST_MESSAGE, {
      status: 429,
      // Next solo muestra el texto si el tipo es exactamente este.
      headers: { "Content-Type": "text/plain", "Retry-After": "60" },
    });
  }

  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // Inicializamos response con next() por defecto
  let response = NextResponse.next();

  if (!session && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    response = NextResponse.redirect(url);
  } else if (session && !isPublic) {
    // Sesión válida: renovación sin BD (Prisma)
    // La verificación real de onboardingCompleted se hará en el layout privado
    // (Server Component). Aquí solo renovamos la sesión.
    if (token && session && shouldRenewSession(session.exp)) {
      const renewed = await renewSessionToken(token);
      if (renewed) {
        response.cookies.set(
          SESSION_COOKIE,
          renewed,
          sessionCookieOptions(process.env.NODE_ENV === "production"),
        );
      }
    }
    // response ya es NextResponse.next() por la inicialización
  }
  // Si es ruta pública y hay sesión, o cualquier otro caso, response sigue siendo next()

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
    // Una acción se puede enviar a cualquier dirección: que ninguna se salte el freno.
    { source: "/:path*", has: [{ type: "header", key: "next-action" }] },
  ],
};