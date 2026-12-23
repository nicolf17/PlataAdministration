"use client";

import { useEffect, useState } from "react";

import { undoTransaction } from "@/app/actions/transactions";
import { Toast, type ToastTone } from "@/components/toast";
import type { Undo } from "@/lib/undo";

const NOTICE_EVENT = "plata:aviso";

type Notice = { message: string; tone?: ToastTone; undo?: Undo | null };

/** Muestra un aviso arriba, desde cualquier parte. Con `undo` ofrece «Deshacer». */
export function notify(notice: Notice) {
  window.dispatchEvent(new CustomEvent<Notice>(NOTICE_EVENT, { detail: notice }));
}

/** Vive en el Shell: el aviso sobrevive al cierre de la pantalla que lo pidió. */
export function NoticeHost() {
  const [current, setCurrent] = useState<(Notice & { key: number }) | null>(null);

  useEffect(() => {
    let key = 0;
    const show = (event: Event) => {
      setCurrent({ ...(event as CustomEvent<Notice>).detail, key: ++key });
    };
    window.addEventListener(NOTICE_EVENT, show);
    return () => window.removeEventListener(NOTICE_EVENT, show);
  }, []);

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
      duration={undo ? 7000 : undefined}
      action={undo ? { label: "Deshacer", onClick: () => void runUndo(undo) } : undefined}
      onClose={() => setCurrent(null)}
    />
  );
}
