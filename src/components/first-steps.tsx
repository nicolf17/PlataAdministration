"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";

import { Alert } from "@/components/alert";
import { IconCheck } from "@/components/icons";
import { InstallApp, useInstallMode } from "@/components/install-app";
import Link from "@/components/link";
import { openNewMovement } from "@/components/new-movement-button";
import { notify } from "@/components/notice";
import { enablePush, pushSupported } from "@/lib/push-client";

const HIDDEN_KEY = "plata-primeros-pasos";
const HIDE_EVENT = "plata:primeros-pasos";

function isHidden(userId: string): boolean {
  try {
    return localStorage.getItem(HIDDEN_KEY) === userId;
  } catch {
    return false;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(HIDE_EVENT, callback);
  return () => window.removeEventListener(HIDE_EVENT, callback);
}

/** Qué hacer primero, para quien acaba de llegar. Se va al completarla o al ocultarla. */
export function FirstSteps({
  userId,
  hasExpense,
  hasBudget,
  hasPush,
}: {
  userId: string;
  hasExpense: boolean;
  hasBudget: boolean;
  hasPush: boolean;
}) {
  const router = useRouter();
  const install = useInstallMode();
  // En el servidor no se sabe si la ocultó: aparece recién en el navegador.
  const hidden = useSyncExternalStore(subscribe, () => isHidden(userId), () => true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (hidden) return null;
  const pushBlocked = install === "ios" && !pushSupported();

  async function activate() {
    setBusy(true);
    setError(null);
    const result = await enablePush();
    if (result?.ok) {
      notify(result);
      router.refresh();
    } else {
      setError(result?.message ?? null);
    }
    setBusy(false);
  }

  function hide() {
    try {
      localStorage.setItem(HIDDEN_KEY, userId);
    } catch {}
    window.dispatchEvent(new Event(HIDE_EVENT));
  }

  const button = "btn btn-soft min-h-10 px-3 py-1.5 text-xs";
  const steps: Array<{ title: string; text: string; done: boolean; action: ReactNode }> = [
    {
      title: "Anota tu primer gasto",
      text: "Monto, descripción y con qué pagaste.",
      done: hasExpense,
      action: (
        <Link
          href="/movimientos#nuevo"
          className={button}
          onClick={(event) => {
            if (openNewMovement({ type: "EXPENSE" })) event.preventDefault();
          }}
        >
          Anotar un gasto
        </Link>
      ),
    },
    {
      title: "Ponle un límite a una categoría",
      text: "Te avisamos si te acercas o te pasas.",
      done: hasBudget,
      action: (
        <Link href="/presupuestos" className={button}>
          Poner un límite
        </Link>
      ),
    },
    ...(install === "none"
      ? []
      : [
          {
            title: "Instala Plata en tu celular",
            text: "Queda con su ícono, como cualquier app.",
            done: false,
            action: <InstallApp className={button} />,
          },
        ]),
    {
      title: "Activa los avisos",
      text: pushBlocked
        ? "En iPhone, primero instala Plata y ábrela desde su ícono."
        : "Te recordamos anotar y pagar tus tarjetas.",
      done: hasPush,
      action: pushBlocked ? null : (
        <button type="button" className={button} disabled={busy} onClick={() => void activate()}>
          {busy ? "Un momento…" : "Activar avisos"}
        </button>
      ),
    },
  ];
  const done = steps.filter((step) => step.done).length;
  if (done === steps.length) return null;

  return (
    <section className="card mb-4 border-accent/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold tracking-tight">Primeros pasos</h2>
          <p className="mt-0.5 text-xs text-muted">
            {done} de {steps.length} listos
          </p>
        </div>
        <button
          type="button"
          onClick={hide}
          className="-my-2 -mr-3 min-h-11 shrink-0 px-3 text-[13px] font-semibold text-muted hover:text-foreground"
        >
          Ocultar
        </button>
      </div>
      <ol className="mt-2 divide-y divide-line/60">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3 py-3 last:pb-0">
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                step.done ? "bg-accent text-on-accent" : "border border-line text-muted"
              }`}
            >
              {step.done ? <IconCheck className="size-4" /> : index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-[13px] font-semibold ${step.done ? "text-muted line-through" : ""}`}>
                {step.title}
                {step.done ? <span className="sr-only"> (listo)</span> : null}
              </p>
              {step.done ? null : (
                <>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{step.text}</p>
                  {step.action ? <div className="mt-2">{step.action}</div> : null}
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      {error ? (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      ) : null}
      <Link href="/guia" className="mt-2 inline-flex min-h-11 items-center text-xs font-semibold text-info hover:underline">
        ¿Dudas? Ver la guía
      </Link>
    </section>
  );
}
