// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cachedPhoto, clearPhotoCache, forgetPhoto, MAX_PHOTOS, photoCacheKey } from "./photo-cache";

function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>();
  return {
    open: async (name: string) => {
      const entries = stores.get(name) ?? new Map<string, Response>();
      stores.set(name, entries);
      return {
        match: async (key: string) => entries.get(key)?.clone(),
        put: async (key: string, response: Response) => void entries.set(key, response),
        delete: async (key: string) => entries.delete(key),
        keys: async () => [...entries.keys()],
      };
    },
    delete: async (name: string) => stores.delete(name),
    size: () => [...stores.values()].reduce((total, entries) => total + entries.size, 0),
  };
}

let storage: ReturnType<typeof fakeCaches>;
const photo = (text: string) => vi.fn(async () => new Blob([text], { type: "image/jpeg" }));
const stored = () => vi.waitFor(() => expect(storage.size()).toBeGreaterThan(0));

beforeEach(() => {
  storage = fakeCaches();
  vi.stubGlobal("caches", storage);
});
afterEach(() => vi.unstubAllGlobals());

describe("photo cache", () => {
  it("downloads a photo once and then serves the stored copy", async () => {
    const load = photo("first");
    await cachedPhoto(photoCacheKey("a", "thumb"), load);
    await stored();
    const again = await cachedPhoto(photoCacheKey("a", "thumb"), load);
    expect(await again.text()).toBe("first");
    expect(again.type).toBe("image/jpeg");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keeps sizes and owners apart", () => {
    const keys = [photoCacheKey("a", "thumb"), photoCacheKey("a", "full"), photoCacheKey("a", "full", "friend")];
    expect(new Set(keys).size).toBe(3);
  });

  it("drops everything with the session, including a download still running", async () => {
    let finish!: (blob: Blob) => void;
    const running = cachedPhoto(photoCacheKey("a", "full"), () => new Promise<Blob>((resolve) => (finish = resolve)));
    await vi.waitFor(() => expect(finish).toBeDefined());
    await clearPhotoCache();
    finish(new Blob(["old user"]));
    await running;
    await new Promise((resolve) => setTimeout(resolve));
    expect(storage.size()).toBe(0);
  });

  it("forgets a deleted photo", async () => {
    const load = photo("gone");
    await cachedPhoto(photoCacheKey("a", "thumb"), load);
    await stored();
    await forgetPhoto("a");
    await cachedPhoto(photoCacheKey("a", "thumb"), load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("evicts the oldest photos past the limit", async () => {
    for (let index = 0; index <= MAX_PHOTOS; index++) {
      await cachedPhoto(photoCacheKey(String(index), "thumb"), photo("x"));
    }
    await vi.waitFor(() => expect(storage.size()).toBe(MAX_PHOTOS));
  });

  it("still loads photos where the cache is unavailable", async () => {
    vi.stubGlobal("caches", undefined);
    const load = photo("live");
    expect(await (await cachedPhoto(photoCacheKey("a", "thumb"), load)).text()).toBe("live");
  });
});
