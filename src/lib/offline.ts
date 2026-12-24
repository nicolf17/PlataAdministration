/**
 * Movimientos anotados sin internet: quedan en el celular y se envían al volver
 * la conexión. Las claves y la forma de los datos las usa también
 * public/offline.html, que no puede importar este archivo.
 */
const OPTIONS_KEY = "plata-opciones";
const PENDING_KEY = "plata-pendientes";
const CHANGE_EVENT = "plata:pendientes";

/** Lo mínimo para poder anotar: nombres, nunca saldos. Se borra al cerrar sesión. */
export type OfflineOptions = {
  userId: string;
  categories: Array<{ id: string; label: string; type: "INCOME" | "EXPENSE" }>;
  accounts: Array<{ id: string; name: string }>;
  cards: Array<{ id: string; name: string }>;
};

export type PendingMovement = {
  /** Con este id se guarda en la base: reenviarlo no lo duplica. */
  id: string;
  userId: string;
  type: "INCOME" | "EXPENSE";
  /** Tal como se escribió: "12.000". */
  amount: string;
  description: string;
  date: string;
  categoryId: string;
  payer: string;
  /** Por qué el servidor no lo aceptó. */
  error?: string;
};

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

export function saveOfflineOptions(options: OfflineOptions) {
  try {
    localStorage.setItem(OPTIONS_KEY, JSON.stringify(options));
  } catch {
    // Sin espacio o en modo privado: la app sigue, solo que sin modo sin conexión.
  }
}

export function forgetOfflineOptions() {
  try {
    localStorage.removeItem(OPTIONS_KEY);
  } catch {}
}

export function parsePending(raw: string | null, userId: string): PendingMovement[] {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(list)
      ? (list as PendingMovement[]).filter((item) => item?.id && item.userId === userId)
      : [];
  } catch {
    return [];
  }
}

export function rawPending(): string | null {
  try {
    return localStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
}

function writePending(change: (all: PendingMovement[]) => PendingMovement[]) {
  const current = read<PendingMovement[]>(PENDING_KEY);
  localStorage.setItem(PENDING_KEY, JSON.stringify(change(Array.isArray(current) ? current : [])));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function removePending(id: string) {
  if (!rawPending()?.includes(id)) return;
  writePending((all) => all.filter((item) => item.id !== id));
}

export function rejectPending(id: string, error: string) {
  writePending((all) => all.map((item) => (item.id === id ? { ...item, error } : item)));
}

/** Guarda en el celular lo que no se pudo enviar. Devuelve false si no hay dónde. */
export function queueMovement(formData: FormData): boolean {
  const userId = read<OfflineOptions>(OPTIONS_KEY)?.userId;
  const text = (key: string) => String(formData.get(key) ?? "").trim();
  const id = text("clientId");
  if (!userId || !id) return false;
  const item: PendingMovement = {
    id,
    userId,
    type: text("type") === "INCOME" ? "INCOME" : "EXPENSE",
    amount: text("amount"),
    description: text("description"),
    date: text("date"),
    categoryId: text("categoryId"),
    payer: text("payer"),
  };
  try {
    writePending((all) => [...all.filter((other) => other.id !== id), item]);
    return true;
  } catch {
    return false;
  }
}

export function onPendingChange(callback: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}
