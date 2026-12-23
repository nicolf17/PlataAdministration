"use client";

import { changePassword } from "@/app/actions/auth";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { useFormAction } from "@/components/use-form-action";

const FIELDS = [
  { name: "current", label: "Contraseña actual", autoComplete: "current-password" },
  { name: "next", label: `Nueva contraseña (mínimo ${MIN_PASSWORD_LENGTH} caracteres)`, autoComplete: "new-password" },
  { name: "confirm", label: "Repite la nueva contraseña", autoComplete: "new-password" },
];

export function PasswordForm() {
  const { state, pending, formRef, formProps } = useFormAction(changePassword);
  return (
    <form ref={formRef} {...formProps} className="card space-y-4 p-4">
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
