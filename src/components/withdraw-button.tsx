"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { withdrawCash } from "@/app/actions/accounts";
import { FormStatus } from "@/components/alert";
import { AmountInput } from "@/components/amount-input";
import { FormDialog, FormHeader } from "@/components/form-dialog";
import { notify } from "@/components/notice";
import { useFormAction } from "@/components/use-form-action";
import { formatMoney } from "@/lib/money";

type Account = { id: string; name: string; balanceMinor: number };

/** Sacar plata del cajero: pasa de la cuenta al efectivo sin contarse como gasto. */
export function WithdrawButton({
  accounts,
  today,
  requested,
}: {
  accounts: Account[];
  today: string;
  /** Se llegó con ?retiro=1: la ventana ya sale abierta. */
  requested: boolean;
}) {
  const [opened, setOpened] = useState(false);
  const router = useRouter();

  function close() {
    setOpened(false);
    if (requested) router.replace("/cuentas", { scroll: false });
  }

  return (
    <>
      <button type="button" className="btn btn-soft mt-3 w-full sm:w-auto" onClick={() => setOpened(true)}>
        Retiré efectivo
      </button>
      {opened || requested ? (
        <FormDialog open onClose={close} label="Retiré efectivo" focusName="amount">
          <WithdrawForm accounts={accounts} today={today} onClose={close} />
        </FormDialog>
      ) : null}
    </>
  );
}

function WithdrawForm({ accounts, today, onClose }: { accounts: Account[]; today: string; onClose: () => void }) {
  const { state, pending, formRef, formProps } = useFormAction(withdrawCash, (saved) => {
    notify(saved);
    onClose();
  });
  return (
    <form ref={formRef} {...formProps} className="space-y-3 p-4 sm:p-5">
      <FormHeader title="Retiré efectivo" onClose={onClose} />
      <p className="text-[13px] leading-relaxed text-muted">
        La plata pasa de tu cuenta al efectivo. No cuenta como gasto: anota el gasto cuando la uses.
      </p>
      <div>
        <label className="label" htmlFor="withdraw-amount">¿Cuánto retiraste?</label>
        <AmountInput id="withdraw-amount" name="amount" placeholder="0" required />
      </div>
      <div>
        <label className="label" htmlFor="withdraw-account">¿De qué cuenta?</label>
        <select
          id="withdraw-account"
          name="accountId"
          className="input"
          defaultValue={accounts.length === 1 ? accounts[0].id : ""}
          required
        >
          <option value="">Elegir…</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name} ({formatMoney(account.balanceMinor)})
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="withdraw-date">Fecha</label>
        <input id="withdraw-date" name="date" type="date" defaultValue={today} className="input min-w-0" required />
      </div>
      {state?.ok ? null : <FormStatus state={state} />}
      <button type="submit" className="btn btn-primary min-h-12 w-full text-[15px]" disabled={pending}>
        {pending ? "Guardando…" : "Registrar retiro"}
      </button>
    </form>
  );
}
