/**
 * Keeps two fingers from enlarging the whole page, on a screen or a trackpad. The map and the large photo zoom by themselves.
 * The style sheet does the same with `touch-action`, and the viewport in index.html for browsers that listen to it.
 * The keys and the menu of the browser still change the size of the page.
 */
export function keepSize() {
  const stop = (event: Event) => event.preventDefault();
  // Only Safari has these. On an iPhone they come with the touches.
  for (const name of ["gesturestart", "gesturechange"]) document.addEventListener(name, stop, { passive: false });
  // Other browsers report two fingers on a trackpad as a wheel with the control key.
  document.addEventListener("wheel", (event) => event.ctrlKey && stop(event), { passive: false });
}
