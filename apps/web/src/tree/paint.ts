import { TIERS } from "@umwelt/game-core";
import type { Bough, Crown } from "./layout";
import { TIER_ART } from "./sprites";

const SKY = ["#0f2027", "#122730", "#152e36", "#19363b"];
const CANOPY = "#1b4034";
const CANOPY_EDGE = "#173a31";
const BARK = "#8a5a3c";
const BARK_LIGHT = "#a8734d";
const BARK_DARK = "#5c3a2a";
const GRASS = "#2f6b3d";
const GRASS_LIGHT = "#4b9148";
const SOIL = "#2a3a2c";
const FADED = "#2a5445";

type Sprite = HTMLCanvasElement;

function drawSprite(pixels: string[], color: (key: string) => string): Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(...pixels.map((row) => row.length));
  canvas.height = pixels.length;
  const context = canvas.getContext("2d")!;
  pixels.forEach((row, y) =>
    [...row].forEach((key, x) => {
      if (key === ".") return;
      context.fillStyle = color(key);
      context.fillRect(x, y, 1, 1);
    }),
  );
  return canvas;
}

let cache: { bright: Sprite[]; faded: Sprite[] } | undefined;
function sprites() {
  cache ??= {
    bright: TIERS.map((tier) => drawSprite(TIER_ART[tier].pixels, (key) => TIER_ART[tier].colors[key]!)),
    faded: TIERS.map((tier) => drawSprite(TIER_ART[tier].pixels, () => FADED)),
  };
  return cache;
}

/** Repeatable noise from 0 to 1, so that the scenery does not change between frames. */
function noise(x: number, y = 0): number {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function paintScenery(context: CanvasRenderingContext2D, { width, height, ground }: Crown) {
  const band = ground / SKY.length;
  SKY.forEach((color, i) => {
    context.fillStyle = color;
    context.fillRect(0, Math.floor(i * band), width, Math.ceil(band) + 1);
    if (i === 0) return;
    // A checkerboard row softens the step between two bands.
    for (let x = 0; x < width; x += 2) context.fillRect(x, Math.floor(i * band) - 1, 1, 1);
  });
  context.fillStyle = "#5f8f8d";
  for (let i = 0; i < width / 7; i++) {
    context.fillRect(Math.floor(noise(i) * width), Math.floor(noise(i, 1) * ground * 0.8), 1, 1);
  }
  const middle = width / 2;
  for (let x = 0; x < width; x++) {
    const hill = Math.round(4 * Math.exp(-(((x - middle) / (width * 0.28)) ** 2)));
    const top = ground - hill;
    context.fillStyle = SOIL;
    context.fillRect(x, top, 1, height - top);
    context.fillStyle = GRASS;
    context.fillRect(x, top, 1, 3);
    context.fillStyle = GRASS_LIGHT;
    context.fillRect(x, top - (noise(x) > 0.72 ? 2 : 0), 1, noise(x) > 0.72 ? 3 : 1);
  }
}

function disc(context: CanvasRenderingContext2D, cx: number, cy: number, radius: number) {
  for (let dy = -Math.floor(radius); dy <= radius; dy++) {
    const half = Math.floor(Math.sqrt(radius * radius - dy * dy));
    context.fillRect(Math.round(cx) - half, Math.round(cy) + dy, half * 2 + 1, 1);
  }
}

function paintBough(context: CanvasRenderingContext2D, crown: Crown, bough: Bough, growth: number) {
  const { fork } = crown;
  const thickness = 1 + 2.4 * Math.sqrt(bough.weight);
  const bend = { x: fork.x + (bough.x - fork.x) * 0.35, y: (fork.y + bough.y) / 2 };
  const steps = Math.ceil(Math.hypot(bough.x - fork.x, bough.y - fork.y));
  const passes = [
    { color: BARK_DARK, grow: 0.8, shift: 0 },
    { color: BARK, grow: 0, shift: 0 },
  ];
  for (const { color, grow, shift } of passes) {
    context.fillStyle = color;
    for (let i = 0; i <= steps * growth; i++) {
      const t = i / steps;
      const x = (1 - t) ** 2 * fork.x + 2 * t * (1 - t) * bend.x + t * t * bough.x;
      const y = (1 - t) ** 2 * fork.y + 2 * t * (1 - t) * bend.y + t * t * bough.y;
      disc(context, x + shift, y, thickness * (1 - 0.45 * t) + grow);
    }
  }
}

function paintTrunk(context: CanvasRenderingContext2D, { fork, ground }: Crown) {
  const bottom = ground - 2;
  for (let y = fork.y; y <= bottom; y++) {
    const t = (y - fork.y) / (bottom - fork.y);
    const half = Math.round(3.4 + 1.6 * t + 5 * t ** 6);
    const x = Math.round(fork.x);
    context.fillStyle = BARK_DARK;
    context.fillRect(x - half - 1, y, half * 2 + 3, 1);
    context.fillStyle = BARK;
    context.fillRect(x - half, y, half * 2 + 1, 1);
    context.fillStyle = BARK_LIGHT;
    context.fillRect(x - half + 1, y, 1 + Math.round(noise(y) * 1.5), 1);
    context.fillStyle = BARK_DARK;
    if (noise(y, 3) > 0.7) context.fillRect(x + Math.round(noise(y, 4) * half), y, 2, 1);
  }
}

export interface PaintOptions {
  /** 0 for a bare trunk, 1 for the full tree. */
  growth: number;
  /** Tier to show in colour, or null for all. */
  highlight: number | null;
}

export function paintCrown(canvas: HTMLCanvasElement, crown: Crown, options: PaintOptions) {
  const context = canvas.getContext("2d")!;
  const { growth, highlight } = options;
  paintScenery(context, crown);
  const reach = Math.min(1, growth * 1.8);
  for (const bough of crown.boughs) paintBough(context, crown, bough, reach);
  paintTrunk(context, crown);

  const spread = Math.max(0, (growth - 0.35) / 0.65);
  if (spread === 0) return;
  for (const [color, extra] of [[CANOPY_EDGE, 1.5], [CANOPY, 0]] as const) {
    context.fillStyle = color;
    for (const { x, y, radius } of crown.boughs) disc(context, x, y, radius * spread + extra - 1);
  }
  const { bright, faded } = sprites();
  for (const lit of [false, true]) {
    for (const bough of crown.boughs) {
      for (const leaf of bough.leaves) {
        if ((highlight === null || leaf.tier === highlight) !== lit) continue;
        if (leaf.depth > spread * 1.05) continue;
        const sprite = (lit ? bright : faded)[leaf.tier]!;
        context.drawImage(sprite, Math.round(leaf.x - sprite.width / 2), Math.round(leaf.y - sprite.height / 2));
      }
    }
  }
}
