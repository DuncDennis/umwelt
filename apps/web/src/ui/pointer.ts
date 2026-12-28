/**
 * Notes on the page whether a finger or mouse was used last, or the keys. The frame around the focus is only for the keys.
 * Browsers decide that on their own too, but Safari on the iPhone also draws the frame when a tap opens a panel.
 */
export function watchPointer() {
  const { dataset } = document.documentElement;
  addEventListener("pointerdown", () => (dataset.by = "pointer"), true);
  addEventListener("keydown", () => delete dataset.by, true);
}
