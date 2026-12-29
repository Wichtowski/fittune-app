import { expect, it } from "vitest";

import getCore from "../../../../node_modules/tesseract.js/src/worker-script/browser/getCore.js?raw";
import prepare from "../../../../scripts/prepare-ocr.mjs?raw";

/** A core Tesseract asks for and the build does not ship fails every on-device read */
it("ships every LSTM core Tesseract can ask a browser for", () => {
  const requested = [...getCore.matchAll(/tesseract-core[a-z-]*-lstm\.wasm\.js/g)].map(([name]) => name);

  expect(requested.length).toBeGreaterThan(0);
  for (const name of requested) expect(prepare).toContain(`"${name}"`);
});
