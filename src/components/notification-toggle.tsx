"use client";

import { useEffect, useState } from "react";

import { removePushSubscription, savePushSubscription } from "@/app/actions/push";
import { FormStatus } from "@/components/alert";
import { IconBell } from "@/components/icons";
import type { ActionState } from "@/lib/action-utils";
import { PUSH_FAILED, currentSubscription, enablePush } from "@/lib/push-client";

/**
 * Al volver a entrar, este dispositivo sigue suscrito en el navegador pero la
 * sesión es otra: se vuelve a asociar.
 */
export function PushSync() {
  useEffect(() => {
    void currentSubscription()
      .then((subscription) =>
        subscription ? savePushSubscription(subscription.toJSON(), false) : null,
      )
      .catch(() => {
        // Sin conexión: se intenta en la próxima visita.
      });
  }, []);
  return null;
}

export function NotificationToggle() {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<ActionState>(null);

  useEffect(() => {
    void currentSubscription().then((subscription) => setOn(subscription !== null));
  }, []);

  async function disable(): Promise<ActionState> {
    const subscription = await currentSubscription();
    if (subscription) {
      await removePushSubscription(subscription.endpoint);
      await subscription.unsubscribe();
    }
    return { ok: true, message: "Avisos desactivados en este dispositivo." };
  }

  async function toggle() {
    setBusy(true);
    setState(null);
    const result = await (on ? disable().catch(() => PUSH_FAILED) : enablePush());
    if (result?.ok) setOn(!on);
    setState(result);
    setBusy(false);
  }

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={on}
        className={`btn btn-menu ${on ? "btn-soft" : "btn-ghost"}`}
      >
        <IconBell className="size-4 shrink-0" />
        {busy ? "Un momento…" : on ? "Avisos activados" : "Activar avisos"}
      </button>
      <FormStatus state={state} className="mt-2" />
    </div>
  );
}
