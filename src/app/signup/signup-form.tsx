"use client";

import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useLayoutEffect, useState } from "react";

import { FormStatus } from "@/components/alert";
import { resendSignupCode, signup, verifySignup } from "@/app/actions/auth";
import { type ActionState } from "@/lib/action-utils";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { PasswordInput } from "@/components/password-input";
import { useFormAction } from "@/components/use-form-action";

type Step = "signup" | "verify" | "resend";

export function SignupForm() {
  // Si el correo ya existe, no hay que volver a escribir todo.
  const {
    state: signupState,
    pending: signupPending,
    formProps: signupProps,
  } = useFormAction(signup);
  const [verifyState, verifyAction, verifyPending] = useActionState<ActionState, FormData>(
    verifySignup,
    null,
  );
  const [resendState, resendAction, resendPending] = useActionState<ActionState, FormData>(
    resendSignupCode,
    null,
  );
  // Qué formulario se envió último: define de dónde sale la alerta, así un
  // mensaje viejo no tapa al nuevo.
  const [lastAction, setLastAction] = useState<Step>("signup");
  const router = useRouter();
  // Next conserva la pantalla al navegar: al salir, la alerta vieja se descarta.
  const [stale, setStale] = useState(false);
  useLayoutEffect(() => () => setStale(true), []);

  const email = verifyState?.email ?? signupState?.email ?? resendState?.email ?? "";
  const showVerify =
    verifyState?.ok ||
    verifyState?.step === "verify" ||
    signupState?.step === "verify" ||
    resendState?.step === "verify";

  // Al confirmar el código: mostramos el aviso y recién después navegamos.
  useEffect(() => {
    if (verifyState?.ok) {
      const t = setTimeout(() => router.push("/"), 1800);
      return () => clearTimeout(t);
    }
  }, [verifyState, router]);

  const activeState =
    lastAction === "resend" ? resendState : lastAction === "verify" ? verifyState : signupState;

  const pending = signupPending || verifyPending || resendPending;
  const current = stale || pending ? null : activeState;
  const status = <FormStatus state={current} />;

  const devCode = activeState?.devCode ?? null;

  function handleSubmit(step: Step) {
    setStale(false);
    setLastAction(step);
  }

  return (
    <div className="mx-auto w-full max-w-md pt-10">
      {!showVerify ? (
        <>
          <h1 className="text-xl font-semibold tracking-tight">Crear cuenta</h1>
          <p className="mt-1 text-sm text-muted">
            Empieza a llevar tus finanzas. Te mandamos un código para confirmar tu correo.
          </p>

          {/* `key` distinta en cada paso: sin ella React reutiliza la casilla del
              correo como la del código, con el correo adentro. */}
          <form
            key="signup"
            action={signupProps.action}
            onSubmit={(event) => {
              handleSubmit("signup");
              signupProps.onSubmit(event);
            }}
            className="card mt-6 space-y-4 p-4"
          >
            <div>
              <label className="label" htmlFor="name">
                Nombre
              </label>
              <input id="name" name="name" type="text" autoComplete="name" required maxLength={40} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <input id="email" name="email" type="email" autoComplete="email" required className="input" />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Contraseña
              </label>
              <PasswordInput autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} />
              <p className="mt-1 text-xs text-muted">Mínimo {MIN_PASSWORD_LENGTH} caracteres.</p>
            </div>

            <label className="flex cursor-pointer items-start gap-3 text-[13px] leading-relaxed text-muted">
              <input type="checkbox" name="privacy" required className="mt-0.5 size-5 shrink-0 accent-accent" />
              <span>
                Soy mayor de edad y autorizo el tratamiento de mis datos según la{" "}
                {/* En otra pestaña: no se pierde lo que ya escribió. */}
                <a href="/privacidad" target="_blank" className="font-semibold text-accent underline">
                  política de privacidad
                </a>
                .
              </span>
            </label>

            {status}
            <button type="submit" className="btn btn-primary w-full" disabled={signupPending}>
              {signupPending ? "Enviando código…" : "Crear cuenta"}
            </button>
          </form>
        </>
      ) : (
        <>
          <h1 className="text-xl font-semibold tracking-tight">Confirma tu correo</h1>
          <p className="mt-1 text-sm text-muted">
            Mandamos un código de 6 dígitos a{" "}
            <span className="font-medium text-foreground">{email}</span>. Vence en 10 minutos.
            Si no lo ves, revisa el correo no deseado (spam).
          </p>

          <form
            key="verify"
            action={verifyAction}
            onSubmit={() => handleSubmit("verify")}
            className="card mt-6 space-y-4 p-4"
          >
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
                required
                autoFocus
                placeholder="000000"
                className="input text-center text-2xl tracking-[0.6em] tabular-nums"
              />
            </div>

            {status}
            <button type="submit" className="btn btn-primary w-full" disabled={verifyPending}>
              {verifyPending ? "Confirmando…" : "Confirmar cuenta"}
            </button>

            {devCode ? (
              <p className="rounded-lg border border-line bg-surface-2 p-2 text-center text-xs text-muted">
                Modo desarrollo: el código es{" "}
                <span className="font-mono text-foreground">{devCode}</span>
              </p>
            ) : null}
          </form>

          <form action={resendAction} onSubmit={() => handleSubmit("resend")} className="mt-3">
            <input type="hidden" name="email" value={email} />
            <button type="submit" className="btn btn-ghost w-full" disabled={resendPending}>
              {resendPending ? "Enviando…" : "Enviar otro código"}
            </button>
          </form>
        </>
      )}

      <p className="mt-4 text-center text-[13px] text-muted">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-semibold text-accent underline">
          Ingresa
        </Link>
      </p>
    </div>
  );
}
