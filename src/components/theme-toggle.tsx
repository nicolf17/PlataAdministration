"use client";

import { useEffect } from "react";

import { IconMoon, IconSun } from "@/components/icons";
import { THEME_BAR, THEME_KEY } from "@/lib/theme";

/** Pinta la barra del navegador (celular) del color del tema activo. */
function syncBar() {
  const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute("content", THEME_BAR[theme]);
  }
}

function toggle() {
  const root = document.documentElement;
  const next = root.dataset.theme === "light" ? "dark" : "light";
  root.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Sin almacenamiento (modo privado) el cambio dura hasta recargar.
  }
  syncBar();
}

/**
 * El tema vive en <html data-theme>, no en estado de React: el ícono y el texto
 * se eligen por CSS y así el HTML del server sirve para los dos temas.
 */
export function ThemeToggle({ variant = "icon" }: { variant?: "icon" | "full" }) {
  useEffect(syncBar, []);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={variant === "full" ? undefined : "Cambiar entre modo claro y oscuro"}
      title="Cambiar entre modo claro y oscuro"
      className={
        variant === "full"
          ? "btn btn-ghost btn-menu"
          : "icon-btn"
      }
    >
      <IconSun className="size-4 shrink-0 light:hidden" />
      <IconMoon className="hidden size-4 shrink-0 light:block" />
      {variant === "full" ? (
        <>
          <span className="light:hidden">Modo claro</span>
          <span className="hidden light:inline">Modo oscuro</span>
        </>
      ) : null}
    </button>
  );
}
