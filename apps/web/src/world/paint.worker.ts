import type { Tile } from "../hex/tiles";
import { paint, type Land, type Sketch } from "./paint";

export type Order = { land: Land } | { picture: string; tiles: Tile[] } | { id: number; sketch: Sketch };
export type Delivery = { id: number; drawings: [level: ImageBitmap, around: ImageBitmap] };

let land: Land;
const pictures = new Map<string, Tile[]>();

addEventListener("message", ({ data }: MessageEvent<Order>) => {
  if ("land" in data) land = data.land;
  else if ("picture" in data) pictures.set(data.picture, data.tiles);
  else {
    const drawings = paint(land, (picture) => pictures.get(picture), data.sketch, (width, height) => new OffscreenCanvas(width, height));
    const [level, around] = drawings.map((canvas) => canvas.transferToImageBitmap()) as Delivery["drawings"];
    postMessage({ id: data.id, drawings: [level, around] } satisfies Delivery, { transfer: [level, around] });
  }
});
