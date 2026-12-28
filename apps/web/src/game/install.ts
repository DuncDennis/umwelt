import { useSyncExternalStore } from "react";

/** The browsers whose way to the home screen differs. "inside" is a page opened within another app, such as Instagram. */
export type Browser = "safari27" | "safari26" | "safari" | "chromeIos" | "otherIos" | "insideIos" | "chrome" | "samsung" | "otherAndroid" | "insideAndroid";

/** The browser of a phone or tablet, null on a computer. An iPad calls itself a Mac, but has a touch screen. */
export function browserOf(agent: string, touchPoints: number): Browser | null {
  if (/Android/.test(agent)) {
    if (/; wv\)|FBAN|FBAV|Instagram/.test(agent)) return "insideAndroid";
    if (/SamsungBrowser/.test(agent)) return "samsung";
    return /Chrome\//.test(agent) && !/EdgA|OPR|Firefox/.test(agent) ? "chrome" : "otherAndroid";
  }
  const tablet = /iPad/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1);
  if (!tablet && !/iPhone|iPod/.test(agent)) return null;
  if (/CriOS/.test(agent)) return "chromeIos";
  if (/FxiOS|EdgiOS|OPT|DuckDuckGo|Brave/.test(agent)) return "otherIos";
  if (!/Safari\//.test(agent) || /FBAN|FBAV|Instagram/.test(agent)) return "insideIos";
  // The version of iOS in this line no longer changes, but that of Safari does. The iPad kept its share button.
  const version = Number(/Version\/(\d+)/.exec(agent)?.[1]);
  if (tablet || !(version >= 26)) return "safari";
  return version >= 27 ? "safari27" : "safari26";
}

const installed = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** Where the app can be put on the home screen, or null on a computer and in the installed app. */
export function installBrowser(): Browser | null {
  return installed() ? null : browserOf(navigator.userAgent, navigator.maxTouchPoints);
}

const KEY = "umwelt.install";

/** Whether the steps still have to be shown on their own. */
export function wantsSteps(): boolean {
  try {
    if (localStorage.getItem(KEY)) return false;
  } catch {
    // Without storage they would come back on every visit.
    return false;
  }
  return installBrowser() !== null;
}

export function stepsSeen() {
  try {
    localStorage.setItem(KEY, "seen");
  } catch {
    // They then never show on their own, see above.
  }
}

/** The offer of Chrome and its relatives to install the app at the press of a button. */
interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}

let offer: InstallPrompt | null = null;
const listeners = new Set<() => void>();
function setOffer(next: InstallPrompt | null) {
  offer = next;
  for (const listener of listeners) listener();
}

/** Has to run before the page is drawn, because the offer comes only once. */
export function watchInstall() {
  // On Android the installed app and the browser share their storage.
  if (installed()) stepsSeen();
  addEventListener("beforeinstallprompt", (event) => {
    // A computer keeps its own small button in the address bar.
    if (installBrowser() === null) return;
    event.preventDefault();
    setOffer(event as InstallPrompt);
  });
  addEventListener("appinstalled", () => {
    stepsSeen();
    setOffer(null);
  });
}

/** Opens the question of the browser. It can be asked only once per offer. Null while there is none. */
export function useInstallPrompt(): (() => Promise<unknown>) | null {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => offer,
  );
  return current && (() => {
    setOffer(null);
    return current.prompt();
  });
}
