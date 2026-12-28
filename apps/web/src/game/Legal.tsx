import type { Texts } from "../text";
import { useApp } from "../ui/app";
import { Sheet } from "./Sheet";

/** Name, address and contact of the operator, for a legal notice. Without the secret of the repository that holds them, there is none. */
const OPERATOR: string = import.meta.env.VITE_OPERATOR ?? "";

export const legalTitle = (t: Texts) => (OPERATOR ? t.legal.withNotice : t.legal.title);

/** What happens with the data of visitors, how to get in touch, and who runs the site if that is filled in. */
export function Legal({ onClose }: { onClose: () => void }) {
  const { t } = useApp();
  return (
    <Sheet label={legalTitle(t)} onClose={onClose}>
      <h2>{legalTitle(t)}</h2>
      {OPERATOR && (
        <section>
          <h3>{t.legal.operator}</h3>
          <address>{OPERATOR}</address>
        </section>
      )}
      {t.legal.privacy.map(({ title, text }) => (
        <section key={title}>
          <h3>{title}</h3>
          <p>{text}</p>
        </section>
      ))}
      <h3>{t.legal.contact}</h3>
      <p>
        {t.legal.contactHow}{" "}
        <a href="https://github.com/DuncDennis/umwelt/issues" target="_blank" rel="noreferrer">{t.legal.issues}</a>
      </p>
      <h3>{t.legal.policies}</h3>
      <ul>
        <li><a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noreferrer">GitHub</a></li>
        <li><a href="https://www.inaturalist.org/pages/privacy" target="_blank" rel="noreferrer">iNaturalist</a></li>
        <li><a href="https://aws.amazon.com/privacy/" target="_blank" rel="noreferrer">Amazon Web Services</a></li>
      </ul>
    </Sheet>
  );
}
