import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { speciesBelow, tierOf, type AreaView } from "../data/country";
import { useApp } from "../ui/app";
import type { Camera } from "./camera";
import { portraitSize } from "./draw";
import { X, Y } from "./grid";
import { labelsOf } from "./labels";
import type { Layout } from "./layout";
import { FOUND, OUTSIDE, isNamed } from "./light";
import { Names } from "./Names";
import type { Drawings, Painter } from "./painter";
import { pickPictures } from "./pick";
import type { Scene } from "./scene";
import { carry, type Stage } from "./stage";
import { coverOf, nameAt, showing } from "./track";
import type { usePictures } from "./usePictures";

/** How the map looks while a group is open. */
export interface Sight {
  scene: Scene;
  camera: Camera;
  glow: Uint8Array;
  patches: Int32Array;
  /** Finds show their picture. */
  pictured: boolean;
}

interface Props {
  group: number;
  sight: Sight;
  view: AreaView;
  layout: Layout;
  unlocked: ReadonlySet<number>;
  width: number;
  height: number;
  stage: Stage;
}

/** Finds show their picture where a hexagon has at least this many pixels from the middle to a corner. In smaller ones they are white. */
const PICTURE_FROM = 5;
/** The light of a new find takes this many milliseconds to spread. */
const WAVE_MS = 1100;

/** The size of the pictures on a level, from the middle to a corner in pixels of the drawing. 0 if its hexagons are too small for any. */
export function pictureRadius(single: boolean, camera: Camera, width: number): number {
  const pixels = width / 2 / camera.reach;
  return pixels < PICTURE_FROM ? 0 : Math.round(portraitSize(single, pixels) * pixels * density());
}

export const density = () => Math.min(3, devicePixelRatio || 1);

/** The land of one level, with the open group and what lies around it. */
export const Level = memo(function Level({ group, sight, view, layout, unlocked, width, height, stage, depth, outer, painter, pictureOf, loaded }: Props & {
  /** How many levels are around it. */
  depth: number;
  /** The view of the level around it, or null for all life. */
  outer: Camera | null;
  painter: Painter | null;
  pictureOf: ReturnType<typeof usePictures>["pictureOf"];
  /** Changes when pictures have arrived. */
  loaded: number;
}) {
  const { country, dark } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const around = useRef<HTMLCanvasElement>(null);
  const own = useRef<HTMLCanvasElement>(null);
  const { scene, camera, glow, patches, pictured } = sight;
  const cover = useMemo(() => (outer ? coverOf([outer, camera], 1) : coverOf([camera], 0)), [outer, camera]);
  const layer = useRef<{ ready: boolean } | null>(null);
  /** The light of the last drawing, and how many pictures it had. */
  const last = useRef<{ glow: Uint8Array; camera: Camera } | null>(null);

  useLayoutEffect(() => {
    const added = {
      group, cover, ready: last.current !== null, box: box.current!, shown: showing,
      move: (seen: Camera, width: number) => {
        const [wider, ...drawings] = box.current!.children as unknown as HTMLElement[];
        carry(wider!, cover, seen, width);
        // While the light of a new find spreads, there are two of them.
        for (const drawing of drawings) carry(drawing, camera, seen, width);
      },
    };
    layer.current = added;
    return stage.add(added);
  }, [group, stage, camera, cover]);

  const sketch = useMemo(() => {
    const radius = pictureRadius(scene.single, camera, width);
    const { regions: _, ...land } = scene;
    // Where every region is a species, the frames show how rare each one is.
    const framed = scene.single ? speciesBelow(country, view, group).filter((species) => glow[species] !== OUTSIDE && isNamed(country, unlocked, species)) : [];
    return {
      ...land, camera, cover, glow, patches, dark,
      radius,
      picked: pictured && radius > 0 ? pickPictures(layout, glow, camera, height / width) : new Set<number>(),
      frames: new Map(framed.map((species) => [species, tierOf(view, species)])),
      width: Math.round(width * density()), height: Math.round(height * density()), density: density(),
    };
  }, [country, view, layout, unlocked, group, scene, camera, cover, glow, patches, pictured, width, height, dark]);

  /** What was asked for last. Pictures of other levels may have arrived since, and those do not matter here. */
  const asked = useRef<{ painter: Painter; sketch: unknown; pictures: number } | null>(null);
  const cancel = useRef(() => {});
  useEffect(() => {
    if (!painter) return;
    const { picked, radius, ...rest } = sketch;
    const pictures = new Map<number, string>();
    for (const species of picked) {
      const picture = pictureOf(species, radius);
      if (!picture) continue;
      const key = `${species}/${radius}`;
      painter.learn(key, picture);
      pictures.set(species, key);
    }
    const before = asked.current;
    if (before?.painter === painter && before.sketch === sketch && before.pictures === pictures.size) return;
    asked.current = { painter, sketch, pictures: pictures.size };
    cancel.current();
    cancel.current = painter.ask({ ...rest, pictures }, ([level, wider]: Drawings) => {
      const from = last.current?.camera === camera ? freshFind(layout, last.current.glow, glow) : -1;
      if (from >= 0) spread(own.current!, camera, from, width, height);
      show(own.current!, level);
      show(around.current!, wider);
      last.current = { glow, camera };
      if (!layer.current || layer.current.ready) return;
      layer.current.ready = true;
      stage.wake();
    });
  }, [painter, sketch, pictureOf, loaded, layout, stage]);
  useEffect(() => () => {
    cancel.current();
    asked.current = null;
  }, []);

  return (
    <div ref={box} className="level" style={{ zIndex: depth, visibility: "hidden" }}>
      <canvas ref={around} />
      <canvas ref={own} />
    </div>
  );
});

/** The names and symbols of one level. */
export const Lettering = memo(function Lettering({ group, sight, layout, unlocked, width, height, stage }: Omit<Props, "view">) {
  const box = useRef<HTMLDivElement>(null);
  const { scene, camera, glow, pictured } = sight;
  const labels = useMemo(() => labelsOf(scene, layout, group, glow, pictured, camera, width, height), [scene, layout, group, glow, pictured, camera, width, height]);
  useLayoutEffect(() => {
    const names = [...box.current!.children] as HTMLElement[];
    return stage.add({
      group, ready: true, box: box.current!, shown: (i, at, last) => nameAt(i, at, last).opacity,
      move: (seen, width, i, at, last) => {
        const scale = carry(box.current!, camera, seen, width);
        // Names move with the land, but have a size of their own.
        const size = (nameAt(i, at, last).size / scale).toFixed(4);
        for (const { style } of names) style.transform = `scale(${size})`;
      },
    });
  }, [group, stage, camera, labels]);
  return <Names ref={box} labels={labels} focus={group} unlocked={unlocked} />;
});

function show(canvas: HTMLCanvasElement, drawing: ImageBitmap) {
  // The canvas takes the size of the drawing over, but does not say so.
  if (canvas.width !== drawing.width || canvas.height !== drawing.height) [canvas.width, canvas.height] = [drawing.width, drawing.height];
  canvas.getContext("bitmaprenderer")!.transferFromImageBitmap(drawing);
}

/** The cell of a species that was found between two drawings, or -1. */
function freshFind({ cellOf }: Layout, before: Uint8Array, after: Uint8Array): number {
  const species = after.indexOf(FOUND) < 0 ? -1 : cellOf.findIndex((cell, taxon) => cell >= 0 && after[taxon] === FOUND && before[taxon] !== FOUND);
  return species < 0 ? -1 : cellOf[species]!;
}

/** Lets a new drawing spread over the old one from a cell. The old one stays below it until then. */
function spread(drawing: HTMLCanvasElement, camera: Camera, cell: number, width: number, height: number) {
  if (drawing.style.transform || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const old = drawing.cloneNode() as HTMLCanvasElement;
  [old.width, old.height] = [drawing.width, drawing.height];
  old.getContext("2d")!.drawImage(drawing, 0, 0);
  drawing.before(old);
  const pixels = width / 2 / camera.reach;
  const middle = `${width / 2 + (X[cell]! - camera.x) * pixels}px ${height / 2 + (Y[cell]! - camera.y) * pixels}px`;
  const wave = drawing.animate(
    [{ clipPath: `circle(0 at ${middle})` }, { clipPath: `circle(${Math.hypot(width, height)}px at ${middle})` }],
    { duration: WAVE_MS, easing: "cubic-bezier(0.5, 0, 0.8, 0.6)" },
  );
  wave.onfinish = wave.oncancel = () => old.remove();
}
