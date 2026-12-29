"use client";

import { FormStatus } from "@/components/alert";
import { payCreditCard } from "@/app/actions/accounts";
import { AmountInput } from "@/components/amount-input";
import { formatMoney } from "@/lib/money";
import { useFormAction } from "@/components/use-form-action";

export function PayCardForm({
  card,
  accounts,
  cashMinor,
  today,
  requested,
}: {
  card: { id: string; name: string; debtMinor: number };
  accounts: Array<{ id: string; name: string; balanceMinor: number }>;
  cashMinor: number;
  today: string;
  /** Se llegó con ?pagar=…: sale abierto. */
  requested: boolean;
}) {
  const { state, pending, formRef, formProps } = useFormAction(payCreditCard);
  const status = <FormStatus state={state} className="mt-3" />;

  if (card.debtMinor === 0) return status;

  return (
    <details className="group mt-3" open={requested || undefined}>
      <summary className="btn btn-soft w-full list-none">
        <span className="group-open:hidden">Pagar tarjeta</span>
        <span className="hidden group-open:inline">Cerrar</span>
      </summary>
      <form ref={formRef} {...formProps} className="mt-3 grid gap-3 sm:grid-cols-2">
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
