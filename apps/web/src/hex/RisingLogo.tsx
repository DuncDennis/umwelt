import { woodcutOf } from "./woodcuts";

const KINGDOMS = [{ name: "Animalia", x: 43, y: 0 }, { name: "Plantae", x: 1, y: 71 }, { name: "Fungi", x: 85, y: 71 }];

/** The logo, whose three kingdoms come up one after the other. */
export const RisingLogo = () => (
  <svg className="rising-logo" viewBox="0 0 166 164" aria-hidden="true">
    {KINGDOMS.map(({ name, x, y }) => <image key={name} href={woodcutOf(name)} x={x} y={y} width="80" height="91" />)}
  </svg>
);
