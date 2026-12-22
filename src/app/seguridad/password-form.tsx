"use client";

import { useActionState } from "react";

import { changePassword } from "@/app/actions/auth";
import type { ActionState } from "@/lib/action-utils";

const FIELDS = [
  { name: "current", label: "Contraseña actual", autoComplete: "current-password" },
  { name: "next", label: "Nueva contraseña (mínimo 10 caracteres)", autoComplete: "new-password" },
  { name: "confirm", label: "Repite la nueva contraseña", autoComplete: "new-password" },
];

export function PasswordForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(changePassword, null);
  return (
    <form action={action} className="card space-y-4 p-4">
      {FIELDS.map((field) => (
        <div key={field.name}>
          <label className="label" htmlFor={field.name}>{field.label}</label>
          <input id={field.name} name={field.name} type="password" autoComplete={field.autoComplete} className="input" required />
        </div>
      ))}
      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Guardando…" : "Cambiar contraseña"}
      </button>
      {state ? (
        <p role="status" className={`text-[13px] ${state.ok ? "text-accent" : "text-danger"}`}>{state.message}</p>
      ) : null}
    </form>
  );
}
