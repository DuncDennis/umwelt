import { useApp } from "../ui/app";
import { Sheet } from "./Sheet";

/** Name, address and contact of the operator. They come from a secret of the repository, so that they are not in its history. */
const OPERATOR: string = import.meta.env.VITE_OPERATOR ?? "";

/** Who runs the site, and what happens with the data of its visitors. */
export function Legal({ onClose }: { onClose: () => void }) {
  const { t } = useApp();
  return (
    <Sheet label={t.legal.title} onClose={onClose}>
      <h2>{t.legal.title}</h2>
      <h3>{t.legal.operator}</h3>
      <address>{OPERATOR || t.legal.noOperator}</address>
      {t.legal.privacy.map(({ title, text }) => (
        <section key={title}>
          <h3>{title}</h3>
          <p>{text}</p>
        </section>
      ))}
      <h3>{t.legal.policies}</h3>
      <ul>
        <li><a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noreferrer">GitHub</a></li>
        <li><a href="https://www.inaturalist.org/pages/privacy" target="_blank" rel="noreferrer">iNaturalist</a></li>
        <li><a href="https://aws.amazon.com/privacy/" target="_blank" rel="noreferrer">Amazon Web Services</a></li>
      </ul>
    </Sheet>
  );
}
