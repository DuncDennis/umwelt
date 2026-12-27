export type Rgb = readonly [number, number, number];
export type Lab = readonly [number, number, number];

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const toGamma = (value: number) => (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055);
const toLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);

/** OKLab, a colour space in which equal steps look equally large. Input is 0 to 255. */
export function labOf([red, green, blue]: Rgb): Lab {
  const [r, g, b] = [toLinear(red / 255), toLinear(green / 255), toLinear(blue / 255)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.4072456426 * m - 0.4328057986 * s,
  ];
}

function rgbOf([L, a, b]: Lab): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((value) => Math.round(255 * toGamma(clamp(value)))) as unknown as Rgb;
}

/** A CSS colour from lightness (0 to 1), chroma (0 to about 0.3) and hue in degrees. */
export function lch(lightness: number, chroma: number, hue: number): string {
  const angle = (hue * Math.PI) / 180;
  return `rgb(${rgbOf([lightness, chroma * Math.cos(angle), chroma * Math.sin(angle)]).join(" ")})`;
}

/** The inks for species portraits. Shadows are violet, never black. */
const INKS = [
  "1d1030", "2e1a47", "43315f", "5f5478", "8a80a0", "b5adc6", "d9d2e6", "f8f4fc",
  "0f3a38", "14614c", "2f8f5b", "7fba4e", "c3dc6a",
  "fbd63a", "f3a01f", "db641f", "9a3c1c", "571f22",
  "cf2f3c", "ef5f7c", "f8abba",
  "6b4636", "a07650", "d5b388",
  "1f3f8f", "2f74d0", "6fb2ee", "c3e2f6", "1a8f96",
  "6a35a8", "a66ad8",
].map((hex) => {
  const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;
  return { css: `#${hex}`, lab: labOf(rgb) };
});

const DITHER = 0.045;
const VIVID = 1.25;

/**
 * The closest ink for a colour. Cells of a hexagonal grid fall into three sets that
 * never touch themselves, so shades between two inks mix as a three-step dither.
 */
export function inkFor(rgb: Rgb, q: number, r: number, dither: boolean): string {
  const [L, a, b] = labOf(rgb);
  const set = (((q - r) % 3) + 3) % 3;
  const light = L + (dither ? (set - 1) * DITHER : 0);
  let best = INKS[0]!;
  let least = Infinity;
  for (const ink of INKS) {
    const off = (ink.lab[0] - light) ** 2 + (ink.lab[1] - a * VIVID) ** 2 * 2 + (ink.lab[2] - b * VIVID) ** 2 * 2;
    if (off < least) [best, least] = [ink, off];
  }
  return best.css;
}
