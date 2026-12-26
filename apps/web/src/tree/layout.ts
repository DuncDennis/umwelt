/** Lays out the crown of the tree. All lengths are in art pixels, not screen pixels. */

export interface BoughInput {
  key: string;
  /** Tier index of every species on this bough, in any order. */
  tiers: number[];
}

export interface Leaf {
  x: number;
  y: number;
  tier: number;
  /** Which of the bough's species this leaf stands for, by position in `tiers`. */
  species: number;
  /** 0 at the centre of its bough, 1 at the edge. */
  depth: number;
}

export interface Bough {
  key: string;
  x: number;
  y: number;
  radius: number;
  /** Share of the crown's species, from 0 to 1. */
  weight: number;
  leaves: Leaf[];
}

export interface Crown {
  width: number;
  height: number;
  speciesPerLeaf: number;
  fork: { x: number; y: number };
  ground: number;
  boughs: Bough[];
}

const SCALES = [1, 2, 5, 10, 20, 50, 100, 200];
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const LEAF_GAP = 3.1;
/** Leaves start outside the picture in the middle of the bough. */
const HOLE = 13;
const LABEL_SPACE = 9;
const TRUNK = 30;

/** Every nth species, so that the tiers keep their proportions. */
function sample(tiers: number[], speciesPerLeaf: number): number[] {
  const order = tiers.map((_, i) => i).sort((a, b) => tiers[a]! - tiers[b]! || a - b);
  const count = Math.max(1, Math.round(order.length / speciesPerLeaf));
  return Array.from({ length: count }, (_, i) => order[Math.floor(((i + 0.5) * order.length) / count)]!);
}

function radiusFor(leaves: number): number {
  return Math.sqrt(HOLE * HOLE + leaves * LEAF_GAP * LEAF_GAP) + 3;
}

export function layoutCrown(inputs: BoughInput[], width: number, height: number): Crown {
  const ground = height - 9;
  const crownBottom = ground - TRUNK;
  const fork = { x: width / 2, y: crownBottom + 6 };
  const total = inputs.reduce((sum, input) => sum + input.tiers.length, 0);
  const room = width * crownBottom * 0.62;

  let speciesPerLeaf = SCALES.at(-1)!;
  for (const scale of SCALES) {
    const area = inputs.reduce((sum, { tiers }) => {
      const r = radiusFor(Math.max(1, Math.round(tiers.length / scale)));
      return sum + Math.PI * r * (r + LABEL_SPACE / 2);
    }, 0);
    const widest = Math.max(0, ...inputs.map(({ tiers }) => radiusFor(tiers.length / scale)));
    if (area <= room && widest * 2 <= Math.min(width, crownBottom) * 0.8) {
      speciesPerLeaf = scale;
      break;
    }
  }

  const picked = inputs.map(({ tiers }) => sample(tiers, speciesPerLeaf));
  const radii = picked.map((leaves) => radiusFor(leaves.length));
  // A small crown is spread out to use the room that it leaves.
  const used = radii.reduce((sum, r) => sum + Math.PI * r * (r + LABEL_SPACE / 2), 0);
  const spread = Math.min(1.4, Math.max(1, Math.sqrt(room / used)));
  const spots = place(radii.map((r) => r * spread), width, crownBottom);
  const boughs = inputs.map(({ key, tiers }, b): Bough => {
    const { x, y } = spots[b]!;
    const radius = radii[b]!;
    const leaves = picked[b]!.map((species, i): Leaf => {
      const distance = Math.sqrt(HOLE * HOLE + (i + 0.5) * LEAF_GAP * LEAF_GAP);
      const angle = i * GOLDEN_ANGLE + b;
      return {
        x: x + distance * Math.cos(angle),
        y: y + distance * Math.sin(angle),
        tier: tiers[species]!,
        species,
        depth: distance / radius,
      };
    });
    return { key, x, y, radius, weight: total ? tiers.length / total : 0, leaves };
  });
  return { width, height, speciesPerLeaf, fork, ground, boughs };
}

/** Pushes circles apart until they fit side by side, starting from a fan above the trunk. */
function place(radii: number[], width: number, bottom: number) {
  const centre = { x: width / 2, y: bottom * 0.5 };
  // The largest goes in the middle and the others alternate to its left and right.
  const seats = radii.map((radius, i) => {
    const side = i % 2 === 0 ? 1 : -1;
    const step = Math.ceil(i / 2) / Math.max(1, Math.ceil((radii.length - 1) / 2));
    const angle = -Math.PI / 2 + side * step * Math.PI * 0.62;
    const reach = i === 0 && radii.length > 2 ? 0 : 1;
    return {
      radius,
      x: centre.x + reach * Math.cos(angle) * width * 0.36,
      y: centre.y + reach * Math.sin(angle) * bottom * 0.36,
    };
  });
  for (let round = 0; round < 400; round++) {
    const pull = 0.02 * (1 - round / 400);
    for (const a of seats) {
      a.x += (centre.x - a.x) * pull;
      a.y += (centre.y - a.y) * pull;
    }
    for (let i = 0; i < seats.length; i++) {
      for (let j = i + 1; j < seats.length; j++) {
        const a = seats[i]!;
        const b = seats[j]!;
        const dx = b.x - a.x || 0.01;
        const dy = b.y - a.y || 0.01;
        const distance = Math.hypot(dx, dy);
        // Labels hang below, so circles need more room above one another.
        const gap = 1 + LABEL_SPACE * Math.abs(dy / distance);
        const overlap = a.radius + b.radius + gap - distance;
        if (overlap <= 0) continue;
        const shareOfA = b.radius / (a.radius + b.radius);
        a.x -= (dx / distance) * overlap * shareOfA;
        a.y -= (dy / distance) * overlap * shareOfA;
        b.x += (dx / distance) * overlap * (1 - shareOfA);
        b.y += (dy / distance) * overlap * (1 - shareOfA);
      }
    }
    for (const a of seats) {
      a.x = Math.min(width - a.radius - 1, Math.max(a.radius + 1, a.x));
      a.y = Math.min(bottom - a.radius - 2, Math.max(a.radius + 1, a.y));
    }
  }
  return seats;
}
