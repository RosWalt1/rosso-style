import {
  SPECIAL_SIZES,
  STANDARD_SIZES,
  type InventoryItem,
  type ProductColor,
  type ShirtSize,
} from "@/types/store";

const ALL_SIZES: readonly ShirtSize[] = [...STANDARD_SIZES, ...SPECIAL_SIZES];

export type CommandOperator = "+" | "-" | "=";

export interface ParsedCommandValid {
  ok: true;
  raw: string;
  operator: CommandOperator;
  amount: number;
  color: ProductColor;
  size: ShirtSize;
  previousStock: number;
  nextStock: number;
  delta: number;
  nextStatus: "available" | "production";
}

export interface ParsedCommandError {
  ok: false;
  raw: string;
  reason: string;
}

export type ParsedCommandResult = ParsedCommandValid | ParsedCommandError;

export interface ConsolidatedInventoryChange {
  colorId: string;
  colorName: string;
  size: ShirtSize;
  stock: number;
  status: "available" | "production";
}

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function matchSizeToken(token: string): ShirtSize | null {
  const upper = token.trim().toUpperCase();
  return (ALL_SIZES as readonly string[]).includes(upper)
    ? (upper as ShirtSize)
    : null;
}

function matchColor(
  query: string,
  colors: ProductColor[]
): { color?: ProductColor; error?: string } {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) {
    return { error: "Falta indicar el color." };
  }

  // 1. Coincidencia exacta
  const exact = colors.filter((c) => normalizeText(c.name) === normalizedQuery);
  if (exact.length === 1) {
    return { color: exact[0] };
  }
  if (exact.length > 1) {
    return {
      error: `Color ambiguo "${query.trim()}" (${exact.map((c) => c.name).join(", ")}).`,
    };
  }

  // 2. Coincidencia parcial por subcadena o todas las palabras del query
  const queryWords = normalizedQuery.split(" ").filter(Boolean);
  const partialMatches = colors.filter((c) => {
    const normName = normalizeText(c.name);
    if (normName.includes(normalizedQuery)) return true;
    const nameWords = normName.split(" ");
    return queryWords.every((qw) =>
      nameWords.some((nw) => nw.startsWith(qw) || nw.includes(qw))
    );
  });

  if (partialMatches.length === 1) {
    return { color: partialMatches[0] };
  }
  if (partialMatches.length > 1) {
    return {
      error: `Color ambiguo "${query.trim()}": coincide con ${partialMatches
        .map((c) => c.name)
        .join(", ")}.`,
    };
  }

  return { error: `Color no reconocido: "${query.trim()}".` };
}

export function parseInventoryCommands(
  input: string,
  colors: ProductColor[],
  inventoryMap: Map<string, InventoryItem>
): {
  results: ParsedCommandResult[];
  validCommands: ParsedCommandValid[];
  errors: ParsedCommandError[];
  consolidatedChanges: ConsolidatedInventoryChange[];
} {
  const segments = input
    .split(/[\r\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Stock acumulado para soportar múltiples comandos sobre la misma variante en un mismo lote
  const runningStock = new Map<string, number>();

  const results: ParsedCommandResult[] = segments.map((raw) => {
    // Detectar operador (+, -, =) y número, permitiendo opcionalmente ir pegado a una talla (ej. +6M)
    const opRegex =
      /(?:^|\s)([+\-=])\s*(\d+)(?=\s|$|(?:5xl|4xl|3xl|xxl|xl|s|m|l)\b)/gi;
    const opMatches = [...raw.matchAll(opRegex)];

    if (opMatches.length === 0) {
      return {
        ok: false,
        raw,
        reason: "Falta operador y cantidad válida (ej. +6, -1 o =10).",
      };
    }
    if (opMatches.length > 1) {
      return {
        ok: false,
        raw,
        reason: "Se detectaron múltiples operadores (+/-/=) en un mismo comando.",
      };
    }

    const opMatch = opMatches[0];
    const operator = opMatch[1] as CommandOperator;
    const amount = parseInt(opMatch[2], 10);

    if (Number.isNaN(amount) || amount < 0) {
      return {
        ok: false,
        raw,
        reason: "Cantidad inválida.",
      };
    }

    // Remover operador+cantidad para analizar talla y color independientemente del orden
    const fullMatchText = opMatch[0];
    const matchIndex = opMatch.index ?? 0;
    const withoutOp = `${raw.slice(0, matchIndex)} ${raw.slice(
      matchIndex + fullMatchText.length
    )}`.trim();

    const tokens = withoutOp.split(/\s+/).filter(Boolean);
    const matchedSizes: ShirtSize[] = [];
    const colorTokens: string[] = [];

    for (const token of tokens) {
      const sz = matchSizeToken(token);
      if (sz) {
        matchedSizes.push(sz);
      } else {
        colorTokens.push(token);
      }
    }

    if (matchedSizes.length === 0) {
      return {
        ok: false,
        raw,
        reason:
          "No se detectó una talla válida (S, M, L, XL, XXL, 3XL, 4XL, 5XL).",
      };
    }
    if (matchedSizes.length > 1) {
      return {
        ok: false,
        raw,
        reason: `Múltiples tallas en un mismo comando (${matchedSizes.join(", ")}).`,
      };
    }

    const size = matchedSizes[0];
    const colorQuery = colorTokens.join(" ");
    const colorMatch = matchColor(colorQuery, colors);

    if (!colorMatch.color) {
      return {
        ok: false,
        raw,
        reason: colorMatch.error ?? "Color no reconocido.",
      };
    }

    const variantKey = `${colorMatch.color.id}:${size}`;
    const existingRow = inventoryMap.get(variantKey);
    const previousStock = runningStock.has(variantKey)
      ? runningStock.get(variantKey)!
      : Number(existingRow?.stock ?? 0);

    let nextStock: number;
    if (operator === "+") {
      nextStock = previousStock + amount;
    } else if (operator === "-") {
      nextStock = Math.max(0, previousStock - amount);
    } else {
      nextStock = Math.max(0, amount);
    }

    runningStock.set(variantKey, nextStock);

    return {
      ok: true,
      raw,
      operator,
      amount,
      color: colorMatch.color,
      size,
      previousStock,
      nextStock,
      delta: nextStock - previousStock,
      nextStatus: nextStock > 0 ? "available" : "production",
    };
  });

  const validCommands = results.filter((r): r is ParsedCommandValid => r.ok);
  const errors = results.filter((r): r is ParsedCommandError => !r.ok);

  const consolidatedMap = new Map<string, ConsolidatedInventoryChange>();
  for (const cmd of validCommands) {
    const key = `${cmd.color.id}:${cmd.size}`;
    consolidatedMap.set(key, {
      colorId: cmd.color.id,
      colorName: cmd.color.name,
      size: cmd.size,
      stock: cmd.nextStock,
      status: cmd.nextStatus,
    });
  }

  return {
    results,
    validCommands,
    errors,
    consolidatedChanges: Array.from(consolidatedMap.values()),
  };
}
