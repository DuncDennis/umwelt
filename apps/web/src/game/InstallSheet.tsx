import { useApp } from "../ui/app";
import { Sheet } from "./Sheet";
import { useInstallPrompt, type Browser } from "./install";

/** How to put the app on the home screen, in the words of the browser that is open. */
export function InstallSheet({ browser, onClose }: { browser: Browser; onClose: () => void }) {
  const { t } = useApp();
  const install = useInstallPrompt();
  const ios = /ios|safari/i.test(browser);
  const inside = browser === "insideIos" || browser === "insideAndroid";
  return (
    <Sheet label={t.install.title} className="install" onClose={onClose}>
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="64" height="64" />
      <h2>{t.install.title}</h2>
      <p>{t.install.why}</p>
      {install ? (
        <button type="button" className="primary" onClick={() => void install().then(onClose, onClose)}>{t.install.now}</button>
      ) : (
        <ol>
          {t.install.steps[browser].map((step) => <li key={step}>{step}</li>)}
        </ol>
      )}
      {ios && !inside && <p>{t.install.separate}</p>}
      <p><small>{t.install.later}</small></p>
      <form method="dialog"><button className="quiet">{t.install.browser}</button></form>
    </Sheet>
  );
}
