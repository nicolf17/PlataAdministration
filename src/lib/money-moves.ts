import { hasWord, normalizeText } from "@/lib/rules";

export type MoneyMove = { kind: "card"; cardId: string | null } | { kind: "cash" };

const any = (text: string, words: string[]) => words.some((word) => hasWord(text, word));

/**
 * Gastos que no lo son: pagar la tarjeta (las compras ya se contaron) y sacar
 * efectivo (la plata sigue siendo tuya). Solo sirve para avisar, no bloquea.
 */
export function detectMoneyMove(
  description: string,
  cards: Array<{ id: string; name: string }>,
  accountCount: number,
): MoneyMove | null {
  const text = normalizeText(description);

  if (
    accountCount > 0 &&
    any(text, ["retiro", "retire", "retirar", "saque", "sacar"]) &&
    (any(text, ["cajero", "efectivo", "plata", "dinero", "banco"]) || !text.includes(" "))
  ) {
    return { kind: "cash" };
  }

  if (cards.length > 0 && any(text, ["pago", "pagar", "pague", "abono", "abone", "abonar"])) {
    // «Almuerzo, pago con tarjeta» sí es un gasto.
    if (/(^| )con (la |mi )?(tarjeta|tc)( |$)/.test(text)) return null;
    const card = cards.find(({ name }) => hasWord(text, normalizeText(name)));
    if (card && text.includes(`con ${normalizeText(card.name)}`)) return null;
    if (card || any(text, ["tarjeta", "tc"])) {
      return { kind: "card", cardId: card?.id ?? (cards.length === 1 ? cards[0].id : null) };
    }
  }
  return null;
}
