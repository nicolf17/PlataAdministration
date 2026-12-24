"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { Alert } from "@/components/alert";
import { AmountInput } from "@/components/amount-input";
import { PageHeader } from "@/components/page-header";
import { uniqueNames } from "@/lib/rules";
import { completarOnboarding } from "./actions";

const CATEGORIES = [
  "Alimentación", "Transporte", "Hogar", "Servicios", "Salud",
  "Entretenimiento", "Ropa", "Educación", "Suscripciones",
];
const TITLES = ["Ingreso", "Categorías de gasto", "Método de pago", "Presupuestos"];

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary flex-1" disabled={pending}>
      {pending ? "Guardando…" : "Finalizar"}
    </button>
  );
}

export function OnboardingForm() {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [method, setMethod] = useState("ahorro");
  const [missingLimit, setMissingLimit] = useState(false);
  const limitRef = useRef<HTMLDivElement>(null);

  const names = uniqueNames([...selected, custom]);
  const last = step === TITLES.length - 1;
  // Los pasos ocultos siguen montados para que sus valores viajen en el envío.
  const panel = (index: number) => (step === index ? "space-y-4" : "hidden");

  function next() {
    // Sin cupo la tarjeta no se podía crear y se perdía sin avisar.
    const limit = limitRef.current?.querySelector("input");
    const missing = step === 2 && method === "tarjeta" && !Number(limit?.value.replace(/\D/g, ""));
    setMissingLimit(missing);
    if (!missing) setStep(step + 1);
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="Bienvenido a Plata"
        description="Cuatro pasos cortos. Todo es opcional y puedes cambiarlo después."
      />
      <form
        action={completarOnboarding}
        onKeyDown={(event) => {
          // Enter no debe enviar el asistente antes del último paso.
          if (event.key === "Enter" && !last) event.preventDefault();
        }}
        className="card p-4 sm:p-5"
      >
        <p className="text-xs text-muted">Paso {step + 1} de {TITLES.length}</p>
        <h2 className="mb-4 text-lg font-semibold">{TITLES[step]}</h2>

        <div className={panel(0)}>
          <div>
            <label className="label" htmlFor="ingreso">¿Cuánto ingresaste este mes?</label>
            <AmountInput id="ingreso" name="ingreso" placeholder="Ej: 2.000.000" />
          </div>
        </div>

        <div className={panel(1)}>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((name) => (
              <label key={name} className="cursor-pointer">
                <input
                  type="checkbox"
                  name="categoria"
                  value={name}
                  className="peer sr-only"
                  checked={selected.includes(name)}
                  onChange={(event) =>
                    setSelected((list) =>
                      event.target.checked ? [...list, name] : list.filter((item) => item !== name),
                    )
                  }
                />
                <span className="inline-block rounded-full border border-line px-3 py-2 text-[13px] text-muted peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                  {name}
                </span>
              </label>
            ))}
          </div>
          <div>
            <label className="label" htmlFor="custom">Otra (opcional)</label>
          <input
            id="custom"
            name="categoriaPersonalizada"
            className="input"
            maxLength={30}
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
          />
          </div>
        </div>

        <div className={panel(2)}>
          <p className="text-[13px] text-muted">El efectivo ya está incluido.</p>
          <div>
            <label className="label" htmlFor="metodoPago">Método principal</label>
          <select id="metodoPago" name="metodoPago" className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="ahorro">Cuenta de ahorros / débito</option>
            <option value="tarjeta">Tarjeta de crédito</option>
            <option value="efectivo">Solo efectivo</option>
          </select>
          </div>
          {method !== "efectivo" ? (
            <div>
              <label className="label" htmlFor="nombreMetodo">Nombre (opcional)</label>
              <input id="nombreMetodo" name="nombreMetodo" className="input" maxLength={30} />
            </div>
          ) : null}
          {method === "tarjeta" ? (
            <div ref={limitRef}>
              <label className="label" htmlFor="cupo">Cupo de la tarjeta</label>
              <AmountInput id="cupo" name="cupo" />
              {missingLimit ? (
                <Alert tone="error" className="mt-2">
                  Escribe el cupo para crear la tarjeta, o elige «Solo efectivo».
                </Alert>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className={panel(3)}>
          {names.length === 0 ? (
            <p className="text-[13px] text-muted">No elegiste categorías. Puedes crear presupuestos después.</p>
          ) : (
            names.map((name) => (
              <div key={name}>
                <label className="label" htmlFor={`limite:${name}`}>Límite mensual: {name}</label>
                <AmountInput id={`limite:${name}`} name={`limite:${name}`} />
              </div>
            ))
          )}
        </div>

        <div className="mt-6 flex gap-3">
          {step > 0 ? (
            <button type="button" className="btn flex-1" onClick={() => setStep(step - 1)}>
              Atrás
            </button>
          ) : null}
          {last ? (
            <Submit key="submit" />
          ) : (
            <button key="next" type="button" className="btn btn-primary flex-1" onClick={next}>
              Siguiente
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
