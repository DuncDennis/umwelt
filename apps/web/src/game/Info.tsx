import { useApp } from "../ui/app";
import { Sheet } from "./Sheet";

/** What the game is about. The text is a placeholder for now. The credits below it have to stay. */
export function Info({ onClose }: { onClose: () => void }) {
  const { t } = useApp();
  return (
    <Sheet label={t.info.title} onClose={onClose}>
      <h2>{t.info.title}</h2>
      <p>{t.info.placeholder}</p>
      <h3>{t.info.sources}</h3>
      <p>{t.info.data}</p>
      <p>
        {t.info.icons}{" "}
        <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>,{" "}
        <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>,{" "}
        {t.info.redrawn}
      </p>
      <p>{t.info.notAffiliated}</p>
    </Sheet>
  );
}
