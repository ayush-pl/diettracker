/** Hours of the day (0–23) at which to remind, from start to end inclusive, every `every` hours. */
export function reminderHours(start: number, end: number, every: number): number[] {
  if (!(every >= 1) || start < 0 || end > 23 || start > end) return [];
  const out: number[] = [];
  for (let h = start; h <= end; h += every) out.push(h);
  return out;
}
