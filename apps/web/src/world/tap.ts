/**
 * What a tap on the map does. A finger cannot hover, so its first tap on a region selects it and the second one opens it.
 * A tap beside the regions takes the selection back, and without one it zooms out.
 */
export function tapOn(region: number | null, selected: number | null, canLeave: boolean): "select" | "open" | "clear" | "leave" | null {
  if (region !== null) return region === selected ? "open" : "select";
  if (selected !== null) return "clear";
  return canLeave ? "leave" : null;
}
