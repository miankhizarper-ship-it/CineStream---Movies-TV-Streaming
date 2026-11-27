/**
 * Fast Loading System cache for TMDB API responses.
 *
 * Two-tier TTL (in-memory Map + sessionStorage):
 * - FRESH window: served instantly, no network at all (10 minutes)
 * - STALE window: served instantly while the network refreshes in the
 *   background (stale-while-revalidate, up to 24 hours)
 */

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const memoryCache = new Map<string, CacheEntry<any>>();
const FRESH_TTL = 10 * 60 * 1000; // 10 minutes
const STALE_TTL = 24 * 60 * 60 * 1000; // 24 hours

function readEntry<T>(key: string, maxAge: number): CacheEntry<T> | null {
  // Check memory cache first
  const mem = memoryCache.get(key);
  if (mem && Date.now() - mem.timestamp < maxAge) {
    return mem as CacheEntry<T>;
  }

  // Fall back to sessionStorage (survives page reloads within the tab session)
  try {
    const sessionStr = sessionStorage.getItem(`cinestream_cache_${key}`);
    if (sessionStr) {
      const parsed = JSON.parse(sessionStr) as CacheEntry<T>;
      if (Date.now() - parsed.timestamp < maxAge) {
        memoryCache.set(key, parsed);
        return parsed;
      }
    }
  } catch {
    // Ignore storage quota/security errors
  }

  return null;
}

/** Fresh data only (within FRESH_TTL) — guaranteed no network round-trip upstream. */
export function getCachedData<T>(key: string): T | null {
  const entry = readEntry<T>(key, FRESH_TTL);
  return entry ? entry.data : null;
}

/** Expired-but-usable data (within STALE_TTL) — used for stale-while-revalidate. */
export function getStaleCachedData<T>(key: string): T | null {
  const entry = readEntry<T>(key, STALE_TTL);
  return entry ? entry.data : null;
}

export function setCachedData<T>(key: string, data: T, ttl: number = FRESH_TTL): void {
  const entry: CacheEntry<T> = {
    data,
    timestamp: Date.now(),
  };

  memoryCache.set(key, entry);

  try {
    sessionStorage.setItem(`cinestream_cache_${key}`, JSON.stringify(entry));
  } catch {
    // Ignore storage errors
  }
}
