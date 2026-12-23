/** Minúsculas, sin tildes y con espacios simples: "  Éxito " coincide con "exito". */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Regla cuyo texto aparece en la descripción. Gana la más larga: "uber eats" antes que "uber". */
export function matchRule<T extends { pattern: string }>(
  description: string,
  rules: T[],
): T | null {
  const text = normalizeText(description);
  let best: T | null = null;
  for (const rule of rules) {
    if (!text.includes(rule.pattern)) continue;
    if (!best || rule.pattern.length > best.pattern.length) best = rule;
  }
  return best;
}
