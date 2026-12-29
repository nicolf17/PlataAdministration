"use client";

import { useState } from "react";

import { Alert, FormStatus } from "@/components/alert";
import { AmountInput } from "@/components/amount-input";
import { PageHeader } from "@/components/page-header";
import { useFormAction } from "@/components/use-form-action";
import { formatMoney, parseAmountToMinor } from "@/lib/money";
import { MIN_CATEGORIES, cardProblem, chosenCategories, missingCategories } from "@/lib/onboarding";
import { completarOnboarding } from "./actions";

const CATEGORIES = [
  "Alimentación", "Transporte", "Hogar", "Servicios", "Salud",
  "Entretenimiento", "Ropa", "Educación", "Suscripciones",
];
const TITLES = ["Ingreso", "Categorías de gasto", "Método de pago", "Presupuestos"];

export function OnboardingForm() {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [method, setMethod] = useState("ahorro");
  const [tried, setTried] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const [over, setOver] = useState<{ income: number; total: number } | null>(null);

  const { state, pending, formRef, formProps } = useFormAction(completarOnboarding);

  const names = chosenCategories([...selected, custom]);
  const missing = missingCategories(names);
  const last = step === TITLES.length - 1;
  // Los pasos ocultos siguen montados para que sus valores viajen en el envío.
  const panel = (index: number) => (step === index ? "space-y-4" : "hidden");

  const value = (name: string) => String(new FormData(formRef.current!).get(name) ?? "").trim();

  function next() {
    if (step === 1 && missing) {
      setTried(true);
      return;
    }
    const problem =
      step === 2 && method === "tarjeta" ? cardProblem(value("cupo"), value("diaCorte"), value("diaPago")) : null;
    setCardError(problem);
    if (problem) return;
    checkLimits();
    setStep(step + 1);
  }

  /** Solo avisa: hay quien gasta de lo que ya tenía ahorrado. */
  function checkLimits() {
    const income = parseAmountToMinor(value("ingreso")) ?? 0;
    const total = names.reduce((sum, name) => sum + (parseAmountToMinor(value(`limite:${name}`)) ?? 0), 0);
    setOver(income > 0 && total > income ? { income, total } : null);
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="Bienvenido a Plata"
        description="Cuatro pasos cortos. Lo único obligatorio son las categorías; todo se puede cambiar después."
      />
      <form
        ref={formRef}
        {...formProps}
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
          <p className="text-[13px] leading-relaxed text-muted">
            Cada movimiento lleva una categoría. Elige al menos {MIN_CATEGORIES} para empezar
            {names.length > 0 ? `: llevas ${names.length}` : ""}.
          </p>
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
          {tried && missing ? <Alert tone="error">{missing}</Alert> : null}
        </div>

        <div className={panel(2)}>
          <p className="text-[13px] text-muted">El efectivo ya está incluido.</p>
          <div>
            <label className="label" htmlFor="metodoPago">Método principal</label>
          <select id="metodoPago" name="metodoPago" className="input" value={method} onChange={(e) => { setMethod(e.target.value); setCardError(null); }}>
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
          {method === "ahorro" ? (
            <div>
              <label className="label" htmlFor="saldo">¿Cuánto tienes hoy en esa cuenta? (opcional)</label>
              <AmountInput id="saldo" name="saldo" />
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                El saldo que ves en tu banco, con el ingreso de este mes ya incluido.
              </p>
            </div>
          ) : null}
          {method === "tarjeta" ? (
            <>
              <div>
                <label className="label" htmlFor="cupo">Cupo de la tarjeta</label>
                <AmountInput id="cupo" name="cupo" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { name: "diaCorte", label: "Día de corte", example: "25" },
                  { name: "diaPago", label: "Día de pago", example: "10" },
                ].map(({ name, label, example }) => (
                  <div key={name}>
                    <label className="label" htmlFor={name}>{label}</label>
                    <input
                      id={name}
                      name={name}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={2}
                      placeholder={`Ej: ${example}`}
                      className="input"
                    />
                  </div>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-muted">
                Están en tu extracto. Con ellos te avisamos cuándo pagar.
              </p>
              {cardError ? <Alert tone="error">{cardError}</Alert> : null}
            </>
          ) : null}
        </div>

        <div className={panel(3)} onInput={checkLimits}>
          <p className="text-[13px] text-muted">Opcional: deja en blanco las que no quieras limitar.</p>
          {names.map((name) => (
            <div key={name}>
              <label className="label" htmlFor={`limite:${name}`}>Límite mensual: {name}</label>
              <AmountInput id={`limite:${name}`} name={`limite:${name}`} />
            </div>
          ))}
          {over ? (
            <p
              role="status"
              className="rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-[13px] leading-relaxed text-warning"
            >
              Tus límites suman {formatMoney(over.total)} y este mes ingresaste {formatMoney(over.income)}. Puedes
              dejarlos así o ajustarlos.
            </p>
          ) : null}
        </div>

        <FormStatus state={state} className="mt-4" />

        <div className="mt-6 flex gap-3">
          {step > 0 ? (
            <button type="button" className="btn flex-1" onClick={() => setStep(step - 1)}>
              Atrás
            </button>
          ) : null}
          {last ? (
            <button key="submit" type="submit" className="btn btn-primary flex-1" disabled={pending}>
              {pending ? "Guardando…" : "Finalizar"}
            </button>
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
