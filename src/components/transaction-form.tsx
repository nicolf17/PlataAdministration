"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";

import { createTransaction, updateTransaction } from "@/app/actions/transactions";
import { type ActionState } from "@/lib/action-utils";
import { AmountInput } from "@/components/amount-input";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { IconPlus } from "@/components/icons";
import { formatAmountInput, parseAmountToMinor } from "@/lib/money";
import { categoryEmoji } from "@/lib/category-emoji";
import { detectCategory } from "@/lib/rules";
import type { TransactionRow } from "@/lib/queries";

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

export function TransactionForm({
  accounts,
  cards,
  categories,
  rules,
  today,
  initialType = "EXPENSE",
  editing = null,
  onSaved,
  onClose,
  onDelete,
}: {
  accounts: AccountOption[];
  cards: CardOption[];
  categories: CategoryOption[];
  rules: Array<{ pattern: string; categoryId: string }>;
  today: string;
  initialType?: TxType;
  editing?: MovementEdit | null;
  onSaved?: (row: TransactionRow, mode: "create" | "update") => void;
  onClose?: () => void;
  onDelete?: (id: string) => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const action = editing ? updateTransaction : createTransaction;
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    null,
  );
  const initialTypeResolved: TxType =
    initialType === "INCOME" ? "INCOME" : "EXPENSE";
  const initialTypeValue: TxType = editing ? editing.type : initialTypeResolved;
  const [type, setType] = useState<TxType>(initialTypeValue);
  const [description, setDescription] = useState(editing?.description ?? "");
  // Lo que la persona eligió a mano; mientras sea null manda la detección.
  const [manualCategory, setManualCategory] = useState(editing?.categoryId ?? null);
  // Ya no se crean transferencias; las que existen se pueden seguir editando.
  const types = TYPES.filter(
    (option) => option.value !== "TRANSFER" || editing?.type === "TRANSFER",
  );
  const formRef = useRef<HTMLFormElement>(null);
  const submitted = useRef<FormData | null>(null);
  const router = useRouter();

  // Después de guardar, el formulario queda listo para otro movimiento.
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state?.ok && !editing) {
      setDescription("");
      setManualCategory(null);
    }
  }

  // Evita reprocesar el mismo resultado del server action en cada re-render.
  const handledState = useRef<ActionState | null>(null);

  useEffect(() => {
    if (!state?.ok) return;
    if (handledState.current === state) return;
    handledState.current = state;

    const fd = submitted.current;
    formRef.current?.reset();
    // Refresca la lista de movimientos de esta pantalla y el dashboard.
    router.refresh();

    // Al editar, el formulario se re-renderiza como lista limpia.
    if (editing) {
      router.replace("/movimientos");
      onSaved?.(
        {
          id: editing.id,
          date: new Date(editing.date),
          type: editing.type,
          amountMinor: editing.amountMinor,
          description: editing.description,
          notes: editing.notes,
          accountName: null,
          transferAccountName: null,
          cardName: null,
          categoryName: null,
          categoryColor: null,
        },
        "update",
      );
      return;
    }

    if (!fd) return;
    const nextType = String(fd.get("type") ?? "EXPENSE") as TxType;
    const amountMinor = parseAmountToMinor(String(fd.get("amount") ?? ""));
    const dateStr = String(fd.get("date") ?? today);
    const categoryId = (String(fd.get("categoryId") ?? "") || null) as string | null;
    const payer = String(fd.get("payer") ?? "");
    const notes = (String(fd.get("notes") ?? "") || null) as string | null;
    const category = categories.find((c) => c.id === categoryId) ?? null;
    const row: TransactionRow = {
      id: `optimistic-${Date.now()}`,
      date: new Date(`${dateStr}T00:00:00Z`),
      type: nextType,
      amountMinor: amountMinor ?? 0,
      description: String(fd.get("description") ?? ""),
      notes,
      accountName:
        payer === "cash"
          ? "Efectivo"
          : (accounts.find((account) => `account:${account.id}` === payer)?.name ??
            null),
      transferAccountName: null,
      cardName: cards.find((card) => `card:${card.id}` === payer)?.name ?? null,
      categoryName: category?.name ?? null,
      categoryColor: category?.color ?? null,
    };
    onSaved?.(row, "create");
  }, [state, router, editing, categories, accounts, cards, today, onSaved]);

  function changeType(next: TxType) {
    if (next === type) return;
    setType(next);
    setManualCategory(null);
  }

  // Sin `action` en el form: React lo vaciaría también cuando el server
  // rechaza el movimiento, y habría que escribir todo de nuevo.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    submitted.current = fd;
    startTransition(() => formAction(fd));
  }

  const visibleCategories = categories.filter(
    (category) => category.type === type,
  );
  const detected =
    type === "TRANSFER" || manualCategory
      ? { category: null, missing: null }
      : detectCategory(description, type, visibleCategories, rules);
  const categoryId = manualCategory ?? detected.category?.id ?? "";

  return (
    <form
      id="nuevo"
      ref={formRef}
      onSubmit={submit}
      className="card scroll-mt-20 p-4 sm:p-5"
    >
      <input type="hidden" name="id" value={editing?.id ?? ""} />
      <input type="hidden" name="type" value={type} />

      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">
          {editing ? "Editar movimiento" : "Nuevo movimiento"}
        </h2>
        {editing ? null : (
          <button
            type="button"
            onClick={onClose}
            className="-my-2 -mr-2 px-2 py-2 text-[13px] font-semibold text-muted hover:text-foreground"
          >
            Cerrar
          </button>
        )}
      </div>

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
        <label className="label" htmlFor="amount">
          Monto
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg font-medium text-muted">
            $
          </span>
          <AmountInput
            id="amount"
            name="amount"
            defaultValue={editing ? formatAmountInput(String(editing.amountMinor)) : undefined}
            placeholder="0"
            enterKeyHint="next"
            className="input pl-8 text-2xl font-semibold tabular-nums"
            required
          />
        </div>
      </div>

      <div className="mt-3">
        <label className="label" htmlFor="description">
          Descripción
        </label>
        <input
          id="description"
          name="description"
          defaultValue={editing?.description ?? ""}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Ej: Uber, gasolina, mercado…"
          maxLength={80}
          enterKeyHint="done"
          className="input"
          required
        />
      </div>

      {/* En el celular van uno debajo del otro: el input de fecha nativo de
          iOS no baja de su ancho intrínseco y en dos columnas se desbordaba. */}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <label className="label" htmlFor="date">
            Fecha
          </label>
          <input
            id="date"
            name="date"
            type="date"
            defaultValue={editing?.date ?? today}
            className="input w-full min-w-0"
            required
          />
        </div>

        {type !== "TRANSFER" ? (
          <div className="min-w-0">
            <label className="label" htmlFor="categoryId">
              Categoría
            </label>
            <select
              id="categoryId"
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
                <Link href="/categorias" className="underline">
                  Crearla
                </Link>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-3">
        <label className="label" htmlFor="payer">
          {type === "TRANSFER"
            ? "Desde"
            : type === "INCOME"
              ? "¿Dónde entró?"
              : "¿Con qué pagaste?"}
        </label>
        <select
          id="payer"
          name="payer"
          className="input"
          key={type}
          defaultValue={editing?.payer ?? ""}
          required
        >
          <option value="">Elegir…</option>
          {/* El efectivo es nativo: siempre está disponible y no se configura. */}
          <option value="cash">Efectivo</option>
          {accounts.length > 0 ? (
            <optgroup label="Débito / Ahorros">
              {accounts.map((account) => (
                <option key={account.id} value={`account:${account.id}`}>
                  {account.name}
                </option>
              ))}
            </optgroup>
          ) : null}
          {type !== "INCOME" && cards.length > 0 ? (
            <optgroup label="Crédito">
              {cards.map((card) => (
                <option key={card.id} value={`card:${card.id}`}>
                  {card.name}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </div>

      {type === "TRANSFER" ? (
        <div className="mt-3">
          <label className="label" htmlFor="destination">
            Hacia
          </label>
          <select
            id="destination"
            name="destination"
            className="input"
            key={type}
            defaultValue={editing?.destination ?? ""}
            required
          >
            <option value="">Elegir…</option>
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
        <button
          type="submit"
          className="btn btn-primary w-full sm:w-auto"
          disabled={pending}
        >
          {editing ? null : <IconPlus className="size-4" />}
          {pending
            ? "Guardando…"
            : editing
              ? "Guardar cambios"
              : "Agregar movimiento"}
        </button>

        <p className="mt-2 text-xs leading-relaxed text-muted">
          {editing
            ? "Guarda los cambios. El saldo se recalcula solo."
            : type === "EXPENSE"
              ? "Efectivo se acumula aparte (sin tope). Con tarjeta queda como deuda."
              : type === "TRANSFER"
                ? "Entre tus cuentas no es gasto. Hacia una tarjeta, es pago de deuda."
                : "Suma al saldo de la cuenta o del efectivo."}
        </p>

        {visibleCategories.length === 0 && type !== "TRANSFER" ? (
          <p className="mt-1 text-xs text-warning">
            No tienes categorías de{" "}
            {type === "EXPENSE" ? "gasto" : "ingreso"}.{" "}
            <Link href="/categorias" className="underline">
              Crear una
            </Link>
          </p>
        ) : null}

        {editing ? (
          <div className="mt-2 flex gap-2">
            <Link href="/movimientos" className="btn btn-ghost flex-1 sm:flex-none">
              Cancelar
            </Link>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="btn flex-1 border-danger/40 text-danger hover:bg-danger/15 sm:flex-none"
            >
              Eliminar
            </button>
            <ConfirmDialog
              open={confirming}
              title={`¿Eliminar "${editing.description}"?`}
              description="No se puede deshacer y tus saldos se recalculan."
              onCancel={() => setConfirming(false)}
              onConfirm={() => {
                setConfirming(false);
                void onDelete?.(editing.id);
              }}
            />
          </div>
        ) : null}

        {state ? (
          <p
            role="status"
            className={`mt-2 text-[12px] font-medium ${
              state.ok ? "text-accent" : "text-danger"
            }`}
          >
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
