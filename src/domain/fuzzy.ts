/**
 * Forgiving matching for the way people type Indian food names in Latin script:
 * "chawal/chaval", "sabji/sabzi", "bhindi/bindi", "panner/paneer", "daal/dal"…
 */

const RULES: [RegExp, string][] = [
  [/(\w{3})s$/, '$1'], // plurals
  [/au|ou(?=k)/g, 'o'],
  [/chh/g, 'ch'],
  [/ph/g, 'f'],
  [/([kgtdbj])h/g, '$1'],
  [/sh/g, 's'],
  [/ck/g, 'k'],
  [/q/g, 'k'],
  [/w/g, 'v'],
  [/z/g, 'j'],
  [/ee|ie|ii/g, 'i'],
  [/oo|ou/g, 'u'],
  [/y$/g, 'i'],
  [/(.)\1+/g, '$1'],
];

/** Collapse a word to a rough "sounds like" key. */
export function soundKey(word: string): string {
  return RULES.reduce((w, [re, to]) => w.replace(re, to), word.toLowerCase().replace(/[^a-z0-9]/g, ''));
}

const FILLER = new Set(['ka', 'ki', 'ke', 'di', 'da', 'wala', 'wali', 'vala', 'with', 'and', 'in', 'of', 'the', 'or', 'aur', 'nu', 'no']);

export const soundKeys = (text: string) => text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !FILLER.has(w)).map(soundKey).filter(Boolean);

/** Edit distance (insert, delete, replace, swap neighbours), giving up once it exceeds `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
    }
    if (Math.min(...cur) > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

/** 4 = same word, 3 = start of the word, 1–2 = probable typo, 0 = no match. */
function wordScore(q: string, target: string): number {
  if (q === target) return 4;
  // Very short sound keys ("ghee" -> "gi") start too many unrelated words to count as the same sound
  if (q.length >= 2 && target.startsWith(q)) return q.length >= 4 ? 3 : 2;
  if (q.length < 4) return 0;
  const max = q.length >= 7 ? 2 : 1;
  const d = editDistance(q, target, max);
  if (d <= max) return 3 - d;
  // Typo in a half-typed word: compare with the same-length start of the target
  return q.length >= 5 && target.length > q.length && editDistance(q, target.slice(0, q.length), 1) <= 1 ? 1 : 0;
}

export interface FuzzyMatch {
  score: number;
  /** Every word sounds the same as (the start of) one of the food's words, i.e. a spelling variant, not a typo */
  sameSound: boolean;
  /** Every word in the query was found */
  complete: boolean;
}

export function fuzzyScore(queryKeys: string[], nameKeys: string[], aliasKeys: string[]): FuzzyMatch {
  let score = 0;
  let found = 0;
  let sameSound = queryKeys.length > 0;
  for (const q of queryKeys) {
    const best = Math.max(0, ...nameKeys.map((k) => wordScore(q, k) * 1.25), ...aliasKeys.map((k) => wordScore(q, k)));
    if (best > 0) found++;
    if (best < 3) sameSound = false;
    // The first alias is the food's main other name ("chawal" for plain rice)
    const isMainName = (nameKeys[0] && wordScore(q, nameKeys[0]) >= 3) || (aliasKeys[0] && wordScore(q, aliasKeys[0]) >= 3);
    score += best + (isMainName ? 1.5 : 0);
  }
  const complete = queryKeys.length > 0 && found === queryKeys.length;
  // Prefer foods whose name isn't much longer than what was typed
  return { score: score - nameKeys.length * 0.05, complete, sameSound };
}

/** Replace each misspelt word with the word it most likely meant, taken from the best match. */
export const correctKeys = (queryKeys: string[], targetKeys: string[]) =>
  queryKeys.map((q) => targetKeys.reduce((best, k) => (wordScore(q, k) > wordScore(q, best) ? k : best), targetKeys[0] ?? q));

/**
 * How directly a food answers a query; lower is better. "rice" should give plain rice before Rice Flour, and
 * "dahi" plain curd before Dahi Poha.
 */
export function nameRank(queryKeys: string[], name: string, aliases: string): number {
  const q = queryKeys.join(' ');
  // "Curd / Dahi (whole milk)" is called "curd", "dahi" and "whole milk"
  const isQuery = (part: string) => soundKeys(part).join(' ') === q;
  const [main, inBrackets = ''] = name.split('(');
  if (main.split(/[,/]/).some(isQuery)) return 0;
  if (isQuery(inBrackets)) return 0.5;
  const words = soundKeys(name);
  if (queryKeys.length === 1 && soundKeys(aliases)[0] === q) return 1;
  if (words.join(' ').startsWith(q)) return 2;
  return queryKeys.every((k) => words.some((w) => w.startsWith(k))) ? 3 : 4;
}
