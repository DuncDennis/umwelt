import { between, type Camera } from "./camera";
import { INK } from "./draw";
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

  /** Draws a shot as seen from another camera. */
  const place = (shot: Shot, from: Camera) => {
    const scale = wide / 2 / from.reach;
    const half = shot.camera.reach * scale;
    const [x, y] = [wide / 2 + (shot.camera.x - from.x) * scale, tall / 2 + (shot.camera.y - from.y) * scale];
    context.drawImage(shot.canvas, x - half, y - (half * tall) / wide, 2 * half, (2 * half * tall) / wide);
  };

  return (time) => {
    const done = length === 0 ? 1 : Math.min(1, time / length);
    context.globalAlpha = 1;
    context.fillStyle = INK;
    context.fillRect(0, 0, wide, tall);
    if (done === 1) {
      place(next, camera);
    } else if (!same) {
      const share = ease(done);
      const now = between(last!.camera, camera, share);
      // The wider drawing stays underneath, so that nothing is missing at the edge.
      const inward = camera.reach < last!.camera.reach;
      place(inward ? last! : next, now);
      context.globalAlpha = inward ? share : 1 - share;
      place(inward ? next : last!, now);
    } else {
      // The light of a new find spreads from its hexagon.
      place(last!, camera);
      const cell = cellOf[fresh]!;
      const scale = wide / 2 / camera.reach;
      context.save();
      context.beginPath();
      context.arc(
        wide / 2 + (X[cell]! - camera.x) * scale, tall / 2 + (Y[cell]! - camera.y) * scale,
        done ** 1.6 * Math.hypot(wide, tall), 0, 7,
      );
      context.clip();
      place(next, camera);
      context.restore();
    }
    return done < 1;
  };
}
