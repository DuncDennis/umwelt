import { creditText, type OnlinePhoto } from "../data/photos";
import { useApp } from "../ui/app";

/** Who took a photo and under which licence, with a link to it. */
export function PhotoCredit({ photo }: { photo: OnlinePhoto }) {
  const { t } = useApp();
  return <a href={photo.source} target="_blank" rel="noreferrer">{creditText(t, photo)}</a>;
}
