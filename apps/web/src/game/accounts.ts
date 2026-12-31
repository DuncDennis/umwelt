import { isSpecies, type Country } from "../data/country";
import type { SavedFind } from "./finds";
import { RECORDS_VERSION, type Records } from "./inaturalist";

/** A player whose finds are kept on the device. Everything in here can be read again from iNaturalist. */
export interface Account {
  login: string;
  /** Address of the profile picture. iNaturalist does not let other sites read the picture itself, so it cannot be stored. */
  icon: string | null;
  /** Null until the records are read, and after a change of what a copy holds. */
  records: Records | null;
  /** When iNaturalist last answered in full, in milliseconds. Copies of earlier versions do not have it. */
  syncedAt?: number;
  /** Observation ids of new finds at which the player has not looked yet. */
  unseen?: number[];
  /** Set if some of them came in while another world was open. Their page then shows when this one opens. */
  arrived?: true;
}

const DAY_MS = 24 * 3_600_000;

/** When an account was last synchronised, or null if it never was. Without a note of it, the last full reading is the best guess. */
export const lastSync = ({ syncedAt, records }: Account): number | null => syncedAt ?? records?.readAt ?? null;

/** Whole days that have passed. A clock that was set back counts as none. */
export const daysSince = (then: number, now: number): number => Math.max(0, Math.floor((now - then) / DAY_MS));

/** iNaturalist does not tell upper from lower case. */
export const sameLogin = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const STORE = "accounts";

/** Several thousand finds per account are too much for localStorage. */
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("umwelt", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "login" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

let opened: Promise<IDBDatabase> | undefined;

async function inStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const transaction = (await (opened ??= database())).transaction(STORE, mode);
  const request = work(transaction.objectStore(STORE));
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

/** All accounts on the device. Private windows may refuse to store. The accounts then last until the page closes. */
export const loadAccounts = (): Promise<Account[]> => inStore("readonly", (store) => store.getAll()).catch(() => []);

/** Tells whether it worked. */
export const storeAccount = (account: Account): Promise<boolean> => inStore("readwrite", (store) => store.put(account)).then(() => true, () => false);

export const dropAccount = (login: string): Promise<boolean> => inStore("readwrite", (store) => store.delete(login)).then(() => true, () => false);

/** A copy that this version cannot use is left out. The account stays, and its records are read again. */
export function checked(country: Country, account: Account): Account {
  const { records } = account;
  const fits = records?.version === RECORDS_VERSION && records.finds.every(({ taxon }) => country.positionOf.has(taxon));
  return fits ? account : { login: account.login, icon: account.icon, records: null };
}

/** The only copy of records that earlier versions kept, with finds that do not count any more. */
export interface OldRecords {
  version: 5;
  login: string;
  finds: (SavedFind & { confirmed: boolean; unlisted?: string })[];
  changed: string | null;
  readAt: number;
}

/** Turns that copy into an account. It knows nothing of sounds. Without the time of the last change, the next visit reads everything again. */
export function fromOldRecords(country: Country, old: OldRecords): Account {
  const finds: SavedFind[] = [];
  const others: number[] = [];
  for (const { confirmed, unlisted, ...find } of old.finds) {
    const taxon = country.positionOf.get(find.taxon);
    if (!confirmed || taxon === undefined) continue;
    if (isSpecies(country, taxon)) finds.push(find);
    else if (unlisted !== undefined) others.push(find.observation!);
  }
  return { login: old.login, icon: null, records: { version: RECORDS_VERSION, finds, others, changed: null, readAt: old.readAt } };
}
