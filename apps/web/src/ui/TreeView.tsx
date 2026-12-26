import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  commonName, isSpecies, presentChildren, speciesBelow, speciesTotal, tierOf, type AreaView,
} from "../data/country";
import { layoutCrown } from "../tree/layout";
import { paintCrown } from "../tree/paint";
import { TIER_COLOR } from "../tree/sprites";
import { useAtlas } from "./atlas";
import { Photo } from "./Photo";
import { TierIcon } from "./TierIcon";

interface Props {
  taxon: number;
  view: AreaView;
  highlight: number | null;
  onOpen: (taxon: number) => void;
  onMore: () => void;
}

const REST = "rest";
const GROWTH_MS = 650;
/** Below this many species the tree shows them all at once, without ranks between. */
const FEW = 8;

export function TreeView({ taxon, view, highlight, onOpen, onMore }: Props) {
  const { country, language } = useAtlas();
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = frame.current!;
    const measure = () => setBox({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Bigger art pixels only where the crown still has room for its leaves.
  const pixel = box.width > 560 && box.height >= 500 ? 3 : 2;

  const { crown, members, hidden } = useMemo(() => {
    const direct = speciesTotal(view, taxon) <= FEW
      ? speciesBelow(country, view, taxon)
      : presentChildren(country, view, taxon);
    const seats = box.width > 560 ? 10 : 8;
    const shown = direct.length > seats ? direct.slice(0, seats - 1) : direct;
    const rest = direct.slice(shown.length);
    const below = new Map<string, number[]>(
      shown.map((child) => [String(child), speciesBelow(country, view, child)]),
    );
    if (rest.length > 0) below.set(REST, rest.flatMap((child) => speciesBelow(country, view, child)));
    const inputs = [...below].map(([key, species]) => ({ key, tiers: species.map((s) => view.tier[s]!) }));
    const width = Math.floor(box.width / pixel);
    const height = Math.floor(box.height / pixel);
    return {
      crown: width > 0 ? layoutCrown(inputs, width, height) : null,
      members: below,
      hidden: rest.length,
    };
  }, [country, view, taxon, box, pixel]);

  const grown = useRef<string>("");
  useEffect(() => {
    if (!crown || !canvas.current) return;
    const target = canvas.current;
    const scene = `${view.id}/${taxon}`;
    const still = grown.current === scene || matchMedia("(prefers-reduced-motion: reduce)").matches;
    grown.current = scene;
    if (still) {
      paintCrown(target, crown, { growth: 1, highlight });
      return;
    }
    let request = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / GROWTH_MS));
      paintCrown(target, crown, { growth: 1 - (1 - t) ** 2, highlight });
      if (t < 1) request = requestAnimationFrame(step);
    };
    request = requestAnimationFrame(step);
    return () => cancelAnimationFrame(request);
  }, [crown, highlight, view.id, taxon]);

  const openLeaf = (event: React.MouseEvent) => {
    if (!crown) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / pixel;
    const y = (event.clientY - bounds.top) / pixel;
    const bough = crown.boughs.find((b) => Math.hypot(b.x - x, b.y - y) <= b.radius);
    if (!bough) return;
    if (crown.speciesPerLeaf > 1) {
      if (bough.key === REST) onMore();
      else onOpen(Number(bough.key));
      return;
    }
    const leaf = bough.leaves.reduce((a, b) =>
      Math.hypot(a.x - x, a.y - y) <= Math.hypot(b.x - x, b.y - y) ? a : b,
    );
    onOpen(members.get(bough.key)![leaf.species]!);
  };

  return (
    <div className="tree" ref={frame}>
      {crown && (
        <canvas
          ref={canvas}
          width={crown.width}
          height={crown.height}
          style={{ width: crown.width * pixel, height: crown.height * pixel }}
          onClick={openLeaf}
          aria-hidden="true"
        />
      )}
      {crown?.boughs.map((bough, i) => {
        const place = { left: bough.x * pixel, top: bough.y * pixel, animationDelay: `${250 + i * 35}ms` };
        const key = `${view.id}/${taxon}/${bough.key}`;
        if (bough.key === REST) {
          return (
            <button key={key} type="button" className="bough" style={place} onClick={onMore}>
              <span className="photo empty">+{hidden}</span>
              <span className="bough-name">more below</span>
            </button>
          );
        }
        const child = Number(bough.key);
        const species = isSpecies(country, child);
        const tier = tierOf(view, child);
        const dim = species && highlight !== null && view.tier[child] !== highlight;
        return (
          <button
            key={key}
            type="button"
            className={dim ? "bough dim" : "bough"}
            style={place}
            onClick={() => onOpen(child)}
          >
            <span className="bough-photo" style={species ? { background: TIER_COLOR[tier] } : undefined}>
              <Photo taxon={child} view={view} />
            </span>
            <span className="bough-name">
              {species && <TierIcon tier={tier} size={12} />}
              {commonName(country, child, language)}
            </span>
          </button>
        );
      })}
      {crown && (
        <p className="scale">
          {crown.speciesPerLeaf === 1 ? "1 leaf = 1 species" : `1 leaf ≈ ${crown.speciesPerLeaf} species`}
        </p>
      )}
    </div>
  );
}
