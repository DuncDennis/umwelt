import { around, between, covers, type Camera } from "./camera";
import { BLEND, INK } from "./draw";
import { X, Y } from "./grid";
import type { Layout } from "./layout";
import { FOUND } from "./light";

const ZOOM_MS = 700;
const WAVE_MS = 1100;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** A finished drawing of one part of the world. */
export interface Shot {
  canvas: HTMLCanvasElement;
  camera: Camera;
  glow: Uint8Array;
  /** Draws what lies around the shot, as seen from a camera that sees more. */
  around: (camera: Camera) => HTMLCanvasElement;
}

/**
 * Leads from one drawing to the next: a zoom when the camera moved, and a wave of light from a new find when it did not.
 * The result draws the picture at a time in milliseconds, and says whether more follow.
 */
export function transition(context: CanvasRenderingContext2D, { cellOf }: Layout, last: Shot | null, next: Shot): (time: number) => boolean {
  const { width: wide, height: tall } = context.canvas;
  const { camera, glow } = next;
  const same = last !== null && last.camera.x === camera.x && last.camera.y === camera.y && last.camera.reach === camera.reach;
  const fresh = same ? cellOf.findIndex((cell, taxon) => cell >= 0 && glow[taxon] === FOUND && last.glow[taxon] !== FOUND) : -1;
  const length = last === null || calm() ? 0 : !same ? ZOOM_MS : fresh >= 0 ? WAVE_MS : 0;

  /** Draws a picture that was made for one camera as seen from another. Returns its place. */
  const place = (on: CanvasRenderingContext2D, canvas: HTMLCanvasElement, camera: Camera, from: Camera) => {
    const scale = wide / 2 / from.reach;
    const width = 2 * camera.reach * scale;
    const height = (width * canvas.height) / canvas.width;
    const [left, top] = [wide / 2 + (camera.x - from.x) * scale - width / 2, tall / 2 + (camera.y - from.y) * scale - height / 2];
    on.drawImage(canvas, left, top, width, height);
    return { left, top, right: left + width, bottom: top + height };
  };

  /**
   * A drawing ends at its frame, and the land around the open group looks different in every drawing. Fading one drawing
   * into the other would therefore show that frame. So each of them gets the surroundings that the zoom passes, and only
   * then do they fade. Both pictures of a layer agree but for their sharpness, so a narrow blend hides where they meet.
   */
  const layerOf = (shot: Shot, all: Camera): ((from: Camera) => void) => {
    if (covers(shot.camera, all, tall / wide)) return (from) => void place(context, shot.canvas, shot.camera, from);
    const surroundings = shot.around(all);
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [wide, tall];
    const layer = canvas.getContext("2d")!;
    return (from) => {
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
  const all = length === ZOOM_MS && last ? around(last.camera, camera, tall / wide) : null;
  const layers = all && [layerOf(last!, all), layerOf(next, all)] as const;

  return (time) => {
    const done = length === 0 ? 1 : Math.min(1, time / length);
    context.globalAlpha = 1;
    context.fillStyle = INK;
    context.fillRect(0, 0, wide, tall);
    if (done === 1) {
      place(context, next.canvas, camera, camera);
    } else if (layers) {
      const share = ease(done);
      const now = between(last!.camera, camera, share);
      layers[0](now);
      context.globalAlpha = share;
      layers[1](now);
    } else {
      // The light of a new find spreads from its hexagon.
      place(context, last!.canvas, camera, camera);
      const cell = cellOf[fresh]!;
      const scale = wide / 2 / camera.reach;
      context.save();
      context.beginPath();
      context.arc(
        wide / 2 + (X[cell]! - camera.x) * scale, tall / 2 + (Y[cell]! - camera.y) * scale,
        done ** 1.6 * Math.hypot(wide, tall), 0, 7,
      );
      context.clip();
      place(context, next.canvas, camera, camera);
      context.restore();
    }
    return done < 1;
  };
}
