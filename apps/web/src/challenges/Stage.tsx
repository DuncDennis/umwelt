import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { keepPainted, density } from "../hex/SpeciesIcon";
import { useApp } from "../ui/app";
import { Badge, type Standing } from "./Badge";
import { areasOf, around, drawLand } from "./drawLand";
import { EVERYWHERE, type Site } from "./land";

/** The room around the area of a challenge, and around all of Central Europe. */
const ROOM = 1.5;
const WHOLE_ROOM = 1.04;

/** The top of the card of a challenge: its badge on the land where finds count. Without a `site`, that is all of Central Europe. */
export function Stage({ icon, standing, site, children }: { icon: string; standing: Standing; site: Site | null; children?: ReactNode }) {
  const { dark } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const areas = useMemo(() => areasOf(site ? [site] : []), [site]);
  useEffect(() => canvas.current ? keepPainted(canvas.current, () => {
    if (!canvas.current) return;
    const { clientWidth: width, clientHeight: height } = canvas.current;
    if (width === 0 || height === 0) return;
    canvas.current.width = Math.round(width * density());
    canvas.current.height = Math.round(height * density());
    const from = site ? around(site.box, height / width, ROOM) : around(EVERYWHERE, height / width, WHOLE_ROOM);
    drawLand(canvas.current.getContext("2d")!, from, width / 2 / from.reach, areas, dark);
  }) : undefined, [site, areas, dark]);
  return (
    <div className="stage">
      {children ?? <canvas ref={canvas} aria-hidden="true" />}
      <Badge icon={icon} standing={standing} />
    </div>
  );
}
