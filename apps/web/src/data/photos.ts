import type { Country, PhotoFile } from "./country";

const PHOTO_HOST = "https://inaturalist-open-data.s3.amazonaws.com/photos";

export interface Credit {
  text: string;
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
  if (licence === "CC0") return { text: "Photo: no rights reserved (CC0)", source };
  return { text: `Photo © ${photos.credit[row]}, some rights reserved (${licence.replace("CC-", "CC ")})`, source };
}
