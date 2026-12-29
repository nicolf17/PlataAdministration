"use client";

import { useEffect, useState } from "react";

import { undoTransaction } from "@/app/actions/transactions";
import { Toast } from "@/components/toast";
import { listenNotices, notify, type Notice } from "@/lib/notify";
import type { Undo } from "@/lib/undo";

export { notify };

/** Vive en el Shell: el aviso sobrevive al cierre de la pantalla que lo pidió. */
export function NoticeHost() {
  const [current, setCurrent] = useState<(Notice & { key: number }) | null>(null);

  useEffect(
    () =>
      listenNotices((notice) =>
        setCurrent((previous) => ({ ...notice, key: (previous?.key ?? 0) + 1 })),
      ),
    [],
  );

  if (!current) return null;
  const { undo } = current;

  async function runUndo(target: Undo) {
    setCurrent(null);
    const result = await undoTransaction(target).catch(() => null);
    notify({
      message: result?.message ?? "No se pudo deshacer. Revisa tu internet.",
      tone: result?.ok ? "success" : "error",
    });
  }

  return (
    <Toast
      key={current.key}
      message={current.message}
      tone={current.tone}
      action={undo ? { label: "Deshacer", onClick: () => void runUndo(undo) } : undefined}
      onClose={() => {
        setCurrent(null);
        current.then?.();
      }}
    />
  );
}

const announced = new Set<string>();

/**
 * Aviso que llega con la pantalla (?ingreso=1, ?salida=1). `id` cambia en cada
 * carga: al volver atrás a una pantalla guardada no se repite. Tampoco al
 * recargar, porque la dirección queda limpia.
 */
export function Announce({ id, message }: { id: string; message: string }) {
  useEffect(() => {
    if (announced.has(id)) return;
    announced.add(id);
    notify({ message });
    window.history.replaceState(null, "", window.location.pathname);
  }, [id, message]);
  return null;
}
