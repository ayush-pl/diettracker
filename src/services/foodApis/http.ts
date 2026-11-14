/** fetch JSON with a timeout. Throws a readable Error on network/HTTP failures. */
export async function fetchJson<T>(url: string, init: RequestInit = {}, timeoutMs = 10000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (res.status === 429) throw new Error('Too many requests — try again in a minute.');
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    return (await res.json()) as T;
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('Request timed out — check your connection.');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** Generic, non-identifying client name (Open Food Facts asks apps to send one). */
export const USER_AGENT = 'DietTracker/0.2 (personal nutrition tracker; React Native)';
