"use client";

import { useEffect, useRef, useState } from "react";

import { AlertContent } from "@/components/alert";
import { fieldMessage } from "@/lib/field-message";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const isField = (target: EventTarget | null): target is Field =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLSelectElement ||
  target instanceof HTMLTextAreaElement;

function describe(field: Field): string {
  const input = field instanceof HTMLInputElement ? field : null;
  return fieldMessage({
    type: field.type,
    value: field.value,
    autocomplete: field.autocomplete,
    inputMode: field.inputMode,
    minLength: input?.minLength,
    min: input?.min,
    max: input?.max,
    validity: field.validity,
    validationMessage: field.validationMessage,
  });
}

function clear(field: Field) {
  field.removeAttribute("aria-invalid");
  field.removeAttribute("aria-description");
}

/**
 * Reemplaza los globos del navegador («Completa este campo») en todos los
 * formularios. Escucha en el documento: los campos no tienen que hacer nada.
 */
export function FieldAlerts() {
  const [current, setCurrent] = useState<{ field: Field; message: string } | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // El navegador avisa campo por campo; el globo va solo en el primero.
    let first: Field | null = null;

    const onInvalid = (event: Event) => {
      if (!isField(event.target)) return;
      event.preventDefault();
      const field = event.target;
      const message = describe(field);
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-description", message);
      if (first) return;
      first = field;
      setTimeout(() => {
        first = null;
      });
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: "center" });
      setCurrent({ field, message });
    };
    const onEdit = (event: Event) => {
      if (!isField(event.target)) return;
      clear(event.target);
      setCurrent(null);
    };
    const onReset = (event: Event) => {
      if (!(event.target instanceof HTMLFormElement)) return;
      for (const field of event.target.elements) if (isField(field)) clear(field);
      setCurrent(null);
    };
    const onLeave = () => setCurrent(null);

    // `invalid` no burbujea: solo se ve en la fase de captura.
    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onEdit, true);
    document.addEventListener("change", onEdit, true);
    document.addEventListener("reset", onReset, true);
    document.addEventListener("focusout", onLeave);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onEdit, true);
      document.removeEventListener("change", onEdit, true);
      document.removeEventListener("reset", onReset, true);
      document.removeEventListener("focusout", onLeave);
    };
  }, []);

  useEffect(() => {
    const bubble = bubbleRef.current;
    if (!current || !bubble) return;
    // Como popover queda por encima de las ventanas (<dialog>).
    bubble.showPopover?.();

    // Sigue al campo si la página se mueve o se abre el teclado.
    let frame = 0;
    const follow = () => {
      const rect = current.field.getBoundingClientRect();
      if (!current.field.isConnected || rect.width === 0) {
        setCurrent(null);
        return;
      }
      const { offsetHeight: height, offsetWidth: width } = bubble;
      const above = rect.bottom + height + 16 > window.innerHeight;
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      bubble.dataset.side = above ? "top" : "bottom";
      bubble.style.top = `${above ? rect.top - height - 8 : rect.bottom + 8}px`;
      bubble.style.left = `${left}px`;
      bubble.style.setProperty("--arrow", `${Math.max(12, rect.left - left + 20)}px`);
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [current]);

  if (!current) return null;
  return (
    <div
      ref={bubbleRef}
      popover="manual"
      role="alert"
      className="group pointer-events-none fixed inset-auto z-[70] m-0 w-max max-w-[min(20rem,calc(100vw-1rem))] overflow-visible rounded-xl border border-danger/40 bg-surface p-0 text-[13px] font-medium leading-snug text-foreground shadow-[0_14px_36px_-12px_rgba(0,0,0,0.6)]"
    >
      <span
        aria-hidden
        className="absolute left-(--arrow) size-2.5 rotate-45 border-danger/40 bg-surface group-data-[side=bottom]:-top-[5.5px] group-data-[side=bottom]:border-l group-data-[side=bottom]:border-t group-data-[side=top]:-bottom-[5.5px] group-data-[side=top]:border-b group-data-[side=top]:border-r"
      />
      <span className="flex animate-alert-in items-center gap-2.5 p-2 pr-3">
        <AlertContent tone="error">{current.message}</AlertContent>
      </span>
    </div>
  );
}
