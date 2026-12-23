import type { ReactNode } from "react";

import { IconAlert, IconCheck } from "@/components/icons";
import { type ActionState } from "@/lib/action-utils";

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

/** Resultado de un formulario. */
export function FormStatus({ state, className }: { state: ActionState; className?: string }) {
  if (!state) return null;
  return (
    <Alert key={state.message} tone={state.ok ? "success" : "error"} className={className}>
      {state.message}
    </Alert>
  );
}
