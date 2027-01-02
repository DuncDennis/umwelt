import type { Country, PhotoFile } from "../data/country";
import { defaultPhoto } from "../data/defaultPhoto";
import { mayAdapt, photoUrl, sourceOf, type PhotoSize } from "../data/photos";
import { loadPixels, type Pixels } from "../host";
import { hexagon } from "./frame";
import { mistOf } from "./mist";

/** The colour of the group reaches this far from the border towards the middle, with 1 for all the way. */
const GLOW = 0.17;
/** The clear part follows the hexagon and has round corners. A higher number makes them sharper, and 2 would be a circle. */
const SHARP = 8;

/**
 * The smallest version of a photo that is sharp in a square of this many pixels. A square has 75 pixels to each side, a
 * small photo has 240 and a medium one 500 on the long side.
 */
export function photoSizeFor(pixels: number): PhotoSize {
  if (pixels <= 105) return "square";
  return pixels <= 300 ? "small" : "medium";
}

const cache = new Map<string, Promise<Pixels>>();

/**
 * The photo of a species for its icon: the default one of iNaturalist, or the one from our photo file where that may not
 * be adapted or cannot be loaded.
 */
async function find(country: Country, photos: PhotoFile, species: number, size: PhotoSize): Promise<Pixels> {
  const row = species - country.firstSpecies;
  try {
    const photo = await defaultPhoto(country.file.taxa.id[species]!);
    if (photo && mayAdapt(photo)) return await loadPixels(sourceOf(photo.url, size).src, row);
  } catch {
    // The photo file has one for nearly every species.
  }
  const url = photoUrl(country, photos, species);
  if (!url) throw new Error("no photo");
  return loadPixels(sourceOf(url, size).src, row);
}

/** The photo for an icon with this many pixels to each side. Rejects when there is none. */
export function photoOf(country: Country, photos: PhotoFile, species: number, pixels: number): Promise<Pixels> {
  const size = photoSizeFor(pixels);
  const key = `${species}/${size}`;
  if (!cache.has(key)) {
    const loading = find(country, photos, species, size);
    loading.catch(() => cache.delete(key));
    cache.set(key, loading);
  }
  return cache.get(key)!;
}

const smooth = (share: number) => {
  const at = Math.min(1, Math.max(0, share));
  return at * at * (3 - 2 * at);
};

/** How much of the photo shows at a point of a hexagon with corners 1 away from the middle: 1 in the middle, 0 at the border. */
export function clearAt(x: number, y: number, flat: boolean): number {
  let sum = 0;
  for (let axis = 0; axis < 3; axis++) {
    const angle = (Math.PI / 3) * axis + (flat ? Math.PI / 6 : 0);
    sum += Math.abs((x * Math.cos(angle) + y * Math.sin(angle)) / (Math.sqrt(3) / 2)) ** SHARP;
  }
  // 1 in the middle of each side.
  const distance = (sum / (1 + 2 * 0.5 ** SHARP)) ** (1 / SHARP);
  return smooth((1 - distance) / GLOW);
}

/** The slope is so smooth that one mask of this size serves all icons. */
const MASK = 256;
const masks = new Map<boolean, HTMLCanvasElement>();

function maskFor(flat: boolean): HTMLCanvasElement {
  const known = masks.get(flat);
  if (known) return known;
  const mask = document.createElement("canvas");
  mask.width = mask.height = MASK;
  const context = mask.getContext("2d")!;
  const image = context.createImageData(MASK, MASK);
  const at = (pixel: number) => ((pixel + 0.5) / MASK) * 2 - 1;
  for (let y = 0; y < MASK; y++) {
    for (let x = 0; x < MASK; x++) image.data[(y * MASK + x) * 4 + 3] = Math.round(255 * clearAt(at(x), at(y), flat));
  }
  context.putImageData(image, 0, 0);
  masks.set(flat, mask);
  return mask;
}

/**
 * Draws the photo of a species into the middle of an empty canvas. Towards the border it goes over into the colour that
 * the species has on the map. Mist in similar colours lies in front of it until `open` is 1. `seed` makes it differ between species.
 */
export function drawPortrait(canvas: HTMLCanvasElement, photo: Pixels | null, ink: string, radius: number, flat: boolean, open = 1, seed = 0) {
  const context = canvas.getContext("2d")!;
  const [x, y] = [canvas.width / 2, canvas.height / 2];
  if (photo) {
    context.imageSmoothingQuality = "high";
    context.drawImage(photo.image, photo.x, photo.y, photo.size, photo.size, x - radius, y - radius, 2 * radius, 2 * radius);
    // Only what the mask covers stays.
    context.globalCompositeOperation = "destination-in";
    context.drawImage(maskFor(flat), x - radius, y - radius, 2 * radius, 2 * radius);
  }
  // The colour goes behind the photo.
  context.globalCompositeOperation = "destination-over";
  context.beginPath();
  hexagon(context, x, y, radius, flat);
  context.fillStyle = ink;
  context.fill();
  if (open < 1) {
    // Only on the hexagon that is there by now.
    context.globalCompositeOperation = "source-atop";
    context.imageSmoothingQuality = "high";
    context.drawImage(mistOf(ink, seed, open), x - radius, y - radius, 2 * radius, 2 * radius);
  }
  context.globalCompositeOperation = "source-over";
}

/** The portrait of a species for its hexagon on the map, which has a corner at the top. */
export function portraitOf(photo: Pixels, ink: string, radius: number): Promise<ImageBitmap> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil(2 * radius);
  drawPortrait(canvas, photo, ink, radius, false);
  return createImageBitmap(canvas);
}
