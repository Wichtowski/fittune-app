import { expect, it } from "vitest";

import { clampCrop, cropSize, frameRatio } from "./photo-overlay";

it("snaps any photo to the closest supported frame", () => {
  expect(frameRatio(1280, 2048)).toBe(5 / 8);
  expect(frameRatio(1536, 2048)).toBe(2 / 3);
  expect(frameRatio(2048, 1536)).toBe(1);
  expect(frameRatio(0, 0)).toBe(1);
});

it("keeps the largest crop of the shape and its zoom on the photo", () => {
  // A 4:3 landscape photo cropped square keeps its full height
  expect(cropSize(4000, 3000, 1, 1)).toEqual({ w: 3000, h: 3000 });
  // A 3:4 portrait cropped 5:8 keeps its full height
  expect(cropSize(3000, 4000, 5 / 8, 1)).toEqual({ w: 2500, h: 4000 });
  expect(cropSize(3000, 4000, 5 / 8, 2)).toEqual({ w: 1250, h: 2000 });
  const clamped = clampCrop({ ratio: 1, zoom: 1, x: 0, y: 0.9 }, 4000, 3000);
  expect(clamped.x).toBeCloseTo(0.375);
  expect(clamped.y).toBeCloseTo(0.5);
});
