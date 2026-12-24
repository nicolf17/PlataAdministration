"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { createTransaction } from "@/app/actions/transactions";
import { IconAlert, IconTrash } from "@/components/icons";
import { openNewMovement } from "@/components/new-movement-button";
import { notify } from "@/components/notice";
import { formatMoney, parseAmountToMinor } from "@/lib/money";
import {
  forgetOfflineOptions,
  onPendingChange,
  parsePending,
  rawPending,
  rejectPending,
  removePending,
} from "@/lib/offline";

let sending = false;

/** Envía de a uno. Si se corta la conexión, lo que falte queda para la próxima. */
async function sendPending(userId: string) {
  if (sending || !navigator.onLine) return;
  sending = true;
  let sent = 0;
  try {
    for (const { id, error, ...item } of parsePending(rawPending(), userId)) {
      if (error) continue;
      const formData = new FormData();
      formData.set("clientId", id);
      for (const [key, value] of Object.entries(item)) formData.set(key, value);
      const result = await createTransaction(null, formData);
      if (!result) break;
      if (result.ok) {
        removePending(id);
        sent += 1;
      } else {
        rejectPending(id, result.message);
      }
    }
  } catch {
    // Sin internet otra vez, o demasiado seguido: se reintenta después.
  } finally {
    sending = false;
  }
  if (sent > 0) {
    notify({
      message:
        sent === 1
          ? "Se envió el movimiento que tenías pendiente."
          : `Se enviaron ${sent} movimientos que tenías pendientes.`,
    });
  }
}

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

/** Lo anotado sin internet. Con conexión solo se ve lo que el servidor no aceptó. */
export function PendingMovements({ userId }: { userId: string }) {
  const raw = useSyncExternalStore(onPendingChange, rawPending, () => null);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [removing, setRemoving] = useState<string | null>(null);
  const pending = useMemo(() => parsePending(raw, userId), [raw, userId]);
  const waiting = pending.some((item) => !item.error);

  useEffect(() => {
    if (!waiting || !online) return;
    const send = () => void sendPending(userId);
    const onVisible = () => {
      if (document.visibilityState === "visible") send();
    };
    send();
    // El celular puede decir que hay internet cuando todavía no llega nada.
    const retry = setInterval(send, 30_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(retry);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [waiting, online, userId]);

  const visible = online ? pending.filter((item) => item.error) : pending;
  if (visible.length === 0) return null;

  return (
    <section className="card mb-4 border-warning/40 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <IconAlert className="size-4 shrink-0 text-warning" />
        {online ? "Estos movimientos no se pudieron guardar" : "Guardados en este dispositivo"}
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        {online
          ? "Revísalos y vuelve a guardarlos."
          : "Se envían solos cuando vuelva el internet. Tus saldos todavía no los cuentan."}
      </p>
      <ul className="mt-2 divide-y divide-line/60">
        {visible.map((item) => (
          <li key={item.id} className="flex items-center gap-2 py-2.5 last:pb-0">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{item.description}</p>
              <p className="text-xs text-muted">
                {item.type === "INCOME" ? "+" : "−"}
                {formatMoney(parseAmountToMinor(item.amount) ?? 0)}
                {item.error ? <span className="text-danger"> · {item.error}</span> : null}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() =>
                openNewMovement({
                  clientId: item.id,
                  type: item.type,
                  amountMinor: parseAmountToMinor(item.amount) ?? undefined,
                  description: item.description,
                  date: item.date,
                  categoryId: item.categoryId,
                  payer: item.payer,
                })
              }
            >
              Revisar
            </button>
            {removing === item.id ? (
              <button
                type="button"
                className="btn border-danger/40 text-danger hover:bg-danger/15"
                onClick={() => removePending(item.id)}
              >
                Eliminar
              </button>
            ) : (
              <button
                type="button"
                aria-label={`Eliminar ${item.description}`}
                className="icon-btn icon-btn-delete"
                onClick={() => setRemoving(item.id)}
              >
                <IconTrash className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Sin sesión no quedan en el dispositivo los nombres de cuentas y categorías. */
export function ForgetOffline() {
  useEffect(forgetOfflineOptions, []);
  return null;
}
