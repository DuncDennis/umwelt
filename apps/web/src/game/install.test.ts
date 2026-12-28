import { expect, it } from "vitest";
import { browserOf } from "./install";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15";

it.each([
  [`${IPHONE} Version/27.0 Mobile/15E148 Safari/604.1`, 5, "safari27"],
  [`${IPHONE} Version/26.1 Mobile/15E148 Safari/604.1`, 5, "safari26"],
  [`${IPHONE} Version/18.7 Mobile/15E148 Safari/604.1`, 5, "safari"],
  [`${IPHONE} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`, 5, "chromeIos"],
  [`${IPHONE} FxiOS/145.0 Mobile/15E148 Safari/604.1`, 5, "otherIos"],
  [`${IPHONE} Mobile/15E148 Instagram 400.0.0`, 5, "insideIos"],
  [MAC, 5, "safari"],
  [MAC, 0, null],
  [`${ANDROID} Chrome/143.0.0.0 Mobile Safari/537.36`, 5, "chrome"],
  [`${ANDROID} SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`, 5, "samsung"],
  ["Mozilla/5.0 (Android 16; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0", 5, "otherAndroid"],
  ["Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36", 5, "insideAndroid"],
  ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36", 10, null],
] as const)("knows the browser of %s", (agent, touchPoints, browser) => {
  expect(browserOf(agent, touchPoints)).toBe(browser);
});
