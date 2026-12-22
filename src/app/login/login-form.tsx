"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { login } from "@/app/actions/auth";
import { type ActionState } from "@/lib/action-utils";
import { Toast } from "@/components/toast";

export function LoginForm({ loggedOut = false, registroExitoso = false }: { loggedOut?: boolean; registroExitoso?: boolean }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(login, null);
  const [salida, setSalida] = useState(loggedOut);
  // El correo se conserva si la contraseña es incorrecta.
  const [email, setEmail] = useState("");
  // Estado para alternar visibilidad de la contraseña
  const [showPassword, setShowPassword] = useState(false);

  // El login exitoso no se queda acá: la action redirige al panel.
  const toast = salida
    ? { message: "Sesión cerrada.", tone: "success" as const }
    : registroExitoso
      ? { message: "¡Registro exitoso! Ya puedes iniciar sesión.", tone: "success" as const }
      : null;

  return (
    <div className="mx-auto w-full max-w-md pt-10">
      <Toast message={toast?.message ?? null} tone={toast?.tone} onClose={() => setSalida(false)} />

      <h1 className="text-xl font-semibold tracking-tight">Bienvenido a plata</h1>
      <p className="mt-1 text-sm text-muted">Inicia sesión para ver tus finanzas.</p>

      <form
        action={formAction}
        onSubmit={() => setSalida(false)}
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
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              className="input pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((show) => !show)}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-muted hover:text-foreground"
            >
              <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {showPassword ? <path d="M3 3l18 18" /> : null}
              </svg>
            </button>
          </div>
        </div>

        {state && !state.ok && !pending ? (
          <p role="alert" className="text-[13px] font-medium text-danger">
            {state.message}
          </p>
        ) : null}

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
