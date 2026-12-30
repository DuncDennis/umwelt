import { useSyncExternalStore } from "react";

const night = () => matchMedia("(prefers-color-scheme: dark)");

function subscribe(listener: () => void) {
  const query = night();
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** Whether the device asks for dark colours. The style sheet asks by itself, but the map is drawn. */
export const useDark = () => useSyncExternalStore(subscribe, () => night().matches);
