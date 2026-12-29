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
