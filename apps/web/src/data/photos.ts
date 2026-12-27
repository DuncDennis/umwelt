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

/** Pixel art made from a photo is an adaptation, which some licences do not allow. */
export function mayAdapt({ licence }: Credit): boolean {
  return licence !== null && !licence.includes("ND");
}

/** The address of the same photo with up to 500 pixels per side. */
export function mediumUrl(square: string): string {
  return square.replace(/\/square\./, "/medium.");
}

export function photoUrl(
  country: Country,
  photos: PhotoFile,
  species: number,
  size: "square" | "medium",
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
