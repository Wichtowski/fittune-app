/**
 * Photos are private, so the app caches them itself instead of the service worker: the cache is
 * dropped with the session, and friends' copies are only reachable while a fresh feed lists them.
 * A photo never changes under its id, so a stored copy does not go stale
 */
const CACHE_NAME = "fittune.photos";

export const MAX_PHOTOS = 200;

/** Bumped on clear, so a download that outlives its session is not stored */
let generation = 0;

export const photoCacheKey = (id: string, size: "full" | "thumb", ownerId = "me") =>
  `/photo-cache/${ownerId}/${id}/${size}`;

const open = async () => (typeof caches === "undefined" ? null : caches.open(CACHE_NAME).catch(() => null));

export async function cachedPhoto(key: string, load: () => Promise<Blob>): Promise<Blob> {
  const started = generation;
  const cache = await open();
  const hit = await cache?.match(key).catch(() => undefined);
  if (hit) return hit.blob();
  const blob = await load();
  if (cache && started === generation) void store(cache, key, blob);
  return blob;
}

async function store(cache: Cache, key: string, blob: Blob) {
  try {
    await cache.put(key, new Response(blob, { headers: { "Content-Type": blob.type } }));
    // Keys come back oldest first
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_PHOTOS)).map((old) => cache.delete(old)));
  } catch {
    // Storage is full or unavailable: the photo is simply downloaded again next time
  }
}

/** Removes the stored copies of one of the user's own photos */
export async function forgetPhoto(id: string) {
  const cache = await open();
  await Promise.all([cache?.delete(photoCacheKey(id, "full")), cache?.delete(photoCacheKey(id, "thumb"))]);
}

export async function clearPhotoCache() {
  generation += 1;
  if (typeof caches !== "undefined") await caches.delete(CACHE_NAME).catch(() => false);
}
