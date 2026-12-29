import { NextResponse, type NextRequest } from "next/server";

import { APP_VERSION, MAINTENANCE_MESSAGE, STATUS_PATH, type AppStatus } from "@/lib/app-status";
import { MAINTENANCE_HTML } from "@/lib/maintenance-page";
import { TOO_FAST_MESSAGE, consume } from "@/lib/rate-limit";
import { ipFrom } from "@/lib/request-ip";
import {
  SESSION_COOKIE,
  renewSessionToken,
  sessionCookieOptions,
  shouldRenewSession,
  verifySessionToken,
} from "@/lib/session-token";

const PUBLIC_PATHS = ["/login", "/signup", "/recuperar", "/privacidad", "/api/health", "/manifest.webmanifest", "/sw.js", "/offline.html"];

/** En mantenimiento para todos menos para quien administra. */
async function closedFor(sid: string | undefined): Promise<boolean> {
  // Se carga acá adentro: si la base no se puede abrir, la app sigue en pie.
  const { inMaintenance, isOwnerSession } = await import("@/lib/maintenance");
  return (await inMaintenance()) && !(sid && (await isOwnerSession(sid)));
}

function maintenanceResponse(request: NextRequest) {
  const headers = { "Cache-Control": "no-store", "Retry-After": "120" };
  // A una acción o a la descarga se le contesta con texto; a lo demás, con la pantalla.
  return request.headers.has("next-action") || request.nextUrl.pathname.startsWith("/api/")
    ? new NextResponse(MAINTENANCE_MESSAGE, { status: 503, headers: { ...headers, "Content-Type": "text/plain" } })
    : new NextResponse(MAINTENANCE_HTML, {
        status: 503,
        headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
      });
}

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

  if (pathname === STATUS_PATH) {
    try {
      const status: AppStatus = { v: APP_VERSION, m: await closedFor(session?.sid) };
      return NextResponse.json(status, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      console.error("[plata] no se pudo leer el estado:", error);
      return new NextResponse(null, { status: 503 });
    }
  }

  // Quien administra puede tener la sesión cerrada: entra por /login?admin=1, que
  // no se enlaza en ninguna pantalla.
  if (pathname !== "/login" || !request.nextUrl.searchParams.has("admin")) {
    // Si no se puede leer, se sigue: un fallo acá no debe cerrar la app.
    const closed = await closedFor(session?.sid).catch((error) => {
      console.error("[plata] no se pudo leer el mantenimiento:", error);
      return false;
    });
    if (closed) return maintenanceResponse(request);
  }
  // La descarga revisa la sesión por su cuenta.
  if (pathname.startsWith("/api/")) return NextResponse.next();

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
    "/api/estado",
    "/api/export",
    // Una acción se puede enviar a cualquier dirección: que ninguna se salte el freno.
    { source: "/:path*", has: [{ type: "header", key: "next-action" }] },
  ],
};