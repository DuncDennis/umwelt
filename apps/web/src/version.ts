import { version } from "../package.json";

/** Changed only in package.json. */
export const VERSION: string = version;

/** Everything before 1.0.0 is a beta. */
export const BETA = VERSION.startsWith("0.");
