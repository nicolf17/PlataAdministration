"use client";

import Link from "@/components/link";
import { useState } from "react";

import { FormStatus } from "@/components/alert";
import { requestPasswordReset, resetPassword } from "@/app/actions/password-reset";
import { PasswordInput } from "@/components/password-input";
import { useFormAction } from "@/components/use-form-action";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";

export function RecoverForm() {
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const request = useFormAction(requestPasswordReset);
  // También si ya había un código en camino: se puede usar ese.
  if (step === "email" && request.state?.step === "verify") setStep("code");
  const reset = useFormAction(resetPassword);

  return (
    <div className="mx-auto w-full max-w-md pt-10">
      <h1 className="text-xl font-semibold tracking-tight">Recupera tu contraseña</h1>
      <p className="mt-1 text-sm text-muted">
        {step === "email"
          ? "Te enviamos un código a tu correo para poner una nueva."
          : `Escribe el código que llegó a ${email} y tu contraseña nueva. Vence en 10 minutos. Si no lo ves, revisa el correo no deseado (spam).`}
      </p>

      {step === "email" ? (
        <form key="request" {...request.formProps} className="card mt-6 space-y-4 p-4">
          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <FormStatus state={request.state} />
          <button type="submit" className="btn btn-primary w-full" disabled={request.pending}>
            {request.pending ? "Enviando…" : "Enviar código"}
          </button>
        </form>
      ) : (
        <>
          <form key="reset" {...reset.formProps} className="card mt-6 space-y-4 p-4">
            <input type="hidden" name="email" value={email} />
            <div>
              <label className="label" htmlFor="code">
                Código
              </label>
              <input
                id="code"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                placeholder="000000"
                className="input text-center text-2xl tracking-[0.6em] tabular-nums"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Contraseña nueva
              </label>
              <PasswordInput autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} />
              <p className="mt-1 text-xs text-muted">
                Mínimo {MIN_PASSWORD_LENGTH} caracteres. Se cierran tus otras sesiones.
              </p>
            </div>
            <FormStatus state={reset.state ?? request.state} />
            <button type="submit" className="btn btn-primary w-full" disabled={reset.pending}>
              {reset.pending ? "Guardando…" : "Cambiar contraseña"}
            </button>
            {request.state?.devCode ? (
              <p className="rounded-lg border border-line bg-surface-2 p-2 text-center text-xs text-muted">
                Modo desarrollo: el código es{" "}
                <span className="font-mono text-foreground">{request.state.devCode}</span>
              </p>
            ) : null}
          </form>
          <form {...request.formProps} className="mt-3 space-y-2 text-center">
            <input type="hidden" name="email" value={email} />
            <button type="submit" className="btn btn-ghost w-full" disabled={request.pending}>
              {request.pending ? "Enviando…" : "Enviar otro código"}
            </button>
            {reset.state ? <FormStatus state={request.state} /> : null}
          </form>
        </>
      )}

      <p className="mt-4 text-center text-[13px] text-muted">
        <Link href="/login" className="font-semibold text-accent underline">
          Volver a iniciar sesión
        </Link>
      </p>
    </div>
  );
}
