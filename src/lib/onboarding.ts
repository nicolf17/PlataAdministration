import { uniqueNames } from "@/lib/rules";

/** Todo movimiento lleva categoría: sin ellas no se podría anotar nada. */
export const MIN_CATEGORIES = 3;

/** Categorías que se van a crear: sin repetidas ni de una sola letra. */
export function chosenCategories(names: string[]): string[] {
  return uniqueNames(names.map((name) => name.slice(0, 30)));
}

export function missingCategories(names: string[]): string | null {
  const missing = MIN_CATEGORIES - names.length;
  if (missing <= 0) return null;
  return `Elige al menos ${MIN_CATEGORIES} categorías: ${missing === 1 ? "te falta 1" : `te faltan ${missing}`}.`;
}
