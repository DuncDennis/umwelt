/**
 * Notes how much of the page the keyboard of a phone covers. The page does not shrink for it, so what scrolls inside the page
 * gets that much more room at its end. Otherwise its last part could not be reached while typing.
 */
export function watchKeyboard() {
  const view = window.visualViewport;
  if (!view) return;
  const { style } = document.documentElement;
  view.addEventListener("resize", () => {
    const covered = Math.round(innerHeight - view.height * view.scale);
    // Less than that is a bar of the browser.
    if (covered > 120) style.setProperty("--keyboard", `${covered}px`);
    else style.removeProperty("--keyboard");
  });
}
