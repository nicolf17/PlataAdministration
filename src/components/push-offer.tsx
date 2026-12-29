"use client";

import { useEffect, useState } from "react";

import { Alert } from "@/components/alert";
import { FormDialog } from "@/components/form-dialog";
import { IconBell } from "@/components/icons";
import { notify } from "@/components/notice";
import { enablePush, pushSupported } from "@/lib/push-client";

const OFFERED_KEY = "plata-avisos-ofrecidos";
const OFFER_EVENT = "plata:ofrecer-avisos";

/** Una sola vez por dispositivo, y solo si todavía no respondió al permiso. */
export function offerPush() {
  try {
    if (!pushSupported() || Notification.permission !== "default") return;
    if (localStorage.getItem(OFFERED_KEY)) return;
    localStorage.setItem(OFFERED_KEY, "1");
  } catch {
    return;
  }
  window.dispatchEvent(new Event(OFFER_EVENT));
}

export function PushOffer() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OFFER_EVENT, show);
    return () => window.removeEventListener(OFFER_EVENT, show);
  }, []);

  if (!open) return null;

  async function activate() {
    setBusy(true);
    const result = await enablePush();
    setBusy(false);
    if (!result?.ok) return setError(result?.message ?? null);
    setOpen(false);
    notify(result);
  }

  return (
    <FormDialog open onClose={() => setOpen(false)} label="Activar avisos">
      <div className="p-5 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent">
          <IconBell className="size-7" />
        </span>
        <h2 className="mt-3 text-base font-bold">¿Te recordamos anotar tus gastos?</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
          También te avisamos antes de pagar una tarjeta o si te acercas a un límite. Puedes apagarlos cuando
          quieras en «Más».
        </p>
        {error ? (
          <Alert tone="error" className="mt-3 text-left">
            {error}
          </Alert>
        ) : null}
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn btn-ghost flex-1" disabled={busy} onClick={() => setOpen(false)}>
            {error ? "Cerrar" : "Ahora no"}
          </button>
          {error ? null : (
            <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={() => void activate()}>
              {busy ? "Un momento…" : "Activar avisos"}
            </button>
          )}
        </div>
      </div>
    </FormDialog>
  );
}
