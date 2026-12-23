/** "cash" | "account:abc" | "card:xyz" | "" -> partes */
export function parsePayer(value: string): { accountId?: string; cardId?: string; cash?: boolean } {
  if (value === "cash") return { cash: true };
  if (value.startsWith("account:")) return { accountId: value.slice("account:".length) };
  if (value.startsWith("card:")) return { cardId: value.slice("card:".length) };
  return {};
}
