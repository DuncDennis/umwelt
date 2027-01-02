import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { isSpecies, type AreaView } from "../data/country";
import { traceHex } from "../hex/grid";
import { useApp } from "../ui/app";
import type { Camera } from "../world/camera";
import { drawBranchLines, portraitSize } from "../world/draw";
import { X, Y } from "../world/grid";
import { hexagonPath } from "../hex/round";
import type { Layout } from "../world/layout";
import { density, pictureRadius, type Sight } from "../world/Level";
import { carry, type Stage } from "../world/stage";
import { nameAt } from "../world/track";
import type { usePictures } from "../world/usePictures";
import { ClearTag, TagIcon, TagLock } from "./Tags";
import { LAYERS, TAGS, layerOf, progressOf, within, type Layer, type Progress, type Tag } from "./tags";

/** So long does the legend tell why a tag cannot be chosen, in milliseconds. */
const WHY_MS = 2500;
/** How the legend opens. It closes the same way backwards. */
const UNROLL = [{ clipPath: "inset(100% 0 0)" }, { clipPath: "inset(0)" }];
const UNROLL_MS = 200;
/** The light of a find, and that of species still to find in the colour of each layer. */
const FOUND = "#fff8e6";
const WAITING = { role: "#74b3e0", habitat: "#e5b233", badge: "#b48ed2" };

interface Props {
  tag: Tag;
  group: number;
  sight: Sight;
  layout: Layout;
  unlocked: ReadonlySet<number>;
  width: number;
  height: number;
  stage: Stage;
}

/** The species of a tag as lit hexagons over the darker map, for one level of the map. */
export const TagLight = memo(function TagLight({ tag, group, sight: { scene, camera, pictured }, layout, unlocked, width, height, stage, pictureOf, loaded }: Props & {
  pictureOf: ReturnType<typeof usePictures>["pictureOf"];
  /** Changes when pictures have arrived. */
  loaded: number;
}) {
  const { country, tags } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const species = useMemo(() => within(country, tags.having(tag), group), [country, tags, tag, group]);
  useEffect(() => {
    const target = canvas.current!;
    [target.width, target.height] = [Math.round(width * density()), Math.round(height * density())];
    const context = target.getContext("2d")!;
    const scale = target.width / 2 / camera.reach;
    context.setTransform(scale, 0, 0, scale, target.width / 2 - camera.x * scale, target.height / 2 - camera.y * scale);
    const fill = (taxa: readonly number[], style: string, size: number) => {
      context.beginPath();
      for (const taxon of taxa) traceHex(context, X[layout.cellOf[taxon]!]!, Y[layout.cellOf[taxon]!]!, size);
      context.fillStyle = style;
      context.fill();
    };
    const known = species.filter((taxon) => unlocked.has(taxon));
    // Tiny hexagons touch each other, or the dark gaps between them would take most of their light.
    const size = scale / density() < 4 ? 1.02 : 0.9;
    fill(species.filter((taxon) => !unlocked.has(taxon)), WAITING[layerOf(tag)], size);
    fill(known, FOUND, size);
    const radius = pictured ? pictureRadius(scene.single, camera, width) : 0;
    context.imageSmoothingQuality = "high";
    const reach = portraitSize(scene.single, scale / density());
    for (const taxon of radius === 0 ? [] : known) {
      const picture = pictureOf(taxon, radius);
      const cell = layout.cellOf[taxon]!;
      if (picture) context.drawImage(picture, X[cell]! - reach, Y[cell]! - reach, 2 * reach, 2 * reach);
    }
    // In a genus each species has a tile of its own.
    if (!scene.single) drawBranchLines(context, scene, scale / density());
  }, [tag, species, scene, camera, pictured, layout, unlocked, width, height, pictureOf, loaded]);
  useMoving(canvas, stage, group, camera);
  return <canvas ref={canvas} />;
});

/** Lets a drawing move with its level of the map, as the names do. */
function useMoving(box: React.RefObject<HTMLElement | null>, stage: Stage, group: number, camera: Camera) {
  useLayoutEffect(() => stage.add({
    group, ready: true, box: box.current!, shown: (i, at, last) => nameAt(i, at, last).opacity,
    move: (seen, width) => void carry(box.current!, camera, seen, width),
  }), [box, stage, group, camera]);
}

/** Three small hexagons in the colours of the layers. */
function TagsSign() {
  return (
    <svg className="tags-sign" viewBox="0 0 40 40" aria-hidden="true">
      <path className="role" d={hexagonPath(20, 11.500, 9)} />
      <path className="habitat" d={hexagonPath(11.800, 26, 9)} />
      <path className="badge" d={hexagonPath(28.200, 26, 9)} />
    </svg>
  );
}

/**
 * The legend on the lower edge of the map. Its button opens a row of tags for each layer above it and closes them again.
 * Beside it stands the chosen tag with how many of its species in the open group are found, whether the rows are open or
 * not. They stay open after a choice, so that one tag after another can be tried. A tap on the map closes them too.
 */
export function TagLegend({ open, onToggle, tag, focus, unlocked, onChoose }: {
  open: boolean;
  onToggle: () => void;
  tag: Tag | null;
  focus: number;
  unlocked: ReadonlySet<number>;
  onChoose: (tag: Tag | null) => void;
}) {
  const { country, tags, t } = useApp();
  const progress = useMemo(() => tag && progressOf(country, tags, tag, focus, unlocked), [country, tags, tag, focus, unlocked]);
  /** The grey tag that was tapped last. For a moment the legend tells why it cannot be chosen. */
  const [refused, setRefused] = useState<Progress | null>(null);
  useEffect(() => {
    if (!refused) return;
    const over = setTimeout(() => setRefused(null), WHY_MS);
    return () => clearTimeout(over);
  }, [refused]);
  useLayoutEffect(() => setRefused(null), [tag, focus, open]);
  const { box, rows } = useUnroll(open);
  const said = refused ?? progress;
  const label = open ? t.tags.shut : tag ? t.tags.chosen(t.tags.names[tag]) : t.tags.choose;
  return (
    <div ref={box} className="tag-legend">
      {rows && <TagRows inert={!open} {...{ tag, focus, unlocked, onChoose }} onRefuse={setRefused} />}
      <div className="tag-now">
        <button type="button" className="tag-open" aria-expanded={open} aria-label={label} title={label} onClick={onToggle}>
          {tag ? <TagIcon tag={tag} /> : <TagsSign />}
          <svg className="arrow" viewBox="0 0 20 10" aria-hidden="true"><path d="m5 7.500 5-5 5 5" /></svg>
        </button>
        {(tag || rows) && (
          <p role="status">
            <b>{said ? t.tags.names[said.tag] : t.tags.none}</b>
            {said && <small>{said.locked ? t.tags.locked : said.all === 0 ? t.tags.nothing : t.outOf(said.known, said.all)}</small>}
          </p>
        )}
        {tag && <ClearTag label={t.tags.clear} onClear={() => onChoose(null)} />}
      </div>
    </div>
  );
}

/** Unrolls the legend and rolls it up again. The rows stay until that is over. A change of mind turns it around where it is. */
function useUnroll(open: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState(open);
  if (open && !rows) setRows(true);
  const rolling = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    if (!rows) {
      rolling.current?.cancel();
      rolling.current = null;
    } else if (!rolling.current) {
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      rolling.current = box.current!.animate(UNROLL, { duration: calm ? 0 : UNROLL_MS, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: "backwards" });
    } else {
      rolling.current.reverse();
      // At once, so that the closed label does not wait for another frame.
      rolling.current.onfinish = open ? null : () => flushSync(() => setRows(false));
    }
  }, [open, rows]);
  return { box, rows };
}

/** A row of tags for each layer. Those without a find, and those that the open group does not have, are grey and cannot be chosen. */
function TagRows({ inert, tag, focus, unlocked, onChoose, onRefuse }: {
  inert: boolean;
  tag: Tag | null;
  focus: number;
  unlocked: ReadonlySet<number>;
  onChoose: (tag: Tag | null) => void;
  onRefuse: (progress: Progress) => void;
}) {
  const { country, tags, t } = useApp();
  const progress = useMemo(() => new Map(TAGS.map((one) => [one, progressOf(country, tags, one, focus, unlocked)])), [country, tags, focus, unlocked]);
  return (Object.keys(LAYERS) as Layer[]).map((layer) => (
    <div key={layer} className="tag-layer" inert={inert}>
      <h3 id={`tags-${layer}`}>{t.tags.layers[layer].title}</h3>
      <ul aria-labelledby={`tags-${layer}`}>
        {LAYERS[layer].map((one) => {
          const { all, locked } = progress.get(one)!;
          const chosen = one === tag;
          const name = t.tags.names[one];
          const label = locked ? `${name}, ${t.tags.locked}` : all === 0 ? `${name}, ${t.tags.nothing}` : name;
          // The chosen tag stays on in a group without it, and can be put out there.
          const grey = !chosen && (locked || all === 0);
          return (
            <li key={one}>
              <button
                type="button" aria-label={label} title={label} aria-pressed={chosen} aria-disabled={grey}
                onClick={() => (grey ? onRefuse(progress.get(one)!) : onChoose(chosen ? null : one))}
              >
                <span className="sign"><TagIcon tag={one} />{locked && <TagLock />}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  ));
}

/** For the signpost: how many species of the tag a region has, and how many of them are found. */
export function useTagged(tag: Tag | null, taxon: number, view: AreaView, unlocked: ReadonlySet<number>): string | null {
  const { country, tags, t } = useApp();
  return useMemo(() => {
    if (!tag || isSpecies(country, taxon) || view.species[taxon] === 0) return null;
    const here = within(country, tags.having(tag), taxon);
    return `${t.tags.names[tag]}: ${here.length === 0 ? t.tags.nothing : t.outOf(here.filter((one) => unlocked.has(one)).length, here.length)}`;
  }, [country, tags, tag, taxon, view, unlocked, t]);
}
