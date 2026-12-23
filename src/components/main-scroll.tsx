"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Contenido de la app. En el celular se desliza solo esta zona y no la página:
 * en iOS las barras con `position: fixed` se sueltan al deslizar y quedaban a
 * mitad de pantalla. En el computador se desliza la página, como siempre.
 *
 * Como el navegador solo recuerda la posición de la página, acá se vuelve
 * arriba al cambiar de pantalla y a donde estaba al ir atrás.
 */
export function MainScroll({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const mainRef = useRef<HTMLElement>(null);
  const shown = useRef(pathname);
  const positions = useRef(new Map<string, number>());
  const goingBackTo = useRef<string | null>(null);

  useEffect(() => {
    // `navigate` llega antes de que Next dibuje la pantalla; `popstate`, después.
    // Donde no existe (iOS viejos), al ir atrás se empieza desde arriba.
    const navigation = (window as { navigation?: EventTarget }).navigation;
    const onNavigate = (event: Event) => {
      const { navigationType, destination } = event as Event & {
        navigationType: string;
        destination: { url: string };
      };
      // Con "replace" no se toca: Next reescribe la dirección al ir atrás.
      if (navigationType === "traverse") goingBackTo.current = new URL(destination.url).pathname;
      else if (navigationType === "push") goingBackTo.current = null;
    };
    // Al cerrar el teclado, iOS a veces deja la página entera corrida.
    const onFocusOut = () => {
      if (matchMedia("(max-width: 767px)").matches) setTimeout(() => window.scrollTo(0, 0), 50);
    };
    navigation?.addEventListener("navigate", onNavigate);
    window.addEventListener("focusout", onFocusOut);
    return () => {
      navigation?.removeEventListener("navigate", onNavigate);
      window.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const changed = shown.current !== pathname;
    shown.current = pathname;
    const back = goingBackTo.current === pathname ? (positions.current.get(pathname) ?? 0) : 0;
    goingBackTo.current = null;
    const anchor = back > 0 ? "" : decodeURIComponent(location.hash.slice(1));
    if (changed && back === 0) main.scrollTop = 0;
    if (back === 0 && !anchor) return;

    // El contenido puede tardar en llegar: se insiste hasta que haya a dónde bajar.
    const arrive = () => {
      if (anchor) {
        const element = document.getElementById(anchor);
        element?.scrollIntoView();
        return element !== null;
      }
      main.scrollTop = back;
      return Math.abs(main.scrollTop - back) <= 1;
    };
    const limit = performance.now() + 2000;
    let frame = 0;
    const attempt = () => {
      if (!arrive() && performance.now() < limit) frame = requestAnimationFrame(attempt);
    };
    const stop = () => cancelAnimationFrame(frame);
    attempt();
    main.addEventListener("touchstart", stop, { once: true, passive: true });
    return () => {
      stop();
      main.removeEventListener("touchstart", stop);
    };
  }, [pathname]);

  return (
    <main
      ref={mainRef}
      onScroll={(event) => {
        if (event.target === event.currentTarget) {
          positions.current.set(shown.current, event.currentTarget.scrollTop);
        }
      }}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-10 md:min-h-full md:overflow-visible md:pb-12"
    >
      {children}
    </main>
  );
}
