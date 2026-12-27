"use client";

import Link from "@/components/link";
import { useActionState, useState } from "react";

import { FormStatus } from "@/components/alert";
import { login } from "@/app/actions/auth";
import { type ActionState } from "@/lib/action-utils";
import { PasswordInput } from "@/components/password-input";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(login, null);
  // El correo se conserva si la contraseña es incorrecta.
  const [email, setEmail] = useState("");

  return (
    <div className="mx-auto w-full max-w-md pt-10">
      <h1 className="text-xl font-semibold tracking-tight">Bienvenido a plata</h1>
      <p className="mt-1 text-sm text-muted">Inicia sesión para ver tus finanzas.</p>

      <form
        action={formAction}
        className="card mt-6 space-y-4 p-4"
      >
        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="password">
            Contraseña
          </label>
          <PasswordInput autoComplete="current-password" />
          <Link
            href="/recuperar"
            className="mt-1 inline-block py-1.5 text-[13px] font-medium text-accent hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        {pending ? null : <FormStatus state={state} />}

        <button type="submit" className="btn btn-primary w-full" disabled={pending}>
          {pending ? "Ingresando…" : "Ingresar"}
        </button>
      </form>

      <p className="mt-4 text-center text-[13px] text-muted">
        ¿No tienes cuenta?{" "}
        <Link href="/signup" className="font-semibold text-accent underline">
          Crear una
        </Link>
      </p>
    </div>
  );
}

export default LoginForm;
