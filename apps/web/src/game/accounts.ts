import { isSpecies, type Country } from "../data/country";
import type { SavedFind } from "./finds";
import { RECORDS_VERSION, type Player, type Records } from "./inaturalist";

/** A player whose finds are kept on the device. Everything in here can be read again from iNaturalist. */
export interface Account {
  login: string;
  /** Address of the profile picture. */
  icon: string | null;
  /** The profile picture itself as a data address, so that it needs no connection. Null where iNaturalist does not let the page read it. */
  picture: string | null;
  /** Null until the records are read, and after a change of what a copy holds. */
  records: Records | null;
}

/** iNaturalist does not tell upper from lower case. */
export const sameLogin = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The account after a visit to iNaturalist. */
export async function toAccount({ login, icon_url: icon }: Player, records: Records, old: Account | null): Promise<Account> {
  const picture = icon === null ? null : old?.icon === icon && old.picture ? old.picture : await readPicture(icon);
  return { login, icon, picture, records };
}

async function readPicture(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    // The page then shows the picture from its address.
    return null;
  }
}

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
  return fits ? account : { ...account, records: null };
}

/** The only copy of records that earlier versions kept, with finds that do not count any more. */
export interface OldRecords {
  version: 5;
  login: string;
  finds: (SavedFind & { confirmed: boolean; unlisted?: string })[];
  changed: string | null;
  readAt: number;
}

/** Turns that copy into an account. */
export function fromOldRecords(country: Country, old: OldRecords): Account {
  const finds: SavedFind[] = [];
  const others: number[] = [];
  for (const { confirmed, unlisted, ...find } of old.finds) {
    const taxon = country.positionOf.get(find.taxon);
    if (!confirmed || taxon === undefined) continue;
    if (isSpecies(country, taxon)) finds.push(find);
    else if (unlisted !== undefined) others.push(find.observation!);
  }
  return { login: old.login, icon: null, picture: null, records: { version: RECORDS_VERSION, finds, others, changed: old.changed, readAt: old.readAt } };
}
