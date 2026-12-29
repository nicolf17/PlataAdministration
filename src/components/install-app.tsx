"use client";

import { useState, useSyncExternalStore } from "react";

import { IconDownload } from "@/components/icons";
import { installMode, onInstallChange, promptInstall, type InstallMode } from "@/lib/install";

export const useInstallMode = () =>
  useSyncExternalStore<InstallMode>(onInstallChange, installMode, () => "none");

const STEPS = {
  ios: [
    "Abre Plata en Safari.",
    "Toca Compartir: el cuadro con una flecha hacia arriba.",
    "Elige «Agregar a inicio» y luego «Agregar».",
  ],
  android: [
    "Abre Plata en Chrome.",
    "Toca los tres puntos de arriba a la derecha.",
    "Elige «Instalar app» o «Agregar a la pantalla principal».",
  ],
};

/** Botón para instalar o, si el navegador no lo permite, los pasos de ese celular. */
export function InstallApp({ className = "btn btn-ghost btn-menu" }: { className?: string }) {
  const mode = useInstallMode();
  const [open, setOpen] = useState(false);
  if (mode === "none") return null;
  return (
    <div>
      <button
        type="button"
        className={className}
        aria-expanded={mode === "button" ? undefined : open}
        onClick={() => (mode === "button" ? void promptInstall() : setOpen(!open))}
      >
        <IconDownload className="size-4 shrink-0" />
        {mode === "button" ? "Instalar Plata" : open ? "Ocultar los pasos" : "Instalar en el celular"}
      </button>
      {open && mode !== "button" ? (
        <ol className="mt-2 list-decimal space-y-1 rounded-xl bg-inset py-3 pl-8 pr-3 text-[13px] leading-relaxed text-muted">
          {STEPS[mode].map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
