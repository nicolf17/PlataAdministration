import { getPushKey, savePushSubscription } from "@/app/actions/push";
import type { ActionState } from "@/lib/action-utils";
import { isApple } from "@/lib/install";

export const pushSupported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported() || Notification.permission !== "granted") return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

function decodeKey(key: string): Uint8Array<ArrayBuffer> {
  const text = atob(key.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}

async function subscribe(): Promise<ActionState> {
  if (!pushSupported()) {
    return {
      ok: false,
      message: isApple()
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

export const PUSH_FAILED: ActionState = {
  ok: false,
  message: "No se pudo. Revisa tu internet y vuelve a intentarlo.",
};

/** Hay que llamarla directo desde el toque del botón. */
export const enablePush = (): Promise<ActionState> => subscribe().catch(() => PUSH_FAILED);
