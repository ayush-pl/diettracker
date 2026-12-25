const VULGAR: Record<string, string> = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3' };

/** Read an amount the way people write it: "1.5", "1,5", "1/2", "1 1/2", "1½". NaN if it isn't a number. */
export function parseAmount(text: string | undefined): number {
  const t = (text ?? '').replace(/[½¼¾⅓⅔]/g, (ch) => ` ${VULGAR[ch]}`).replace(',', '.').trim();
  const m = /^(?:(\d*\.?\d+|\d+\.)\s+)?(\d+)\s*\/\s*(\d+)$/.exec(t);
  if (m) {
    const v = Number(m[1] ?? 0) + Number(m[2]) / Number(m[3]);
    return Number.isFinite(v) ? v : NaN;
  }
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
}

/** More than this in one entry is a typing mistake. */
export const MAX_ENTRY_GRAMS = 5000;

const NO_PLURAL = new Set(['g', 'ml', 'tsp', 'tbsp', 'small', 'medium', 'large', '2-egg', 'half', 'whole dish']);

/** "2 pieces", "1.5 katoris", "100 g" */
export function amountLabel(quantity: number, unit: string): string {
  const q = String(Math.round(quantity * 100) / 100);
  if (quantity <= 1 || NO_PLURAL.has(unit) || /\s(dry|cooked)$/.test(unit)) return `${q} ${unit}`;
  return `${q} ${unit}${/(s|sh|ch)$/.test(unit) ? 'es' : 's'}`;
}
