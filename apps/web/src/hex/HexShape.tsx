import { useEffect, useState } from "react";
import { lineage } from "../data/country";
import { useApp } from "../ui/app";
import { shapeOf } from "./icons";
import { woodcutOf } from "./woodcuts";
import { cellOf, cellAt, hexPath, type Cell } from "./grid";

interface Shape {
  path: string;
  box: string;
  ratio: number;
}

const shapes = new Map<string, Promise<Shape>>();

/** Rebuilds a drawing from hexagons: a cell is filled where the drawing covers most of it. */
function trace(source: CanvasImageSource, width: number, height: number, rows: number): Shape {
  const scale = height / (1.5 * rows);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const cover = new Map<string, { q: number; r: number; ink: number; all: number }>();
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const { q, r } = cellOf(x / scale, y / scale);
      const key = `${q},${r}`;
      const cell = cover.get(key) ?? { q, r, ink: 0, all: 0 };
      cell.ink += data[(y * canvas.width + x) * 4 + 3]! / 255;
      cell.all += 1;
      cover.set(key, cell);
    }
  }
  const filled: Cell[] = [...cover.values()].filter(({ ink, all }) => ink > all * 0.48).map(({ q, r }) => cellAt(q, r));
  const [w, h] = [width / scale, height / scale];
  return { path: hexPath(filled, 0.98), box: `-1 -1 ${(w + 2).toFixed(1)} ${(h + 2).toFixed(1)}`, ratio: (w + 2) / (h + 2) };
}

async function traceText(text: string, rows: number): Promise<Shape> {
  const px = rows * 9;
  const font = `800 ${px}px "Atkinson Hyperlegible Next Variable", sans-serif`;
  await document.fonts.load(font, text).catch(() => {});
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  context.font = font;
  const spacing = px * 0.045;
  const width = [...text].reduce((sum, letter) => sum + context.measureText(letter).width + spacing, 0);
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(px * 1.06);
  context.font = font;
  let x = 0;
  for (const letter of text) {
    context.fillText(letter, x, px * 0.8);
    x += context.measureText(letter).width + spacing;
  }
  return trace(canvas, canvas.width, canvas.height, Math.round(rows * 1.06));
}

async function traceIcon(shape: string, rows: number): Promise<Shape> {
  const image = new Image();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 512 512" color="#000">${shape}</svg>`;
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await image.decode();
  return trace(image, 180, 180, rows);
}

function useShape(key: string | null, make: () => Promise<Shape>): Shape | null {
  const [shape, setShape] = useState<Shape | null>(null);
  useEffect(() => {
    let current = true;
    setShape(null);
    if (key === null) return;
    if (!shapes.has(key)) shapes.set(key, make());
    shapes.get(key)!.then((ready) => current && setShape(ready), () => {});
    return () => {
      current = false;
    };
  }, [key]);
  return shape;
}

/** Lettering made of hexagons. `rows` sets how coarse it is. */
export function HexText({ text, rows = 19 }: { text: string; rows?: number }) {
  const shape = useShape(`text ${rows} ${text}`, () => traceText(text, rows));
  return (
    <span className="hex-text">
      <span className="hidden">{text}</span>
      <svg viewBox={shape?.box ?? "0 0 60 12"} aria-hidden="true"><path d={shape?.path} fill="currentColor" /></svg>
    </span>
  );
}

/** Marks a region that is still locked: a woodcut of a padlock. */
export function HexLock({ fine }: { fine?: boolean }) {
  return <img className="hex-lock" src={woodcutOf("locked", fine)} alt="" draggable={false} />;
}

/** Whether a group has an icon of its own. */
export const hasIcon = (scientificName: string) => Boolean(woodcutOf(scientificName) ?? shapeOf(scientificName));

interface Icon {
  /** The address of a woodcut. */
  woodcut?: string;
  /** A drawing in one colour. Null while it is not ready, and for a group without any icon. */
  shape: Shape | null;
}

/** The icon of a group. With `closest`, a group without one has that of the closest group above it. */
export function useIcon(taxon: number, { rows, fine, closest }: { rows: number; fine?: boolean; closest?: boolean }): Icon {
  const { country } = useApp();
  const names = country.file.taxa.name;
  const name = names[(closest && lineage(country, taxon).findLast((group) => hasIcon(names[group]!))) || taxon]!;
  const woodcut = woodcutOf(name, fine);
  const source = woodcut ? undefined : shapeOf(name);
  const shape = useShape(source ? `icon ${rows} ${name}` : null, () => traceIcon(source!, rows));
  return { woodcut, shape };
}

/**
 * The icon of a group: a woodcut for a kingdom, phylum or class, and a drawing in one colour for an order.
 * `fine` is for sizes above 60 pixels.
 */
export function HexIcon({ taxon, rows = 17, fine, closest }: { taxon: number; rows?: number; fine?: boolean; closest?: boolean }) {
  const { woodcut, shape } = useIcon(taxon, { rows, fine, closest });
  if (woodcut) return <img className="hex-icon woodcut" src={woodcut} alt="" draggable={false} />;
  if (!shape) return null;
  return (
    <svg className="hex-icon" viewBox={shape.box} aria-hidden="true">
      <path d={shape.path} fill="currentColor" />
    </svg>
  );
}
