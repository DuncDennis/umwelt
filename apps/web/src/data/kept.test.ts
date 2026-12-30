import { createHash } from "node:crypto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { loadKept } from "./kept";

const URL = "./data/CE.json";
const hashOf = (body: string) => createHash("sha256").update(body).digest("hex");
const pathOf = (address: string) => address.split("?")[0];

/** What the server has, and what is on the device by address. */
let served = "[1]";
const device = new Map<string, string>();
const store = {
  match: async (address: string) => (device.has(address) ? new Response(device.get(address)) : undefined),
  put: async (address: string, response: Response) => void device.set(address, await response.text()),
  delete: async (address: string) => {
    for (const key of [...device.keys()]) if (pathOf(key) === pathOf(address)) device.delete(key);
    return true;
  },
};
const loads = vi.fn(async (_address: string) => new Response(served));

beforeEach(() => {
  served = "[1]";
  device.clear();
  loads.mockClear();
  vi.stubGlobal("fetch", loads);
  vi.stubGlobal("caches", { open: async () => store });
});
afterEach(() => vi.unstubAllGlobals());

const stored = () => vi.waitFor(() => expect([...device.values()]).toEqual([served]));

test("a file is loaded once, and again when it has changed", async () => {
  expect(await loadKept(URL, hashOf("[1]"))).toEqual([1]);
  await stored();
  expect(await loadKept(URL, hashOf("[1]"))).toEqual([1]);
  expect(loads).toHaveBeenCalledTimes(1);

  served = "[2]";
  expect(await loadKept(URL, hashOf("[2]"))).toEqual([2]);
  await stored();
  expect(loads).toHaveBeenCalledTimes(2);
});

test("a file from before a release is not kept", async () => {
  expect(await loadKept(URL, hashOf("[2]"))).toEqual([1]);
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(device.size).toBe(0);
});

test("a copy that cannot be read is replaced", async () => {
  device.set(`${URL}?v=${hashOf("[1]")}`, "[1");
  expect(await loadKept(URL, hashOf("[1]"))).toEqual([1]);
  await stored();
});

test("without storage, a file is loaded every time", async () => {
  vi.stubGlobal("caches", undefined);
  expect(await loadKept(URL, hashOf("[1]"))).toEqual([1]);
  expect(await loadKept(URL, hashOf("[1]"))).toEqual([1]);
  expect(loads).toHaveBeenCalledTimes(2);
});
