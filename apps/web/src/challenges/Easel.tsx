import { useEffect, useRef } from "react";
import { density, keepPainted } from "../hex/SpeciesIcon";
import { useApp } from "../ui/app";
import { COLOURS, DOT, DOTS_BESIDE, DOT_SPOTS, RADIUS, painted, patchOf, type Colour, type Painting } from "./logo";

export const TOOLS = ["fine", "wide", "fill", "erase"] as const;
export type Tool = (typeof TOOLS)[number];

/** Half of the easel, in the unit of a cell. The dots at the sides reach a little beyond the circle. */
const HALF = RADIUS + 2.8;
const CORNERS = Array.from({ length: 6 }, (_, i) => [0.93 * DOT * Math.sin((i * Math.PI) / 3), 0.93 * DOT * Math.cos((i * Math.PI) / 3)] as const);
/** The mirrors as angles from upright. */
const AXES = { 1: [], 2: [0], 6: [0, 30, 60, 90, 120, 150] };

/** The dot below a finger, or null beside all of them. */
function dotAt(x: number, y: number): number | null {
  let [best, far] = [null as number | null, DOT * 1.2];
  DOT_SPOTS.forEach(([a, b], dot) => {
    const reach = Math.hypot(a - x, b - y);
    if (reach < far) [best, far] = [dot, reach];
  });
  return best;
}

/** The dots of a logo, to be painted with a finger or the mouse. `onStart` comes before each stroke. */
export function Easel({ label, painting, tool, colour, onStart, onDots }: {
  label: string;
  painting: Painting;
  tool: Tool;
  colour: Colour;
  onStart: () => void;
  onDots: (dots: string) => void;
}) {
  const { dark } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  /** Where the finger was last, while it paints. */
  const last = useRef<readonly [number, number] | null>(null);
  /** Several movements of the finger can come before the page draws again. */
  const dots = useRef(painting.dots);
  dots.current = painting.dots;
  const { ground, mirror } = painting;

  useEffect(() => keepPainted(canvas.current!, () => {
    if (!canvas.current) return;
    const side = Math.round(canvas.current.clientWidth * density());
    if (side === 0) return;
    canvas.current.width = canvas.current.height = side;
    const context = canvas.current.getContext("2d")!;
    const unit = side / 2 / HALF;
    context.setTransform(unit, 0, 0, unit, side / 2, side / 2);
    context.strokeStyle = dark ? "#e8efd2" : "#1c2916";
    context.lineWidth = 0.14;
    DOT_SPOTS.forEach(([x, y], dot) => {
      const kind = painting.dots[dot]!;
      context.beginPath();
      for (const [a, b] of CORNERS) context.lineTo(x + a, y + b);
      context.closePath();
      context.globalAlpha = kind === "." ? 0.45 : 1;
      context.fillStyle = COLOURS[kind === "." ? ground : (kind as Colour)];
      context.fill();
      context.globalAlpha = 0.3;
      context.stroke();
    });
    context.globalAlpha = 0.5;
    context.setLineDash([1, 1]);
    for (const axis of AXES[mirror]) {
      const [a, b] = [Math.sin((axis * Math.PI) / 180) * HALF, Math.cos((axis * Math.PI) / 180) * HALF];
      context.beginPath();
      context.moveTo(-a, -b);
      context.lineTo(a, b);
      context.stroke();
    }
  }), [painting.dots, ground, mirror, dark]);

  // A finger that paints downwards does not pull the panel down.
  useEffect(() => {
    const stop = (event: Event) => event.stopPropagation();
    const easel = canvas.current!;
    easel.addEventListener("touchstart", stop, { passive: true });
    return () => easel.removeEventListener("touchstart", stop);
  }, []);

  const spotOf = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const { left, top, width } = canvas.current!.getBoundingClientRect();
    return [((clientX - left) / width) * 2 * HALF - HALF, ((clientY - top) / width) * 2 * HALF - HALF] as const;
  };
  const put = (next: string) => {
    if (next === dots.current) return;
    dots.current = next;
    onDots(next);
  };
  const stroke = (from: readonly [number, number], to: readonly [number, number]) => {
    const met = new Set<number>();
    // A quick finger leaves no gaps.
    const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / DOT) + 1;
    for (let step = 0; step <= steps; step++) {
      const dot = dotAt(from[0] + ((to[0] - from[0]) * step) / steps, from[1] + ((to[1] - from[1]) * step) / steps);
      if (dot === null) continue;
      met.add(dot);
      if (tool === "wide") for (const beside of DOTS_BESIDE[dot]!) met.add(beside);
    }
    put(painted(dots.current, met, tool === "erase" ? "." : colour, mirror));
  };
  const end = () => void (last.current = null);
  return (
    <canvas
      ref={canvas} className="easel" role="img" aria-label={label}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        onStart();
        const at = spotOf(event);
        if (tool === "fill") {
          const dot = dotAt(...at);
          if (dot !== null) put(painted(dots.current, patchOf(dots.current, dot), colour, mirror));
          return;
        }
        last.current = at;
        stroke(at, at);
      }}
      onPointerMove={(event) => {
        if (!last.current || !event.isPrimary) return;
        const at = spotOf(event);
        stroke(last.current, at);
        last.current = at;
      }}
      onPointerUp={end} onPointerCancel={end}
    />
  );
}
