import { expect, test } from "vitest";
import { TEXTS } from "../text";
import { toDefaultPhoto } from "./defaultPhoto";
import { creditText, licenceName, mayAdapt, sourceOf } from "./photos";

const answer = (license_code: string | null) => toDefaultPhoto({
  id: 1,
  default_photo: {
    id: 7, url: "https://inaturalist-open-data.s3.amazonaws.com/photos/7/square.jpg", license_code,
    attribution: "(c) A. Player, all rights reserved", attribution_name: "A. Player",
  },
})!;

test("licences are named and credited", () => {
  expect(["cc0", "cc-by", "CC-BY-NC-SA", null].map(licenceName)).toEqual(["CC0", "CC BY", "CC BY-NC-SA", null]);
  expect(creditText(TEXTS.en, answer("cc0"))).toBe("Photo: no rights reserved (CC0)");
  expect(creditText(TEXTS.en, answer("cc-by-nc"))).toBe("Photo © A. Player, some rights reserved (CC BY-NC)");
  expect(creditText(TEXTS.en, answer(null))).toBe("Photo © A. Player, all rights reserved");
});

test("only photos that may be changed become pixel art", () => {
  expect(["cc0", "cc-by", "cc-by-nc-sa", "cc-by-nd", "cc-by-nc-nd", null].map((code) => mayAdapt(answer(code))))
    .toEqual([true, true, true, false, false, false]);
});

test("a taxon may have no photo", () => {
  expect(toDefaultPhoto({ id: 1, default_photo: null })).toBeNull();
});

test("every image asks for a photo in the same way", () => {
  // Other ways would make the browser keep a file that an icon may not read.
  expect(sourceOf(answer("cc0").url, "medium")).toEqual({ src: "https://inaturalist-open-data.s3.amazonaws.com/photos/7/medium.jpg?pixels", crossOrigin: "anonymous" });
  // This host lets nobody read the pixels, and a photo that is asked for with `crossOrigin` would not show.
  expect(sourceOf("https://static.inaturalist.org/photos/7/square.jpg", "small")).toEqual({ src: "https://static.inaturalist.org/photos/7/small.jpg" });
});
