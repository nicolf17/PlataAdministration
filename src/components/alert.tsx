"use client";

import { useEffect, type ReactNode } from "react";

import { IconAlert, IconCheck } from "@/components/icons";
import { type ActionState } from "@/lib/action-utils";
import { notify } from "@/lib/notify";

export type AlertTone = "success" | "error";

/** Ícono y texto de toda alerta: en el formulario, arriba o junto a un campo. */
export function AlertContent({ tone, children }: { tone: AlertTone; children: ReactNode }) {
  const Icon = tone === "error" ? IconAlert : IconCheck;
  return (
    <>
      <span
        aria-hidden
        className={`grid size-7 shrink-0 place-items-center rounded-lg ${
          tone === "error" ? "bg-danger/15 text-danger" : "bg-accent/15 text-accent"
        }`}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </>
  );
}

export function Alert({
  tone,
  className = "",
  children,
}: {
  tone: AlertTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex animate-alert-in items-center gap-2.5 rounded-xl border p-2 pr-3 text-left text-[13px] font-medium leading-snug text-foreground ${
        tone === "error" ? "border-danger/35 bg-danger/10" : "border-accent/35 bg-accent/10"
      } ${className}`}
    >
      <AlertContent tone={tone}>{children}</AlertContent>
    </div>
  );
}

const announced = new WeakSet<object>();

/** Resultado de un formulario: el error queda junto al botón y lo que salió bien, al centro. */
export function FormStatus({ state, className }: { state: ActionState; className?: string }) {
  useEffect(() => {
    // Una sola vez, aunque el formulario se vuelva a montar.
    if (!state?.ok || announced.has(state)) return;
    announced.add(state);
    notify({ message: state.message });
  }, [state]);

  if (!state || state.ok) return null;
  return (
    <Alert key={state.message} tone="error" className={className}>
      {state.message}
    </Alert>
  );
}
