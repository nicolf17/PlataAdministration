"use client";

import { useActionState } from "react";

import { payCreditCard } from "@/app/actions/accounts";
import { type ActionState } from "@/lib/action-utils";
import { AmountInput } from "@/components/amount-input";
import { formatMoney } from "@/lib/money";

export function PayCardForm({
  card,
  accounts,
  cashMinor,
  today,
}: {
  card: { id: string; name: string; debtMinor: number };
  accounts: Array<{ id: string; name: string; balanceMinor: number }>;
  cashMinor: number;
  today: string;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(payCreditCard, null);
  const status = state ? (
    <p
      role="status"
      className={`mt-2 text-xs font-medium ${state.ok ? "text-accent" : "text-danger"}`}
    >
      {state.message}
    </p>
  ) : null;

  if (card.debtMinor === 0) return status;

  return (
    <details className="group mt-3">
      <summary className="btn btn-ghost w-full list-none">
        <span className="group-open:hidden">Pagar tarjeta</span>
        <span className="hidden group-open:inline">Cerrar</span>
      </summary>
      <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="cardId" value={card.id} />
        <div className="min-w-0">
          <label className="label" htmlFor={`pay-amount-${card.id}`}>
            ¿Cuánto pagaste?
          </label>
          {/* Viene con la deuda total; la key lo actualiza después de cada abono. */}
          <AmountInput
            key={card.debtMinor}
            id={`pay-amount-${card.id}`}
            name="amount"
            defaultValue={card.debtMinor}
            className="input tabular-nums"
            required
          />
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor={`pay-date-${card.id}`}>
            Fecha
          </label>
          <input
            id={`pay-date-${card.id}`}
            name="date"
            type="date"
            defaultValue={today}
            className="input min-w-0"
            required
          />
        </div>
        <div className="min-w-0 sm:col-span-2">
          <label className="label" htmlFor={`pay-from-${card.id}`}>
            ¿De dónde salió la plata?
          </label>
          <select
            id={`pay-from-${card.id}`}
            name="payer"
            className="input"
            defaultValue=""
            required
          >
            <option value="">Elegir…</option>
            {accounts.map((account) => (
              <option key={account.id} value={`account:${account.id}`}>
                {account.name} ({formatMoney(account.balanceMinor)})
              </option>
            ))}
            <option value="cash">Efectivo ({formatMoney(cashMinor)})</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary sm:col-span-2" disabled={pending}>
          {pending ? "Guardando…" : "Registrar pago"}
        </button>
      </form>
      {status}
    </details>
  );
}
