"use client";

import { useEffect, useRef, useState } from "react";

import { AlertContent, type AlertTone } from "@/components/alert";

// Alerta emergente (toast) única, anclada arriba.
// Entra desde arriba hacia abajo y sale de vuelta hacia arriba, así no tapa los
// controles de abajo (en el celular ahí vive la barra de navegación).
export type ToastTone = AlertTone;

const DEFAULT_DURATION: Record<ToastTone, number> = {
  success: 4000,
  error: 6000,
};

const EXIT_MS = 240;

export function Toast({
  message,
  tone = "success",
  duration,
  action,
  onClose,
}: {
  message: string | null;
  tone?: ToastTone;
  duration?: number;
  action?: { label: string; onClick: () => void };
  onClose?: () => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!message) return;
    const stay = duration ?? DEFAULT_DURATION[tone];
    const exitTimer = setTimeout(() => setLeaving(true), stay);
    const closeTimer = setTimeout(() => {
      setGone(true);
      closeRef.current?.();
    }, stay + EXIT_MS);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(closeTimer);
    };
  }, [message, tone, duration]);

  if (!message || gone) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-[max(3.75rem,calc(env(safe-area-inset-top)+3.25rem))]">
      <div
        role={tone === "error" ? "alert" : "status"}
        aria-live={tone === "error" ? "assertive" : "polite"}
        className={`pointer-events-auto flex w-full max-w-sm items-center gap-2.5 rounded-xl border bg-surface p-2 pr-3 text-[13px] font-medium leading-snug text-foreground shadow-[0_14px_36px_-12px_rgba(0,0,0,0.6)] ${
          tone === "error" ? "border-danger/40" : "border-accent/40"
        } ${
          leaving ? "animate-toast-out" : "animate-toast-in"
        }`}
      >
        <AlertContent tone={tone}>{message}</AlertContent>
        {action ? (
          <button
            type="button"
            onClick={action.onClick}
            className="-my-1 -mr-2 shrink-0 rounded-lg px-3 py-2.5 font-bold text-info hover:bg-info/10"
          >
            {action.label}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default Toast;
