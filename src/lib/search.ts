import { normalizeText } from "@/lib/rules";

/** Resultados que se muestran al buscar en todos los meses. */
export const MAX_RESULTS = 200;

/** Todas las palabras tienen que aparecer: en el texto o, si es un número, en el monto. */
export function matchesSearch(
  row: {
    description: string;
    amountMinor: number;
    categoryName: string | null;
    accountName: string | null;
    cardName: string | null;
  },
  search: string,
): boolean {
  const text = normalizeText(
    [row.description, row.categoryName, row.accountName, row.cardName].filter(Boolean).join(" "),
  );
  return normalizeText(search)
    .split(" ")
    .every((word) => {
      if (text.includes(word)) return true;
      const digits = /^\$?[\d.]+$/.test(word) ? word.replace(/\D/g, "") : "";
      return digits !== "" && String(row.amountMinor).includes(digits);
    });
}
