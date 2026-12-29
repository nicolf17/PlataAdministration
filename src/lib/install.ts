/** Lo que entrega Chrome en Android cuando la app se puede instalar con un toque. */
type InstallPrompt = Event & { prompt: () => Promise<unknown> };

declare global {
  interface Window {
    plataInstall?: InstallPrompt;
  }
}

const READY_EVENT = "plata:instalable";

/** Va en el <head>: el navegador avisa una sola vez, a veces antes de que cargue la app. */
export const INSTALL_SCRIPT = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.plataInstall=e;dispatchEvent(new Event("${READY_EVENT}"))});addEventListener("appinstalled",function(){window.plataInstall=undefined;dispatchEvent(new Event("${READY_EVENT}"))})`;

export const isApple = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  // El iPad se presenta como un Mac, pero con pantalla táctil.
  (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** `none`: ya está instalada o no es un celular. `button`: se instala con un toque. */
export type InstallMode = "none" | "button" | "ios" | "android";

export function installMode(): InstallMode {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "none";
  if (isApple()) return "ios";
  if (!/android/i.test(navigator.userAgent)) return "none";
  return window.plataInstall ? "button" : "android";
}

export function onInstallChange(callback: () => void): () => void {
  window.addEventListener(READY_EVENT, callback);
  return () => window.removeEventListener(READY_EVENT, callback);
}

export async function promptInstall(): Promise<void> {
  const event = window.plataInstall;
  if (!event) return;
  // Solo sirve una vez: si la persona dice que no, quedan los pasos a mano.
  window.plataInstall = undefined;
  await event.prompt().catch(() => {});
  window.dispatchEvent(new Event(READY_EVENT));
}
