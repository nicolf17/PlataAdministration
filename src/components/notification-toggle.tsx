"use client";

import { useEffect, useState } from "react";

import { getPushKey, removePushSubscription, savePushSubscription } from "@/app/actions/push";
import { FormStatus } from "@/components/alert";
import { IconBell } from "@/components/icons";
import type { ActionState } from "@/lib/action-utils";

const supported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!supported() || Notification.permission !== "granted") return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

function decodeKey(key: string): Uint8Array<ArrayBuffer> {
  const text = atob(key.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}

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

  async function enable(): Promise<ActionState> {
    if (!supported()) {
      return {
        ok: false,
        message: /iphone|ipad/i.test(navigator.userAgent)
          ? "En iPhone, primero agrega Plata a la pantalla de inicio y ábrela desde ahí."
          : "Este navegador no permite recibir avisos.",
      };
    }
    // Va primero: el permiso solo se puede pedir justo después del toque.
    if ((await Notification.requestPermission()) !== "granted") {
      return {
        ok: false,
        message: "Los avisos están bloqueados. Permítelos en los ajustes del navegador.",
      };
    }
    await navigator.serviceWorker.register("/sw.js");
    const { pushManager } = await navigator.serviceWorker.ready;
    const subscription = await pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeKey(await getPushKey()),
    });
    const result = await savePushSubscription(subscription.toJSON(), true);
    if (!result?.ok) await subscription.unsubscribe();
    return result;
  }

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
    const result = await (on ? disable() : enable()).catch(() => ({
      ok: false,
      message: "No se pudo. Revisa tu internet y vuelve a intentarlo.",
    }));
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
