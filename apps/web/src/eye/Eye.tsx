import { useEffect, useMemo, useRef, type CSSProperties, type PointerEvent } from "react";
import { commonName, isSpecies, shortName, type AreaView } from "../data/country";
import { lch } from "../hex/color";
import { NEIGHBOURS, CORNERS, cellOf, keyOf, traceHex } from "../hex/grid";
import { HexIcon } from "../hex/HexShape";
import { inside, type Focus } from "../map/levels";
import { useAtlas } from "../ui/atlas";
import { CELLS, FOUND, RADIUS, glowOf, lineUp, territoriesOf, type Territory } from "./territories";

interface Props {
  view: AreaView;
  focus: Focus;
  /** Unlocked taxa, as positions. */
  unlocked: ReadonlySet<number>;
  /** Found species at or below each taxon. */
  found: ReadonlyMap<number, number>;
  onFocus: (focus: Focus) => void;
  onSpecies: (species: number) => void;
  onLocked: (taxon: number) => void;
}

/** Middle hue of each kingdom, by scientific name. */
const HUES: Record<string, number> = {
  Animalia: 32, Plantae: 155, Fungi: 88, Chromista: 215, Protozoa: 330, Bacteria: 275, Viruses: 0,
};
const LIGHT = [0.225, 0.34, 0.38, 0.43, 0.5, 0.59, 0.68, 0.87];
const CHROMA = [0.018, 0.06, 0.075, 0.09, 0.11, 0.13, 0.15, 0.17];
const GROUND = "#190b26";
const ZOOM_MS = 520;
const WAVE_MS = 1100;

interface Scene {
  key: string;
  territories: Territory[];
  /** Territory of each cell. */
  owner: Int16Array;
  hue: Float32Array;
  glow: Uint8Array;
  /** What the glow was before the last find, while the light spreads. */
  before: Uint8Array;
  borders: Path2D;
}

interface Shown {
  scene: Scene;
  focus: Focus;
  earlier: Shown | null;
}

const cellAtKey = new Map(CELLS.map(({ q, r }, i) => [keyOf(q, r), i]));
const speckle = CELLS.map(({ q, r }) => (Math.sin(q * 127.1 + r * 311.7) * 43758.5453) % 1);
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => 1 - (1 - t) ** 3;

/** The tree of life as an insect's compound eye. Every facet stands for a few related species. */
export function Eye({ view, focus, unlocked, found, onFocus, onSpecies, onLocked }: Props) {
  const { country, language } = useAtlas();
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<Shown | null>(null);
  const pupil = useRef<[number, number]>([-5, -7]);
  const repaint = useRef(() => {});
  const lineup = useMemo(() => lineUp(country, view), [country, view]);

  const scene = useMemo((): Scene => {
    const territories = territoriesOf(country, view, focus);
    const owner = new Int16Array(CELLS.length).fill(-1);
    const hue = new Float32Array(CELLS.length);
    territories.forEach(({ cells, taxa }, t) => {
      let kingdom = taxa[0]!;
      while (country.file.taxa.parent[kingdom]! >= 0) kingdom = country.file.taxa.parent[kingdom]!;
      const atRoot = focus.taxon === -1;
      const middle = HUES[country.file.taxa.name[kingdom]!] ?? 300;
      // Relatives share a hue. Inside one kingdom, neighbouring branches fan out around it.
      const step = atRoot ? 0 : (((t * 0.618) % 1) - 0.5) * 110;
      cells.forEach((cell, i) => {
        owner[cell] = t;
        hue[cell] = middle + step + (i / cells.length - 0.5) * (atRoot ? 70 : 26);
      });
    });
    const glow = glowOf(country, lineup, territories, unlocked);
    return { key: `${focus.taxon}/${focus.page}`, territories, owner, hue, glow, before: glow, borders: bordersOf(owner) };
  }, [country, view, lineup, focus, unlocked]);

  useEffect(() => {
    const target = canvas.current!;
    // React runs effects twice while developing. The second run then starts from the same scene.
    const previous = last.current?.scene === scene ? last.current.earlier : last.current;
    let from: { scene: Scene; x: number; y: number; scale: number; inward: boolean } | null = null;
    if (previous && previous.scene.key !== scene.key) {
      const inward = previous.scene.territories.find((one) => leadsTo(one, focus, previous.focus, country.file.taxa.parent));
      const outward = scene.territories.find((one) => leadsTo(one, previous.focus, focus, country.file.taxa.parent));
      const door = inward ?? outward;
      from = {
        scene: previous.scene,
        x: door?.middle.x ?? 0,
        y: door?.middle.y ?? 0,
        scale: Math.sqrt((door?.cells.length ?? CELLS.length) / CELLS.length),
        inward: Boolean(inward) || !outward,
      };
    } else if (previous) {
      scene.before = previous.scene.glow;
    }
    last.current = { scene, focus, earlier: previous && { ...previous, earlier: null } };
    const changed = scene.before.some((value, i) => value !== scene.glow[i]);
    const length = calm() ? 0 : from ? ZOOM_MS : changed ? WAVE_MS : 0;
    // The light spreads from the first newly found facet.
    const source = CELLS[Math.max(0, scene.glow.findIndex((value, i) => value === FOUND && scene.before[i] !== FOUND))]!;

    const draw = (time: number) => {
      const context = target.getContext("2d")!;
      const side = target.width;
      const unit = side / (2 * (RADIUS + 1.6));
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, side, side);
      context.save();
      context.translate(side / 2, side / 2);
      context.scale(unit, unit);
      context.beginPath();
      context.arc(0, 0, RADIUS + 1.5, 0, 7);
      context.fillStyle = GROUND;
      context.fill();
      context.clip();
      const done = length === 0 ? 1 : Math.min(1, time / length);
      if (from && done < 1) {
        const t = ease(done);
        const [outer, inner] = from.inward ? [from.scene, scene] : [scene, from.scene];
        const near = from.inward ? t : 1 - t;
        const zoom = (1 / from.scale) ** near;
        context.save();
        context.globalAlpha = Math.min(1, 1.6 * (1 - near));
        context.scale(zoom, zoom);
        context.translate(-from.x * near, -from.y * near);
        paint(context, outer, pupil.current, () => 1);
        context.restore();
        context.globalAlpha = Math.max(0, 1.6 * near - 0.6);
        context.scale(zoom, zoom);
        context.translate(from.x * (1 - near), from.y * (1 - near));
        context.scale(from.scale, from.scale);
        paint(context, inner, pupil.current, () => 1);
      } else {
        const front = done * (2 * RADIUS + 8);
        paint(context, scene, pupil.current, (i) => {
          if (done === 1) return 1;
          return Math.min(1, Math.max(0, (front - Math.hypot(CELLS[i]!.x - source.x, CELLS[i]!.y - source.y)) / 6));
        });
      }
      context.restore();
      return done < 1;
    };

    let frame = 0;
    let started = 0;
    const loop = (now: number) => {
      started ||= now;
      if (draw(now - started)) frame = requestAnimationFrame(loop);
      else frame = 0;
    };
    frame = requestAnimationFrame(loop);
    repaint.current = () => {
      if (frame === 0) frame = requestAnimationFrame(() => {
        frame = 0;
        draw(Infinity);
      });
    };
    const resized = new ResizeObserver(() => {
      const side = Math.round(target.clientWidth * Math.min(3, devicePixelRatio || 1));
      if (target.width !== side) target.width = target.height = side;
      repaint.current();
    });
    resized.observe(target);
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
    };
  }, [scene]);

  const locate = (event: PointerEvent) => {
    const box = canvas.current!.getBoundingClientRect();
    const unit = box.width / (2 * (RADIUS + 1.6));
    return [(event.clientX - box.left - box.width / 2) / unit, (event.clientY - box.top - box.height / 2) / unit] as const;
  };

  const open = ({ taxon }: Territory) => {
    if (taxon !== null && isSpecies(country, taxon) && unlocked.has(taxon)) return onSpecies(taxon);
    if (taxon !== null && !unlocked.has(taxon)) return onLocked(taxon);
    const next = inside(country, view, focus, { key: "", taxon, count: 0, x: 0, y: 0, r: 0 });
    if (next) onFocus(next);
  };

  return (
    <div className="eye">
      <canvas
        ref={canvas}
        onPointerMove={(event) => {
          if (calm()) return;
          const [x, y] = locate(event);
          pupil.current = [x, y];
          repaint.current();
        }}
        onClick={(event) => {
          const [x, y] = locate(event as unknown as PointerEvent);
          const { q, r } = cellOf(x, y);
          const cell = cellAtKey.get(keyOf(q, r));
          if (cell !== undefined && scene.owner[cell]! >= 0) open(scene.territories[scene.owner[cell]!]!);
        }}
      />
      <div className="eye-labels" key={scene.key}>
        {scene.territories.map((territory) => {
          const { key, taxon, middle, cells, species, taxa } = territory;
          const known = taxon === null ? taxa.some((one) => unlocked.has(one)) : unlocked.has(taxon);
          const name = taxon === null ? `${taxa.length} more` : shortName(commonName(country, taxon, language));
          const seen = taxa.reduce((sum, one) => sum + (found.get(one) ?? 0), 0);
          const style = {
            left: `${50 + (middle.x / (2 * (RADIUS + 1.6))) * 100}%`,
            top: `${50 + (middle.y / (2 * (RADIUS + 1.6))) * 100}%`,
            "--share": Math.sqrt(cells.length / CELLS.length),
          } as CSSProperties;
          return (
            <button
              key={key}
              type="button"
              className={known ? "known" : "locked"}
              style={style}
              aria-label={known ? `${name}, ${seen} of ${species} species found` : `${name}, locked`}
              onClick={() => open(territory)}
            >
              {taxon !== null && <HexIcon taxon={taxon} rows={cells.length > 60 ? 17 : 15} />}
              {(known || taxon === null) && <b>{name}</b>}
              {known && taxon !== null && !isSpecies(country, taxon) && <small>{seen} of {species.toLocaleString("en")}</small>}
              {!known && taxon !== null && <i>?</i>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function leadsTo(territory: Territory, to: Focus, within: Focus, parent: readonly number[]): boolean {
  if (to.taxon === within.taxon) return to.page > within.page && territory.taxon === null;
  for (let at = to.taxon; at >= 0; at = parent[at]!) if (territory.taxa.includes(at)) return true;
  return false;
}

/** The lines between branches. */
function bordersOf(owner: Int16Array): Path2D {
  const path = new Path2D();
  CELLS.forEach(({ q, r, x, y }, i) => {
    NEIGHBOURS.forEach(([dq, dr], side) => {
      const other = cellAtKey.get(keyOf(q + dq, r + dr));
      if (other === undefined || other < i || owner[other] === owner[i]) return;
      const [a, b] = [CORNERS[side]!, CORNERS[(side + 1) % 6]!];
      path.moveTo(x + a[0], y + a[1]);
      path.lineTo(x + b[0], y + b[1]);
    });
  });
  return path;
}

function paint(
  context: CanvasRenderingContext2D,
  { glow, before, hue, borders }: Scene,
  [px, py]: readonly [number, number],
  lit: (cell: number) => number,
) {
  CELLS.forEach(({ x, y }, i) => {
    const t = lit(i);
    const mix = (scale: readonly number[]) => scale[before[i]!]! + (scale[glow[i]!]! - scale[before[i]!]!) * t;
    const flash = t > 0 && t < 1 && glow[i] !== before[i] ? 0.12 * Math.sin(Math.PI * t) : 0;
    // Real compound eyes show a dark spot that follows the onlooker. This one does too.
    const spot = Math.exp(-((x - px) ** 2 + (y - py) ** 2) / 26);
    const light = mix(LIGHT) + speckle[i]! * 0.022 + flash - spot * 0.055;
    const chroma = mix(CHROMA);
    context.fillStyle = lch(light, chroma, hue[i]!);
    context.beginPath();
    traceHex(context, x, y, 0.93);
    context.fill();
    context.fillStyle = lch(light + (glow[i] === FOUND ? 0.1 : 0.045), chroma * 0.8, hue[i]!);
    context.beginPath();
    traceHex(context, x - 0.2, y - 0.26, 0.4);
    context.fill();
  });
  context.strokeStyle = GROUND;
  context.lineWidth = 0.62;
  context.lineCap = "round";
  context.stroke(borders);
}
