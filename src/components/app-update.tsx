"use client";

import { useEffect } from "react";

import { APP_VERSION, STATUS_PATH, type AppStatus } from "@/lib/app-status";

const EVERY_MS = 3 * 60_000;
const RELOADED_KEY = "plata-recargada";
/** Al volver de leer el código en el correo no se puede perder el paso. */
const KEEP = /^\/(login|signup|recuperar|onboarding)(\/|$)/;

/**
 * Instalada, la app puede quedar abierta por días. Al volver a ella pregunta si
 * hay versión nueva o mantenimiento y se recarga, salvo que haya algo a medias.
 */
export function AppUpdate() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    let typed: EventTarget | null = null;
    let last = 0;

    const busy = () => {
      if (KEEP.test(location.pathname) || document.querySelector("dialog[open]")) return true;
      if (document.activeElement?.matches("input, textarea, select")) return true;
      return (
        (typed instanceof HTMLInputElement || typed instanceof HTMLSelectElement) &&
        typed.isConnected &&
        typed.value !== ""
      );
    };

    const check = async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      if (Date.now() - last < 5_000 || busy()) return;
      last = Date.now();
      try {
        const response = await fetch(STATUS_PATH, { cache: "no-store" });
        if (!response.ok) return;
        const { v, m } = (await response.json()) as AppStatus;
        const outdated = APP_VERSION !== "" && v !== "" && v !== APP_VERSION;
        if ((!m && !outdated) || busy()) return;
        // Una sola recarga por versión: si aún llegara la vieja, no se repite.
        if (!m) {
          if (sessionStorage.getItem(RELOADED_KEY) === v) return;
          sessionStorage.setItem(RELOADED_KEY, v);
        }
        location.reload();
      } catch {
        // Sin conexión: se pregunta la próxima vez.
      }
    };

    const onInput = (event: Event) => {
      typed = event.target;
    };
    const onCheck = () => void check();
    const timer = setInterval(onCheck, EVERY_MS);
    document.addEventListener("input", onInput, true);
    document.addEventListener("visibilitychange", onCheck);
    window.addEventListener("pageshow", onCheck);
    window.addEventListener("online", onCheck);
    return () => {
      clearInterval(timer);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("visibilitychange", onCheck);
      window.removeEventListener("pageshow", onCheck);
      window.removeEventListener("online", onCheck);
    };
  }, []);

  return null;
}
