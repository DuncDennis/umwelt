import { COASTS, FINDS, MAPS, setLab, useLab } from "./lab";

export function LabBar() {
  const lab = useLab();
  const menu = (name: "map" | "coast" | "finds", title: string, options: Record<string, string>) => (
    <label key={name}>{title}
      <select value={lab[name]} disabled={name === "coast" && lab.map === "today"} onChange={(event) => setLab({ [name]: event.target.value })}>
        {Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
  return <div className="lab">{menu("map", "Insects", MAPS)}{menu("coast", "Coasts", COASTS)}{menu("finds", "Finds", FINDS)}</div>;
}
