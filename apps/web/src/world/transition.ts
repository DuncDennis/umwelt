import { around, covers, widen, type Camera } from "./camera";
import { BLEND, INK } from "./draw";
import { X, Y } from "./grid";
import type { Layout } from "./layout";
import { FOUND } from "./light";

/** A finished drawing of one part of the world. */
export interface Shot {
  /** The open group. */
  focus: number;
  canvas: HTMLCanvasElement;
  camera: Camera;
  glow: Uint8Array;
  /** Draws what lies around the shot, as seen from a camera that sees more. */
  around: (camera: Camera) => HTMLCanvasElement;
}

/** Draws a picture that was made for one camera as seen from another. Returns its place. */
function place(on: CanvasRenderingContext2D, picture: HTMLCanvasElement, camera: Camera, from: Camera) {
  const { width: wide, height: tall } = on.canvas;
  const scale = wide / 2 / from.reach;
  const width = 2 * camera.reach * scale;
  const height = (width * picture.height) / picture.width;
  const [left, top] = [wide / 2 + (camera.x - from.x) * scale - width / 2, tall / 2 + (camera.y - from.y) * scale - height / 2];
  on.drawImage(picture, left, top, width, height);
  return { left, top, right: left + width, bottom: top + height };
}

export function drawShot(context: CanvasRenderingContext2D, { canvas, camera }: Shot) {
  context.globalAlpha = 1;
  place(context, canvas, camera, camera);
}

/**
 * What is on the screen in the middle of a zoom, as a drawing to go on from. `open` is the drawing of the group that is
 * open by then. The land around the screen is taken from it.
 */
export function halfway(context: CanvasRenderingContext2D, camera: Camera, open: Shot): Shot {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [context.canvas.width, context.canvas.height];
  canvas.getContext("2d")!.drawImage(context.canvas, 0, 0);
  const around = (from: Camera) => {
    const drawing = open.around(from);
    place(drawing.getContext("2d")!, open.canvas, open.camera, from);
    return drawing;
  };
  return { ...open, canvas, camera, around };
}

/** The way between two drawings, or around a single one. */
export interface Passage {
  /** The camera has to stay inside this view. */
  all: Camera;
  /** Draws the world from a camera on the way. `share` says how much of the second drawing shows. */
  draw: (camera: Camera, share: number) => void;
}

/** `give` is how much further than the two drawings the camera may see, as a factor. */
export function passage(context: CanvasRenderingContext2D, from: Shot, to: Shot | null, give: number): Passage {
  const { width: wide, height: tall } = context.canvas;
  const all = widen(to ? around(from.camera, to.camera, tall / wide) : from.camera, give);

  /**
   * A drawing ends at its frame, and the land around the open group looks different in every drawing. Fading one drawing
   * into the other would therefore show that frame. So each of them gets the surroundings that the zoom passes, and only
   * then do they fade. Both pictures of a layer agree but for their sharpness, so a narrow blend hides where they meet.
   */
  const layerOf = (shot: Shot): ((from: Camera) => void) => {
    /** Only made once the camera sees more than the shot. Going closer, it never does. */
    let wider: { surroundings: HTMLCanvasElement; canvas: HTMLCanvasElement; layer: CanvasRenderingContext2D } | null = null;
    const widened = () => {
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [wide, tall];
      return { surroundings: shot.around(all), canvas, layer: canvas.getContext("2d")! };
    };
    return (from) => {
      if (covers(shot.camera, from, tall / wide)) return void place(context, shot.canvas, shot.camera, from);
      const { surroundings, canvas, layer } = (wider ??= widened());
      layer.globalCompositeOperation = "source-over";
      layer.clearRect(0, 0, wide, tall);
      const { left, top, right, bottom } = place(layer, shot.canvas, shot.camera, from);
      layer.globalCompositeOperation = "destination-out";
      /** Thins the drawing out from one edge inwards. An edge that is about to leave the map needs less of it. */
      const thin = (gap: number, x: number, y: number, dx: number, dy: number) => {
        const width = Math.min(gap, BLEND * (right - left));
        if (width <= 0) return;
        const edge = layer.createLinearGradient(x, y, x + dx * width, y + dy * width);
        edge.addColorStop(0, "#000");
        edge.addColorStop(1, "#0000");
        layer.fillStyle = edge;
        layer.fillRect(Math.min(x, x + dx * width), Math.min(y, y + dy * width), dx === 0 ? wide : width, dy === 0 ? tall : width);
      };
      thin(left, left, 0, 1, 0);
      thin(wide - right, right, 0, -1, 0);
      thin(top, 0, top, 0, 1);
      thin(tall - bottom, 0, bottom, 0, -1);
      layer.globalCompositeOperation = "destination-over";
      place(layer, surroundings, all, from);
      context.drawImage(canvas, 0, 0);
    };
  };
  const [below, above] = [layerOf(from), to && layerOf(to)];

  return {
    all,
    draw(camera, share) {
      context.globalAlpha = 1;
      context.fillStyle = INK;
      context.fillRect(0, 0, wide, tall);
      below(camera);
      if (!above || share <= 0) return;
      context.globalAlpha = Math.min(1, share);
      above(camera);
    },
  };
}

/** The species that was found between two drawings from the same camera, or -1. */
export function freshFind({ cellOf }: Layout, last: Shot, next: Shot): number {
  return cellOf.findIndex((cell, taxon) => cell >= 0 && next.glow[taxon] === FOUND && last.glow[taxon] !== FOUND);
}

/** The light of a new find spreads from its hexagon. `done` goes from 0 to 1. */
export function drawWave(context: CanvasRenderingContext2D, cell: number, last: Shot, next: Shot, done: number) {
  const { width: wide, height: tall } = context.canvas;
  const { camera } = next;
  const scale = wide / 2 / camera.reach;
  drawShot(context, last);
  context.save();
  context.beginPath();
  context.arc(
    wide / 2 + (X[cell]! - camera.x) * scale, tall / 2 + (Y[cell]! - camera.y) * scale,
    done ** 1.6 * Math.hypot(wide, tall), 0, 7,
  );
  context.clip();
  drawShot(context, next);
  context.restore();
}
