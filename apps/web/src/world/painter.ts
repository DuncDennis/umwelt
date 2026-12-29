import type { Tile } from "../hex/tiles";
import { paint, type Land, type Sketch } from "./paint";
import type { Delivery, Order } from "./paint.worker";

export type Drawings = Delivery["drawings"];
export type Painter = ReturnType<typeof painter>;

interface Job {
  sketch: Sketch;
  onDone: (drawings: Drawings) => void;
}

/**
 * Draws the levels of the map in the background, because one takes longer than a frame. That way it never holds up the
 * fingers. One level is drawn at a time, and what was asked for last goes first. Old browsers draw on the page itself.
 */
export function painter(land: Land) {
  const pictures = new Map<string, Tile[]>();
  const waiting: Job[] = [];
  let busy: Job | null = null;
  let worker: Worker | null = null;
  let id = 0;

  const done = (drawings: Drawings) => {
    const job = busy;
    busy = null;
    next();
    if (job) job.onDone(drawings);
    else for (const drawing of drawings) drawing.close();
  };
  const here = async ({ sketch }: Job) => {
    await new Promise((resolve) => setTimeout(resolve));
    const canvases = paint(land, (picture) => pictures.get(picture), sketch, (width, height) =>
      Object.assign(document.createElement("canvas"), { width, height }));
    done(await Promise.all(canvases.map((canvas) => createImageBitmap(canvas))) as Drawings);
  };
  const next = () => {
    if (busy || waiting.length === 0) return;
    busy = waiting.pop()!;
    if (worker) worker.postMessage({ id: ++id, sketch: busy.sketch } satisfies Order);
    else void here(busy);
  };

  if (typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined") {
    worker = new Worker(new URL("./paint.worker.ts", import.meta.url), { type: "module" });
    worker.postMessage({ land } satisfies Order);
    worker.onmessage = ({ data }: MessageEvent<Delivery>) => done(data.drawings);
    worker.onerror = () => {
      worker?.terminate();
      worker = null;
      if (busy) void here(busy);
    };
  }

  return {
    /** Hands over the facets of a picture. Sketches then only name it. */
    learn(picture: string, tiles: Tile[]) {
      if (pictures.has(picture)) return;
      pictures.set(picture, tiles);
      worker?.postMessage({ picture, tiles } satisfies Order);
    },
    /** Asks for the drawings of a level. The result takes the wish back. */
    ask(sketch: Sketch, onDone: Job["onDone"]): () => void {
      let wanted = true;
      const job: Job = {
        sketch,
        onDone: (drawings) => {
          if (wanted) onDone(drawings);
          else for (const drawing of drawings) drawing.close();
        },
      };
      waiting.push(job);
      next();
      return () => {
        wanted = false;
        const at = waiting.indexOf(job);
        if (at >= 0) waiting.splice(at, 1);
      };
    },
    stop() {
      worker?.terminate();
      waiting.length = 0;
    },
  };
}
