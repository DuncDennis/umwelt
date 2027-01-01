/** What the page may load from other sites. A preview without network access swaps this file. */

export const ONLINE = true;

/** A photo whose pixels may be read, as an image and the square of it to use. */
export interface Pixels {
  image: CanvasImageSource;
  x: number;
  y: number;
  size: number;
}

/** `row` counts species in the order of the photo file. */
export async function loadPixels(url: string, _row: number): Promise<Pixels> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url;
  await image.decode();
  const size = Math.min(image.naturalWidth, image.naturalHeight);
  return { image, x: (image.naturalWidth - size) / 2, y: (image.naturalHeight - size) / 2, size };
}

/** What a link to a challenge starts with. */
export const home = () => location.origin + location.pathname;
