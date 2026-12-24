"use client";

import type { ComponentPropsWithoutRef } from "react";

import { formatAmountInput } from "@/lib/money";

type Props = Omit<
  ComponentPropsWithoutRef<"input">,
  "type" | "inputMode" | "onChange"
>;

/** Monto en pesos: el «$» va siempre dentro de la caja. */
export function AmountInput({ defaultValue, className = "", ...props }: Props) {
  const initial =
    defaultValue === undefined ||
    defaultValue === null ||
    defaultValue === ""
      ? undefined
      : formatAmountInput(String(defaultValue));

  return (
    <div className="relative min-w-0 flex-1">
      <span
        aria-hidden
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted"
      >
        $
      </span>
      <input
        {...props}
        className={`input pl-8 tabular-nums ${className}`}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        defaultValue={initial}
        onChange={(event) => {
          // No usamos estado: escribimos el valor formateado directamente en el DOM.
          // Así `form.reset()` limpia el campo sin pelear con React.
          event.currentTarget.value = formatAmountInput(
            event.currentTarget.value,
          );
        }}
      />
    </div>
  );
}
