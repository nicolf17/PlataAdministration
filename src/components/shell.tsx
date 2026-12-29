import Link from "@/components/link";
import { Suspense } from "react";

import { getSessionUser } from "@/lib/auth";
import { IconInfo } from "@/components/icons";
import { MainScroll } from "@/components/main-scroll";
import { BottomNav, NavLinks } from "@/components/nav-links";
import { NewMovementButton } from "@/components/new-movement-button";
import { NewMovementDialog } from "@/components/new-movement-dialog";
import { NoticeHost } from "@/components/notice";
import { NotificationToggle, PushSync } from "@/components/notification-toggle";
import { ForgetOffline, PendingMovements } from "@/components/pending-movements";
import { PushOffer } from "@/components/push-offer";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { inMaintenance, isOwner } from "@/lib/maintenance";
import { getTransactionFormData } from "@/lib/queries";

async function NewMovement({ userId }: { userId: string }) {
  return <NewMovementDialog userId={userId} {...await getTransactionFormData()} />;
}

/** Para que quien administra no lo deje encendido sin darse cuenta. */
async function MaintenanceNote() {
  if (!(await inMaintenance())) return null;
  return (
    <Link
      href="/seguridad"
      className="mb-4 flex min-h-11 items-center rounded-xl border border-warning/50 bg-warning/10 px-4 py-2.5 text-[13px] font-semibold text-warning"
    >
      Mantenimiento activo: solo tú puedes entrar. Toca para terminarlo.
    </Link>
  );
}

export async function Shell({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();

  // Sin sesión (/login, /signup) o en el asistente inicial todavía no hay a
  // dónde navegar.
  if (!user?.onboardingCompleted) {
    return (
      <main className="auth-bg relative flex min-h-dvh w-full flex-col overflow-hidden">
        <NoticeHost />
        {user ? null : <ForgetOffline />}
        {/* Fondo animado: orbes que flotan y una grilla en perspectiva. Puro CSS,
            sin blur sobre el contenido ni imágenes que cargar. */}
        <div aria-hidden className="auth-orb auth-orb-a" />
        <div aria-hidden className="auth-grid" />

        {/* Partículas luminosas: luces que brotan desde abajo hacia arriba. */}
        <div aria-hidden className="auth-particles">
          <span className="auth-particle" style={{ left: "12%", animationDelay: "0s" }} />
          <span className="auth-particle" style={{ left: "26%", animationDelay: "0.9s" }} />
          <span className="auth-particle" style={{ left: "40%", animationDelay: "1.7s" }} />
          <span className="auth-particle" style={{ left: "54%", animationDelay: "0.4s" }} />
          <span className="auth-particle" style={{ left: "68%", animationDelay: "2.1s" }} />
          <span className="auth-particle" style={{ left: "80%", animationDelay: "0.7s" }} />
          <span className="auth-particle" style={{ left: "88%", animationDelay: "1.5s" }} />
          <span className="auth-particle" style={{ left: "95%", animationDelay: "2.4s" }} />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-3 pt-3 sm:px-4 sm:pt-5 md:px-8 md:pt-10">
          <div className="flex-1">{children}</div>
          {user ? (
            <div className="mx-auto mt-6">
              <UserMenu />
            </div>
          ) : null}
          <p className="pb-5 pt-8 text-center text-xs tracking-wide text-muted/70">
            by Nicolás López Forero
          </p>
        </div>
      </main>
    );
  }

  return (
    <div className="app-shell flex h-dvh flex-col max-md:overflow-hidden md:h-auto md:min-h-dvh md:flex-row">
      <NoticeHost />
      <PushSync />
      <PushOffer />
      <Suspense fallback={null}>
        <NewMovement userId={user.id} />
      </Suspense>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col overflow-y-auto border-r border-line/80 px-4 py-6 md:flex">
        <Link href="/" className="mb-8 flex items-center gap-2 px-2">
          <span className="grid size-8 place-items-center rounded-xl bg-accent text-sm font-black text-on-accent">
            P
          </span>
          <span className="text-lg font-semibold tracking-tight">plata.</span>
        </Link>

        <NewMovementButton variant="sidebar" />
        <NavLinks />

        <div className="mt-auto shrink-0 rounded-xl border border-line bg-surface/60 p-3">
          <Link
            href="/guia"
            className="btn btn-soft btn-menu mb-3"
          >
            <IconInfo className="size-4" />
            Guía de uso
          </Link>
          <Link href="/seguridad" className="mb-2 block rounded-lg hover:bg-surface-2">
            <p className="truncate text-[12px] font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
            <p className="text-xs text-accent">Seguridad y cuenta</p>
          </Link>
          <p className="mb-3 text-xs leading-relaxed text-muted">
            Solo tú ves tus datos.
          </p>
          <div className="space-y-2">
            <NotificationToggle />
            <ThemeToggle variant="full" />
            <UserMenu />
          </div>
        </div>

        <p className="mt-3 px-1 text-xs tracking-wide text-muted/70">
          by Nicolás López Forero
        </p>
      </aside>

      {/* Mismo color que el fondo de la app y la barra de estado: sin
          transparencia ni blur, así en la PWA instalada no queda una banda
          lavada arriba. */}
      <header className="z-30 flex shrink-0 items-center justify-between border-b border-line bg-background px-3 pb-2.5 pt-[calc(env(safe-area-inset-top)+0.625rem)] md:hidden">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-accent text-xs font-black text-on-accent">
            P
          </span>
          <span className="text-[15px] font-semibold tracking-tight">plata.</span>
        </Link>

        <div className="flex items-center gap-2">
          {/* En el celular el ícono solo no decía nada: lleva la palabra para
              que se entienda sin conocer la app. */}
          <Link
            href="/guia"
            aria-label="Guía de uso"
            title="Guía de uso"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-accent/50 bg-accent-soft px-2.5 text-xs font-bold text-accent transition-colors hover:border-accent"
          >
            <IconInfo className="size-4" />
            Guía
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <MainScroll>
        <div className="mx-auto w-full max-w-6xl px-3 pt-3 sm:px-4 sm:pt-5 md:px-8 md:pt-10">
          {isOwner(user.email) ? (
            <Suspense fallback={null}>
              <MaintenanceNote />
            </Suspense>
          ) : null}
          <PendingMovements userId={user.id} />
          {children}
          <p className="pb-1 pt-10 text-xs tracking-wide text-muted/70 md:hidden">
            by Nicolás López Forero
          </p>
        </div>
      </MainScroll>

      {/* Debajo de la zona que se desliza, no encima: así nunca se mueve. */}
      <div className="z-30 shrink-0 border-t border-line bg-background pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden">
        <BottomNav name={user.name} email={user.email} />
      </div>
    </div>
  );
}
