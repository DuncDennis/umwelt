import type { Texts } from "../text";
import type { Country, PhotoFile } from "./country";

const PHOTO_HOST = "https://inaturalist-open-data.s3.amazonaws.com/photos";

export interface Credit {
  author: string;
  /** CC0, or a name such as CC BY-NC. Null when all rights are reserved. */
  licence: string | null;
  source: string;
}

/** A photo as the API of iNaturalist describes it. The address is the one of the small square. */
export interface OnlinePhoto extends Credit {
  url: string;
}

/** The licence codes of the API are written like cc-by-nc, and those of the photo file like CC-BY-NC. */
export function licenceName(code: string | null): string | null {
  return code === null ? null : code.toUpperCase().replace("CC-", "CC ");
}

/** A cut and recoloured photo is an adaptation, which some licences do not allow. */
export function mayAdapt({ licence }: Credit): boolean {
  return licence !== null && !licence.includes("ND");
}

/** Whether it lies where other sites may read its pixels. */
export const isOpenData = (url: string): boolean => url.startsWith(PHOTO_HOST);

/** A square with 75 pixels to each side, or the whole photo with up to 240, 500, 1024 or 2048. */
export type PhotoSize = "square" | "small" | "medium" | "large" | "original";

/** The address of the same photo in another size. */
export function sizedUrl(square: string, size: PhotoSize): string {
  return square.replace(/\/square\./, `/${size}.`);
}

export function photoUrl(
  country: Country,
  photos: PhotoFile,
  species: number,
  size: PhotoSize,
): string | undefined {
  const row = species - country.firstSpecies;
  const id = photos.id[row];
  return id ? `${PHOTO_HOST}/${id}/${size}.${photos.extension[row]}` : undefined;
}

export function photoCredit(country: Country, photos: PhotoFile, species: number): Credit | undefined {
  const row = species - country.firstSpecies;
  const id = photos.id[row];
  if (!id) return undefined;
  const source = `https://www.inaturalist.org/photos/${id}`;
  return { author: photos.credit[row]!, licence: licenceName(photos.licences[photos.licence[row]!]!), source };
}

export function creditText(t: Texts, { author, licence }: Pick<Credit, "author" | "licence">): string {
  if (licence === null) return t.photoReserved(author);
  return licence === "CC0" ? t.photoFree : t.photoCredit(author, licence);
}
