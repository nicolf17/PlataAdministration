"use client";

import Link from "@/components/link";
import { useId, useState } from "react";

import { Alert, FormStatus } from "@/components/alert";
import { createTransaction, updateTransaction } from "@/app/actions/transactions";
import { AmountInput } from "@/components/amount-input";
import { ConfirmDialog } from "@/components/confirm-dialog";
import type { MovementDraft } from "@/components/new-movement-button";
import { notify } from "@/components/notice";
import { FormHeader } from "@/components/form-dialog";
import { offerPush } from "@/components/push-offer";
import { PayerOptions } from "@/components/payer-options";
import { useFormAction } from "@/components/use-form-action";
import { IconCopy, IconPlus } from "@/components/icons";
import { todayKey } from "@/lib/dates";
import { categoryEmoji } from "@/lib/category-emoji";
import type { ActionState } from "@/lib/action-utils";
import { queueMovement, removePending } from "@/lib/offline";
import { detectMoneyMove } from "@/lib/money-moves";
import { detectCategory } from "@/lib/rules";

type AccountOption = { id: string; name: string };
type CardOption = { id: string; name: string };
type CategoryOption = {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  parentId: string | null;
  color?: string | null;
};

type MovementEdit = {
  id: string;
  type: TxType;
  amountMinor: number;
  description: string;
  date: string;
  notes: string | null;
  categoryId: string | null;
  payer: string;
  destination: string;
};

type TxType = "EXPENSE" | "INCOME" | "TRANSFER";

// El color distingue de un vistazo qué se está registrando.
const TYPES: Array<{ value: TxType; label: string; active: string }> = [
  { value: "EXPENSE", label: "Gasto", active: "bg-danger/15 text-danger" },
  { value: "INCOME", label: "Ingreso", active: "bg-accent-soft text-accent" },
  { value: "TRANSFER", label: "Transferir", active: "bg-info/15 text-info" },
];

/** Sin internet lo guarda en el celular. El mismo id evita que quede dos veces si sí había llegado. */
async function createOrQueue(prev: ActionState, formData: FormData): Promise<ActionState> {
  const queued = (): ActionState =>
    queueMovement(formData)
      ? { ok: true, message: "Sin internet: quedó en este dispositivo y se envía solo cuando vuelva." }
      : null;
  if (!navigator.onLine) {
    const saved = queued();
    if (saved) return saved;
  }
  try {
    const result = await createTransaction(prev, formData);
    if (result?.ok) removePending(String(formData.get("clientId")));
    return result;
  } catch (error) {
    const saved = error instanceof TypeError ? queued() : null;
    if (saved) return saved;
    throw error;
  }
}

export function TransactionForm({
  accounts,
  cards,
  categories,
  rules,
  draft,
  savedMessage,
  editing = null,
  onSaved,
  onSavedAndNew,
  onRepeat,
  onClose,
  onDelete,
}: {
  accounts: AccountOption[];
  cards: CardOption[];
  categories: CategoryOption[];
  rules: Array<{ pattern: string; categoryId: string }>;
  /** Valores con los que arranca uno nuevo. */
  draft?: MovementDraft;
  /** Confirma el anterior cuando se registran varios seguidos. */
  savedMessage?: string;
  editing?: MovementEdit | null;
  onSaved: () => void;
  onSavedAndNew?: (draft: MovementDraft, message: string) => void;
  onRepeat?: (draft: MovementDraft) => void;
  onClose: () => void;
  onDelete?: (id: string) => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const action = editing ? updateTransaction : createOrQueue;
  const { state, pending, formRef, formProps } = useFormAction(action, (saved, sent) => {
    if (sent.has("another") && onSavedAndNew) {
      // Al anotar varios seguidos suelen ser del mismo día y tipo.
      const type = sent.get("type") === "INCOME" ? "INCOME" : "EXPENSE";
      onSavedAndNew({ type, date: String(sent.get("date")) }, saved.message);
      return;
    }
    notify(editing || !navigator.onLine ? saved : { ...saved, then: offerPush });
    onSaved();
  });
  const initial = editing ?? draft;
  const uid = useId();
  const [clientId] = useState(() => (editing ? "" : (draft?.clientId ?? crypto.randomUUID())));
  const [type, setType] = useState<TxType>(initial?.type ?? "EXPENSE");
  const [description, setDescription] = useState(initial?.description ?? "");
  // Lo que la persona eligió a mano; mientras sea null manda la detección.
  const [manualCategory, setManualCategory] = useState(initial?.categoryId ?? null);
  // Ya no se crean transferencias; las que existen se pueden seguir editando.
  const types = TYPES.filter(
    (option) => option.value !== "TRANSFER" || editing?.type === "TRANSFER",
  );

  function changeType(next: TxType) {
    if (next === type) return;
    setType(next);
    setManualCategory(null);
  }

  const visibleCategories = categories.filter(
    (category) => category.type === type,
  );
  const detected =
    type === "TRANSFER" || manualCategory
      ? { category: null, missing: null }
      : detectCategory(description, type, visibleCategories, rules);
  const move = type === "EXPENSE" ? detectMoneyMove(description, cards, accounts.length) : null;
  const categoryId = manualCategory ?? detected.category?.id ?? "";

  return (
    <form
      ref={formRef}
      {...formProps}
      className="p-4 sm:p-5"
    >
      <input type="hidden" name="id" value={editing?.id ?? ""} />
      <input type="hidden" name="type" value={type} />
      {editing ? null : <input type="hidden" name="clientId" value={clientId} />}

      <FormHeader title={editing ? "Editar movimiento" : "Nuevo movimiento"} onClose={onClose} />

      {savedMessage ? (
        <Alert tone="success" className="mb-3">
          {savedMessage} Agrega el siguiente.
        </Alert>
      ) : null}

      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl border border-line bg-inset p-1">
        {types.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={type === option.value}
            onClick={() => changeType(option.value)}
            className={`rounded-lg py-2.5 text-[13px] font-semibold transition-colors ${
              type === option.value
                ? option.active
                : "text-muted hover:text-foreground"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="mt-3">
        <label className="label" htmlFor={`${uid}-amount`}>
          Monto
        </label>
        <AmountInput
          id={`${uid}-amount`}
          name="amount"
          defaultValue={initial?.amountMinor}
          // El siguiente formulario (varios seguidos) arranca en el monto.
          autoFocus={savedMessage !== undefined}
          placeholder="0"
          enterKeyHint="next"
          className="text-xl font-semibold"
          required
        />
      </div>

      <div className="mt-3">
        <label className="label" htmlFor={`${uid}-description`}>
          Descripción
        </label>
        <input
          id={`${uid}-description`}
          name="description"
          defaultValue={initial?.description ?? ""}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Ej: Uber, gasolina, mercado…"
          maxLength={80}
          enterKeyHint="done"
          className="input"
          required
        />
        {move ? (
          <div className="mt-2 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-[13px] leading-relaxed text-warning">
            {move.kind === "card"
              ? "¿Es el pago de tu tarjeta? Si ya anotaste las compras, como gasto se contarían dos veces."
              : "¿Sacaste plata del cajero? No es un gasto: sigue siendo tuya, ahora en efectivo."}
            <Link
              href={
                move.kind === "cash"
                  ? "/cuentas?retiro=1"
                  : move.cardId
                    ? `/cuentas?pagar=${move.cardId}#tarjeta-${move.cardId}`
                    : "/cuentas#credito"
              }
              onClick={onClose}
              className="flex min-h-11 items-center font-semibold underline"
            >
              {move.kind === "card" ? "Ir a «Pagar tarjeta»" : "Usar «Retiré efectivo»"}
            </Link>
          </div>
        ) : null}
      </div>

      {/* En el celular van uno debajo del otro: el input de fecha nativo de
          iOS no baja de su ancho intrínseco y en dos columnas se desbordaba. */}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <label className="label" htmlFor={`${uid}-date`}>
            Fecha
          </label>
          <input
            id={`${uid}-date`}
            name="date"
            type="date"
            defaultValue={initial?.date ?? todayKey()}
            className="input w-full min-w-0"
            required
          />
        </div>

        {type !== "TRANSFER" ? (
          <div className="min-w-0">
            <label className="label" htmlFor={`${uid}-categoryId`}>
              Categoría
            </label>
            <select
              id={`${uid}-categoryId`}
              name="categoryId"
              className="input w-full min-w-0 truncate"
              value={categoryId}
              onChange={(event) => setManualCategory(event.target.value || null)}
              required
            >
              <option value="">Elegir…</option>
              {visibleCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {categoryEmoji(category.name)} {category.name}
                </option>
              ))}
            </select>
            {detected.category ? (
              <p className="mt-1 text-xs text-accent">Detectada por la descripción.</p>
            ) : detected.missing && visibleCategories.length > 0 ? (
              <p className="mt-1 text-xs text-warning">
                Parece de «{detected.missing}», pero no tienes esa categoría.{" "}
                <Link href="/categorias" onClick={onClose} className="underline">
                  Crearla
                </Link>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-3">
        <label className="label" htmlFor={`${uid}-payer`}>
          {type === "TRANSFER"
            ? "Desde"
            : type === "INCOME"
              ? "¿Dónde entró?"
              : "¿Con qué pagaste?"}
        </label>
        <select
          id={`${uid}-payer`}
          name="payer"
          className="input"
          key={type}
          defaultValue={initial?.payer ?? ""}
          required
        >
          <PayerOptions accounts={accounts} cards={type === "INCOME" ? [] : cards} />
        </select>
      </div>

      {type === "TRANSFER" ? (
        <div className="mt-3">
          <label className="label" htmlFor={`${uid}-destination`}>
            Hacia
          </label>
          <select
            id={`${uid}-destination`}
            name="destination"
            className="input"
            key={type}
            defaultValue={editing?.destination ?? ""}
            required
          >
            <option value="">Elegir…</option>
            <option value="cash">Efectivo</option>
            <optgroup label="Débito / Ahorros">
              {accounts.map((account) => (
                <option key={account.id} value={`account:${account.id}`}>
                  {account.name}
                </option>
              ))}
            </optgroup>
            {cards.length > 0 ? (
              <optgroup label="Pago de tarjeta">
                {cards.map((card) => (
                  <option key={card.id} value={`card:${card.id}`}>
                    {card.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </div>
      ) : null}

      <div className="mt-4">
        {/* Arriba del botón: abajo lo tapaba la barra del celular. */}
        {state?.ok ? null : <FormStatus state={state} className="mb-3" />}
        <button
          type="submit"
          className="btn btn-primary min-h-12 w-full text-[15px]"
          disabled={pending}
        >
          {editing ? null : <IconPlus className="size-4" />}
          {pending
            ? "Guardando…"
            : editing
              ? "Guardar cambios"
              : "Agregar movimiento"}
        </button>
        {editing ? null : (
          <button
            type="submit"
            name="another"
            value="1"
            className="btn btn-soft mt-2 w-full"
            disabled={pending}
          >
            Guardar y agregar otro
          </button>
        )}
        {editing && editing.type !== "TRANSFER" && onRepeat ? (
          <button
            type="button"
            onClick={() =>
              onRepeat({
                type: editing.type === "INCOME" ? "INCOME" : "EXPENSE",
                amountMinor: editing.amountMinor,
                description: editing.description,
                categoryId: editing.categoryId,
                payer: editing.payer,
              })
            }
            className="btn btn-soft mt-2 w-full"
          >
            <IconCopy className="size-4" />
            Repetir con fecha de hoy
          </button>
        ) : null}

        <p className="mt-2 text-xs leading-relaxed text-muted">
          {editing
            ? "Guarda los cambios. El saldo se recalcula solo."
            : type === "EXPENSE"
              ? "Efectivo se acumula aparte (sin tope). Con tarjeta queda como deuda."
              : type === "TRANSFER"
                ? "Entre tus cuentas o al efectivo no es gasto. Hacia una tarjeta, es pago de deuda."
                : "Suma al saldo de la cuenta o del efectivo."}
        </p>

        {visibleCategories.length === 0 && type !== "TRANSFER" ? (
          <p className="mt-1 text-xs text-warning">
            No tienes categorías de{" "}
            {type === "EXPENSE" ? "gasto" : "ingreso"}.{" "}
            <Link href="/categorias" onClick={onClose} className="underline">
              Crear una
            </Link>
          </p>
        ) : null}

        {editing ? (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="btn w-full border-danger/40 text-danger hover:bg-danger/15"
            >
              Eliminar
            </button>
            <ConfirmDialog
              open={confirming}
              title={`¿Eliminar "${editing.description}"?`}
              description="Tus saldos se recalculan."
              onCancel={() => setConfirming(false)}
              onConfirm={() => {
                setConfirming(false);
                void onDelete?.(editing.id);
              }}
            />
          </div>
        ) : null}
      </div>
    </form>
  );
}
