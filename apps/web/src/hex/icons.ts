import library from "./icons.json";

const taxa: Record<string, string> = library.taxa;
const shapes: Record<string, string> = library.shapes;

/** The drawing for a class or order, or a kingdom that is not in play, for a view box of 512 by 512. Built by icons/build.mjs from our own files. */
export function shapeOf(scientificName: string): string | undefined {
  return shapes[taxa[scientificName]!];
}
