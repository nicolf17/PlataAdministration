"use client";

import { useEffect, useRef, useState } from "react";

import type { NoticeTone } from "@/lib/notify";

const EXIT_MS = 180;

/** Lo que tarda en leerse: los mensajes largos se quedan más. */
function readingTime(message: string, tone: NoticeTone): number {
  return (tone === "error" ? 3000 : 1500) + message.length * 35;
}

/**
 * Aviso al centro de la pantalla. Se va solo, con la X o al tocar en cualquier parte. No
 * es un <dialog>: así no le quita el foco a lo que se está escribiendo.
 */
export function Toast({
  message,
  tone = "success",
  action,
  onClose,
}: {
  message: string;
  tone?: NoticeTone;
  action?: { label: string; onClick: () => void };
  onClose: () => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const error = tone === "error";
  const stay = action ? 5000 : readingTime(message, tone);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    // Como popover queda por encima de las ventanas (<dialog>).
    rootRef.current?.showPopover?.();
    const timer = setTimeout(() => setLeaving(true), stay);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLeaving(true);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
    };
  }, [stay]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => closeRef.current(), EXIT_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  return (
    <div
      ref={rootRef}
      popover="manual"
      onClick={() => setLeaving(true)}
      className={`fixed inset-0 z-[60] m-0 grid h-full max-h-none w-full max-w-none place-items-center border-0 bg-black/45 p-6 text-foreground ${
        leaving ? "notice-leaving" : "notice-entering"
      }`}
    >
      <div
        role={error ? "alert" : "status"}
        className={`notice-card relative flex w-full max-w-[18rem] flex-col items-center overflow-hidden rounded-3xl border bg-surface px-6 pb-6 pt-7 text-center shadow-[0_28px_70px_-16px_rgba(0,0,0,0.8)] ${
          error ? "border-danger/35" : "border-accent/35"
        }`}
      >
        {/* El toque sube hasta el fondo, que es el que cierra. */}
        <button
          type="button"
          aria-label="Cerrar aviso"
          className="absolute right-1.5 top-1.5 z-10 grid size-11 place-items-center rounded-full text-muted hover:text-foreground"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            aria-hidden
            className="size-5"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>

        <span
          aria-hidden
          className={`relative grid size-16 place-items-center ${error ? "text-danger" : "text-accent"}`}
        >
          <span className="notice-halo absolute inset-0 rounded-full bg-current" />
          <svg
            viewBox="0 0 64 64"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="relative size-16"
          >
            <circle cx="32" cy="32" r="29" fill="currentColor" fillOpacity="0.12" stroke="none" />
            <circle
              className="notice-draw"
              cx="32"
              cy="32"
              r="29"
              strokeWidth="3"
              pathLength={1}
              transform="rotate(-90 32 32)"
            />
            <path
              className="notice-draw notice-draw-mark"
              strokeWidth="4.5"
              pathLength={1}
              d={error ? "M32 18v18M32 45v.5" : "m20.5 33 8 8 15.5-17"}
            />
          </svg>
        </span>

        <p className="notice-text mt-4 text-balance text-[15px] font-semibold leading-snug">{message}</p>

        {action ? (
          <>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                action.onClick();
              }}
              className="btn notice-text mt-4 w-full border-danger/40 bg-danger/15 text-danger hover:border-danger/60 hover:bg-danger/25"
            >
              {action.label}
            </button>
            {/* Cuánto queda para deshacer. */}
            <span
              aria-hidden
              className="notice-time absolute inset-x-0 bottom-0 h-1 origin-left bg-accent"
              style={{ animationDuration: `${stay}ms` }}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
