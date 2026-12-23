/** Minúsculas, sin tildes y con espacios simples: "  Éxito " coincide con "exito". */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Quita vacíos y repetidos sin mirar mayúsculas ni tildes. */
export function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, string>();
  for (const name of names.map((item) => item.trim())) {
    const key = normalizeText(name);
    if (key.length >= 2 && !seen.has(key)) seen.set(key, name);
  }
  return [...seen.values()];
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

/**
 * Palabras comunes que se reconocen sin crear reglas. `names` son los nombres de
 * categoría donde pueden caer, en orden de preferencia.
 */
const KEYWORDS: Array<{ type: "INCOME" | "EXPENSE"; names: string[]; words: string[] }> = [
  {
    type: "EXPENSE",
    names: ["transporte", "movilidad", "gasolina", "carro", "vehiculo", "moto"],
    words: [
      "uber", "didi", "indrive", "cabify", "yango", "picap", "taxi", "gasolina", "tanqueo",
      "tanqueada", "combustible", "terpel", "primax", "texaco", "peaje", "parqueadero", "parqueo",
      "bus", "buseta", "transmilenio", "sitp", "metro", "pasaje", "soat", "tecnomecanica",
    ],
  },
  {
    type: "EXPENSE",
    names: ["alimentacion", "comida", "mercado", "restaurantes"],
    words: [
      "mercado", "supermercado", "exito", "d1", "ara", "olimpica", "carulla", "jumbo", "rappi",
      "uber eats", "didi food", "restaurante", "almuerzo", "desayuno", "cena", "comida", "domicilio",
      "panaderia", "cafe", "pizza", "hamburguesa", "mcdonalds", "kfc", "pollo", "helado", "empanada",
    ],
  },
  {
    type: "EXPENSE",
    names: ["servicios", "hogar", "casa"],
    words: [
      "luz", "agua", "gas", "energia", "acueducto", "internet", "celular", "recarga", "epm", "enel",
      "codensa", "vanti", "claro", "movistar", "tigo", "wom", "etb",
    ],
  },
  {
    type: "EXPENSE",
    names: ["hogar", "casa", "vivienda", "arriendo"],
    words: ["arriendo", "alquiler", "administracion", "hipoteca", "homecenter", "ferreteria", "mueble", "aseo"],
  },
  {
    type: "EXPENSE",
    names: ["salud"],
    words: ["farmacia", "drogueria", "medicamento", "medicina", "medico", "odontologo", "eps", "examen medico", "gimnasio", "gym"],
  },
  {
    type: "EXPENSE",
    names: ["suscripciones", "entretenimiento"],
    words: ["netflix", "spotify", "disney", "hbo", "max", "youtube", "prime video", "icloud", "suscripcion", "chatgpt"],
  },
  {
    type: "EXPENSE",
    names: ["entretenimiento", "ocio"],
    words: ["cine", "concierto", "fiesta", "bar", "cerveza", "videojuego", "steam", "discoteca"],
  },
  {
    type: "EXPENSE",
    names: ["ropa"],
    words: ["ropa", "zapato", "tenis", "camisa", "camiseta", "pantalon", "zara"],
  },
  {
    type: "EXPENSE",
    names: ["educacion", "estudio"],
    words: ["universidad", "colegio", "matricula", "semestre", "curso", "libro", "icetex"],
  },
  {
    type: "EXPENSE",
    names: ["mascotas"],
    words: ["veterinaria", "veterinario", "concentrado", "perro", "gato"],
  },
  {
    type: "INCOME",
    names: ["salario", "sueldo", "nomina", "trabajo"],
    words: ["salario", "sueldo", "nomina", "quincena", "prima"],
  },
];

/** Palabra completa, con plural opcional: "bus" no aparece en "busqueda". */
export function hasWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}(e?s)?([^a-z0-9]|$)`).test(text);
}

/**
 * Categoría que corresponde a una descripción. Mandan las reglas de la persona,
 * después los nombres de sus categorías y por último las palabras comunes.
 * `missing` avisa que se reconoció el texto pero no existe una categoría para eso.
 */
export function detectCategory<C extends { id: string; name: string }>(
  description: string,
  type: "INCOME" | "EXPENSE",
  /** Solo las categorías de ese tipo. */
  categories: C[],
  rules: Array<{ pattern: string; categoryId: string }>,
): { category: C | null; missing: string | null } {
  const text = normalizeText(description);
  if (!text) return { category: null, missing: null };

  const rule = matchRule(
    description,
    rules.filter((item) => categories.some((category) => category.id === item.categoryId)),
  );
  if (rule) {
    return { category: categories.find(({ id }) => id === rule.categoryId) ?? null, missing: null };
  }

  const named = categories.find(({ name }) => hasWord(text, normalizeText(name)));
  if (named) return { category: named, missing: null };

  let best: { names: string[]; length: number } | null = null;
  for (const group of KEYWORDS) {
    if (group.type !== type) continue;
    for (const word of group.words) {
      if (word.length > (best?.length ?? 0) && hasWord(text, word)) {
        best = { names: group.names, length: word.length };
      }
    }
  }
  if (!best) return { category: null, missing: null };

  for (const name of best.names) {
    const category = categories.find((item) => hasWord(normalizeText(item.name), name));
    if (category) return { category, missing: null };
  }
  return { category: null, missing: best.names[0] };
}
