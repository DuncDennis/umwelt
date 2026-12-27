import type { Texts } from "../text";
import type { Country, PhotoFile } from "./country";

const PHOTO_HOST = "https://inaturalist-open-data.s3.amazonaws.com/photos";

export interface Credit {
  author: string;
  /** Null when no rights are reserved. */
  licence: string | null;
  source: string;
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
  const licence = photos.licences[photos.licence[row]!]!;
  const source = `https://www.inaturalist.org/photos/${id}`;
  return { author: photos.credit[row]!, licence: licence === "CC0" ? null : licence.replace("CC-", "CC "), source };
}

export function creditText(t: Texts, { author, licence }: Credit): string {
  return licence === null ? t.photoFree : t.photoCredit(author, licence);
}
