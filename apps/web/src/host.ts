/** The trial page cannot load from other sites. It has small photos of the demo finds with it. */
export const ONLINE = false as boolean;
export interface Pixels { image: CanvasImageSource; x: number; y: number; size: number }
const places = fetch(`${import.meta.env.BASE_URL}data/photos.json`).then((answer) => answer.json() as Promise<Record<string, [number, number, number]>>);
const sheets = new Map<number, Promise<HTMLImageElement>>();
const sheet = (no: number) => {
  if (!sheets.has(no)) sheets.set(no, (async () => {
    const image = new Image();
    image.src = `${import.meta.env.BASE_URL}data/photos-${no}.jpg`;
    await image.decode();
    return image;
  })());
  return sheets.get(no)!;
};
export async function loadPixels(_url: string, row: number): Promise<Pixels> {
  const place = (await places)[row];
  if (!place) throw new Error("no photo");
  return { image: await sheet(place[0]), x: place[1] * 150, y: place[2] * 150, size: 150 };
}
export const withPhoto = places.then((all) => new Set(Object.keys(all).map(Number)));
