/**
 * Files that stay on the device until they change. The copies of the browser do not last: GitHub Pages gives every file
 * a new date with each release, so the browser loads all of them again.
 */
const STORE = "data";

/** Null without a safe connection, or where a private window refuses to store. The file is then loaded every time. */
async function openStore(): Promise<Cache | null> {
  try {
    return await caches.open(STORE);
  } catch {
    return null;
  }
}

async function hashOf(body: ArrayBuffer): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", body))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function keep(store: Cache, address: string, hash: string, body: ArrayBuffer) {
  // During a release, the server may still answer with the file from before.
  if ((await hashOf(body)) !== hash) return;
  await store.delete(address, { ignoreSearch: true });
  await store.put(address, new Response(body));
}

/** Reads a JSON file from the device, or loads it if there is no copy with this SHA-256 hash. */
export async function loadKept<T>(url: string, hash: string): Promise<T> {
  // The hash in the address also keeps the browser from answering with a copy of its own from before.
  const address = `${url}?v=${hash}`;
  const store = await openStore();
  try {
    const copy = await store?.match(address);
    if (copy) return (await copy.json()) as T;
  } catch {
    // A copy that cannot be read is replaced.
  }
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const body = await response.arrayBuffer();
  // The game does not wait for this. Without space on the device, the file is loaded again next time.
  if (store) keep(store, address, hash, body).catch(() => {});
  return JSON.parse(new TextDecoder().decode(body)) as T;
}
