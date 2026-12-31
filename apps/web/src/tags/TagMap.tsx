import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ROOT, commonName, isSpecies, shortName, type AreaView, type Country } from "../data/country";
import { traceHex } from "../hex/grid";
import { HexLock } from "../hex/HexShape";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { useApp } from "../ui/app";
import type { Camera } from "../world/camera";
import { drawBranchLines, portraitSize } from "../world/draw";
import { X, Y } from "../world/grid";
import { hexagonPath } from "../hex/round";
import { labelsOf, nameBox, type NameBox } from "../world/labels";
import type { Layout } from "../world/layout";
import { density, pictureRadius, type Sight } from "../world/Level";
import { carry, type Stage } from "../world/stage";
import { nameAt } from "../world/track";
import type { usePictures } from "../world/usePictures";
import { ClearTag, TagIcon, TagLock } from "./Tags";
import { LAYERS, TAGS, layerOf, progressOf, within, type Progress, type Tag, type Tags } from "./tags";

/** So few species get a pin each, because their hexagons would be lost on a large map. */
const PINS = 12;
/** From this many pixels on, from the middle to a corner, a hexagon is large enough to be found and hit without a pin. */
const LARGE = 13;
/** So long does the legend tell why a tag cannot be chosen, in milliseconds. */
const WHY_MS = 2500;
/** The width of a pin in pixels. */
const PIN = 44;
/** The light of a find, and that of species still to find in the colour of each layer. */
const FOUND = "#fff8e6";
const WAITING = { role: "#74b3e0", habitat: "#e5b233", badge: "#b48ed2" };

/** The species of a tag that shine in a group, and whether they do so as pins. */
export function shining(country: Country, tags: Tags, tag: Tag, group: number, camera: Camera, width: number) {
  const species = within(country, tags.having(tag), group);
  return { species, pinned: species.length <= PINS && width / 2 / camera.reach < LARGE };
}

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
  const { species, pinned } = useMemo(() => shining(country, tags, tag, group, camera, width), [country, tags, tag, group, camera, width]);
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
    const lit = pinned ? [] : species;
    const known = lit.filter((taxon) => unlocked.has(taxon));
    // Tiny hexagons touch each other, or the dark gaps between them would take most of their light.
    const size = scale / density() < 4 ? 1.02 : 0.9;
    fill(lit.filter((taxon) => !unlocked.has(taxon)), WAITING[layerOf(tag)], size);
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
  }, [tag, species, pinned, scene, camera, pictured, layout, unlocked, width, height, pictureOf, loaded]);
  useMoving(canvas, stage, group, camera);
  return <canvas ref={canvas} />;
});

/** The species of a tag as pins, if there are only a few. */
export const TagPins = memo(function TagPins({ tag, group, sight, layout, unlocked, width, height, foot, stage, onSpecies }: Props & {
  /** So many pixels at the lower edge belong to the legend. */
  foot: number;
  onSpecies: (species: number) => void;
}) {
  const { country, tags, language, t } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const { scene, camera, glow, pictured } = sight;
  const pins = useMemo(() => {
    const { species, pinned } = shining(country, tags, tag, group, camera, width);
    if (!pinned) return [];
    const names = labelsOf(scene, layout, group, glow, pictured, camera, width, height).filter(({ named }) => named)
      .map((label) => nameBox(label, shortName(commonName(country, label.taxon, language), language), group === ROOT));
    const pixels = width / 2 / camera.reach;
    const spots = species.map((one) => {
      const cell = layout.cellOf[one]!;
      return { x: width / 2 + (X[cell]! - camera.x) * pixels, y: height / 2 + (Y[cell]! - camera.y) * pixels };
    });
    const places = settlePins(spots, width, height - foot, names);
    const named = ({ x, y }: { x: number; y: number }) => names.some((name) => Math.abs(x - name.x) < name.across + 4 && Math.abs(y - name.y) < name.down + 4);
    return species.map((one, i) => ({ species: one, spot: spots[i]!, place: places[i]!, dotted: !named(spots[i]!) }));
  }, [country, tags, language, tag, group, scene, glow, pictured, camera, layout, width, height, foot]);
  useMoving(box, stage, group, camera);
  return (
    <div ref={box} className="tag-pins">
      <svg aria-hidden="true">
        {pins.map(({ species, spot, place, dotted }) => (
          <g key={species}>
            <line x1={spot.x} y1={spot.y} x2={place.x} y2={place.y} />
            {dotted && <circle cx={spot.x} cy={spot.y} r="4" />}
          </g>
        ))}
      </svg>
      {pins.map(({ species, place }) => {
        const known = unlocked.has(species);
        return (
          <button
            key={species} type="button" className={known ? "known" : undefined} style={{ left: place.x, top: place.y }}
            aria-label={known ? commonName(country, species, language) : t.tags.notFound}
            onClick={(event) => {
              event.stopPropagation();
              onSpecies(species);
            }}
          >
            {known ? <SpeciesIcon species={species} /> : <span className="dark-hex"><HexLock /></span>}
          </button>
        );
      })}
    </div>
  );
});

/** Lets a drawing move with its level of the map, as the names do. */
function useMoving(box: React.RefObject<HTMLElement | null>, stage: Stage, group: number, camera: Camera) {
  useLayoutEffect(() => stage.add({
    group, ready: true, box: box.current!, shown: (i, at, last) => nameAt(i, at, last).opacity,
    move: (seen, width) => void carry(box.current!, camera, seen, width),
  }), [box, stage, group, camera]);
}

/** Moves pins apart that cover each other, and off the names. They stay within the map. */
export function settlePins(spots: readonly { x: number; y: number }[], width: number, height: number, names: readonly NameBox[] = []): { x: number; y: number }[] {
  // Two species on nearly the same spot need a direction in which to part.
  const pins = spots.map((spot, i) => ({ x: spot.x + Math.cos(i * 2.4), y: spot.y + Math.sin(i * 2.4) }));
  for (let round = 0; round < 120; round++) {
    pins.forEach((a, i) => pins.slice(i + 1).forEach((b) => {
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const far = Math.hypot(dx, dy) || 1;
      const push = (PIN + 4 - far) / 2;
      if (push <= 0) return;
      a.x -= (dx / far) * push; a.y -= (dy / far) * push;
      b.x += (dx / far) * push; b.y += (dy / far) * push;
    }));
    for (const pin of pins) {
      for (const { x, y, across, down } of names) {
        const [right, below] = [pin.x - x, pin.y - y];
        const [wide, high] = [across + PIN / 2 + 2 - Math.abs(right), down + PIN / 2 + 1 - Math.abs(below)];
        if (wide <= 0 || high <= 0) continue;
        // The shorter way out.
        if (wide < high) pin.x += right < 0 ? -wide : wide;
        else pin.y += below < 0 ? -high : high;
      }
      pin.x = Math.min(width - PIN / 2 - 6, Math.max(PIN / 2 + 6, pin.x));
      pin.y = Math.min(height - PIN / 2 - 6, Math.max(PIN / 2 + 6, pin.y));
    }
  }
  return pins;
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
 * The legend on the lower edge of the map. Its button opens the row of tags to the right and closes it again. Beside it
 * stands the chosen tag with how many of its species in the open group are found, whether the row is open or not. A tap
 * on a grey tag tells for a moment why it cannot be chosen.
 */
export function TagLegend({ tag, focus, unlocked, onChoose }: {
  tag: Tag | null;
  focus: number;
  unlocked: ReadonlySet<number>;
  onChoose: (tag: Tag | null) => void;
}) {
  const { country, tags, t } = useApp();
  const [open, setOpen] = useState(false);
  const progress = useMemo(() => tag && progressOf(country, tags, tag, focus, unlocked), [country, tags, tag, focus, unlocked]);
  const [refused, setRefused] = useState<Progress | null>(null);
  useEffect(() => {
    if (!refused) return;
    const over = setTimeout(() => setRefused(null), WHY_MS);
    return () => clearTimeout(over);
  }, [refused]);
  useLayoutEffect(() => setRefused(null), [tag, focus, open]);
  const said = refused ?? progress;
  const label = open ? t.tags.shut : tag ? t.tags.chosen(t.tags.names[tag]) : t.tags.choose;
  return (
    <div className="tag-legend">
      <button type="button" className="tag-open" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen(!open)}>
        {tag ? <TagIcon tag={tag} /> : <TagsSign />}
        <svg className="arrow" viewBox="0 0 10 20" aria-hidden="true"><path d="m2.500 5 5 5-5 5" /></svg>
      </button>
      {(tag || open) && (
        <p role="status">
          <b>{said ? t.tags.names[said.tag] : t.tags.none}</b>
          {said && <small>{said.locked ? t.tags.locked : said.all === 0 ? t.tags.nothing : t.outOf(said.known, said.all)}</small>}
        </p>
      )}
      {open && <TagStrip {...{ tag, focus, unlocked, onChoose }} onRefuse={setRefused} />}
      {tag && !open && <ClearTag label={t.tags.clear} onClear={() => onChoose(null)} />}
    </div>
  );
}

/** The row of all tags. Those without a find, and those that the open group does not have, are grey and cannot be chosen. */
function TagStrip({ tag, focus, unlocked, onChoose, onRefuse }: {
  tag: Tag | null;
  focus: number;
  unlocked: ReadonlySet<number>;
  onChoose: (tag: Tag | null) => void;
  onRefuse: (progress: Progress) => void;
}) {
  const { country, tags, t } = useApp();
  const row = useMemo(() => TAGS.map((one) => progressOf(country, tags, one, focus, unlocked)), [country, tags, focus, unlocked]);
  const strip = useRef<HTMLUListElement>(null);
  // The row opens where the chosen tag is. After that it stays still, because a row that moves under the finger confuses.
  useLayoutEffect(() => {
    const button = strip.current!.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (button) strip.current!.scrollLeft = button.offsetLeft - strip.current!.clientWidth / 2 + button.clientWidth / 2;
  }, []);
  return (
    <ul ref={strip} className="tag-strip" aria-label={t.tags.title}>
      {row.map((progress) => {
        const { tag: one, all, locked } = progress;
        const chosen = one === tag;
        const name = t.tags.names[one];
        const label = locked ? `${name}, ${t.tags.locked}` : all === 0 ? `${name}, ${t.tags.nothing}` : name;
        // The chosen tag stays on in a group without it, and can be put out there.
        const grey = !chosen && (locked || all === 0);
        return (
          <li key={one} className={LAYERS[layerOf(one)][0] === one ? "first" : undefined}>
            <button
              type="button" aria-label={label} title={label} aria-pressed={chosen} aria-disabled={grey}
              onClick={() => (grey ? onRefuse(progress) : onChoose(chosen ? null : one))}
            >
              <TagIcon tag={one} />
              {locked && <TagLock />}
            </button>
          </li>
        );
      })}
    </ul>
  );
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
