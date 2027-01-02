import { useEffect, useMemo, useRef } from "react";
import type { Game } from "../game/useGame";
import { photoOf } from "../hex/portrait";
import { density, keepPainted } from "../hex/SpeciesIcon";
import { useApp } from "../ui/app";
import { castOf } from "./cast";
import { bestOf, type Challenge, type Progress } from "./challenges";
import { CAST, DESIGNS, drawCollage, type Design, type Tile } from "./collage";
import { areasOf, around, drawLand } from "./drawLand";
import { EVERYWHERE, type Site } from "./land";

/** An experiment: ?collage=honeycomb and so on. */
export const DESIGN = DESIGNS.find((one) => one === new URLSearchParams(location.search).get("collage")) ?? null;

export function Collage({ design, challenge, site, game, progress }: { design: Design; challenge: Challenge; site: Site | null; game: Game; progress: Progress }) {
  const { country, tags, photos, inkOf, dark } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const cast = useMemo(() => {
    const whole = game.viewOf(country.file.country.id);
    return castOf(country, tags, challenge.goals, whole, site ? site.where.map(game.viewOf) : [whole], CAST);
  }, [country, tags, challenge, site, game.viewOf]);
  useEffect(() => {
    let current = true;
    const best = bestOf(progress.goals.flatMap(({ finds }) => finds));
    const tiles: Tile[] = cast.map((species) => ({ species, ink: inkOf(species), photo: null, found: best.get(species)?.confirmed ?? null }));
    const draw = () => {
      if (!canvas.current) return;
      const { clientWidth: width, clientHeight: height } = canvas.current;
      if (width === 0 || height === 0) return;
      [canvas.current.width, canvas.current.height] = [Math.round(width * density()), Math.round(height * density())];
      const context = canvas.current.getContext("2d")!;
      // The area fills more of the picture if it is the window to the photos, and keeps clear of the badge.
      const from = site ? around(site.box, height / width, design === "window" ? 1.12 : 1.5) : around(EVERYWHERE, height / width, 1.04);
      const scale = width / 2 / from.reach;
      const areas = areasOf(site ? [site] : []);
      const shift = design === "window" && site ? width * 0.13 : 0;
      from.x -= shift / scale;
      const place = new DOMMatrix([scale, 0, 0, scale, width / 2 - from.x * scale, height / 2 - from.y * scale]);
      const path = new Path2D();
      if (areas[0]) path.addPath(areas[0].path, place);
      const box = site?.box;
      drawCollage(context, design, tiles, width, height, dark, () => drawLand(context, from, scale, design === "window" ? [] : areas, dark),
        box ? { path, box: [box.left * scale + place.e, box.top * scale + place.f, (box.right - box.left) * scale, (box.bottom - box.top) * scale] } : null);
    };
    const pixels = cast.length < 6 ? 500 : 290;
    void Promise.allSettled(tiles.map(async (tile) => {
      tile.photo = await photoOf(country, photos, tile.species, pixels);
    })).then(() => {
      if (!current) return;
      draw();
      canvas.current!.dataset["ready"] = String(tiles.filter(({ photo }) => photo).length);
    });
    const stop = keepPainted(canvas.current!, draw);
    return () => {
      current = false;
      stop();
    };
  }, [cast, country, photos, inkOf, dark, design, site, progress]);
  return <canvas ref={canvas} aria-hidden="true" />;
}
