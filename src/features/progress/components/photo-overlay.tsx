import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils";

/** The shapes a workout photo is cropped to: tall portrait, portrait and square */
export const PHOTO_RATIOS = [
  { id: "5:8", value: 5 / 8 },
  { id: "2:3", value: 2 / 3 },
  { id: "1:1", value: 1 },
] as const;
export type PhotoRatioId = (typeof PHOTO_RATIOS)[number]["id"];

/** The supported shape closest to a photo's own, so photos taken before cropping still fit a known frame */
export function frameRatio(width: number, height: number): number {
  const ratio = width > 0 && height > 0 ? width / height : 1;
  return PHOTO_RATIOS.reduce<number>(
    (best, option) => (Math.abs(option.value - ratio) < Math.abs(best - ratio) ? option.value : best),
    PHOTO_RATIOS[0].value,
  );
}

export type OverlayStat = { label: string; value: string };

/**
 * A photo with the session's numbers laid over it, the way training apps share a workout: the
 * stats across the top and the athlete's handle in the bottom corner, each on a dark fade so they
 * read on any picture. `children` is the image, sized to fill the frame
 */
export function StatsOverlay({
  stats,
  handle,
  corner,
  ratio,
  className,
  children,
}: {
  stats: OverlayStat[];
  handle?: string;
  /** Shown in the bottom left, opposite the handle */
  corner?: ReactNode;
  ratio: number;
  className?: string;
  children: ReactNode;
}) {
  const style: CSSProperties = { aspectRatio: String(ratio) };
  return (
    <div className={cn("relative isolate overflow-hidden bg-black text-white", className)} style={style}>
      {children}
      <div className="pointer-events-none absolute inset-x-0 top-0 bg-linear-to-b from-black/80 via-black/40 to-transparent px-3 pt-4 pb-16 sm:px-5">
        <dl className="grid gap-2 text-center [text-shadow:0_1px_2px_rgb(0_0_0/60%)]" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
          {stats.map((stat) => (
            <div key={stat.label} className="min-w-0">
              <dt className="truncate text-xs font-medium text-white/85 sm:text-sm">{stat.label}</dt>
              <dd className="truncate text-xl font-bold tracking-tight tabular sm:text-2xl">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {handle || corner ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-linear-to-t from-black/75 to-transparent px-3 pt-14 pb-3 text-sm font-semibold [text-shadow:0_1px_2px_rgb(0_0_0/60%)] sm:px-5 sm:text-base">
          <span className="min-w-0">{corner}</span>
          {handle ? <span className="min-w-0 truncate">@{handle}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

/** Which part of a photo a crop keeps: the zoom over the largest fitting crop, and its centre as fractions of the photo */
export type Crop = { ratio: number; zoom: number; x: number; y: number };

/** The kept region in the photo's pixels: the largest `ratio` rectangle that fits, shrunk by `zoom` */
export function cropSize(width: number, height: number, ratio: number, zoom: number) {
  const fullWidth = width / height > ratio ? height * ratio : width;
  const w = fullWidth / Math.max(1, zoom);
  return { w, h: w / ratio };
}

/** Keeps the crop's centre where the whole crop stays on the photo */
export function clampCrop(crop: Crop, width: number, height: number): Crop {
  const { w, h } = cropSize(width, height, crop.ratio, crop.zoom);
  const clamp = (value: number, half: number) => Math.min(1 - half, Math.max(half, value));
  return { ...crop, x: clamp(crop.x, w / width / 2), y: clamp(crop.y, h / height / 2) };
}

/** Longest side of an uploaded photo; the API keeps at most 2048 px */
const MAX_SIDE = 2048;

/** Renders the crop of `image` to a JPEG, or `null` when the browser cannot draw it */
export async function cropImage(image: HTMLImageElement, crop: Crop): Promise<Blob | null> {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  if (!width || !height) return null;
  const { x, y } = clampCrop(crop, width, height);
  const { w, h } = cropSize(width, height, crop.ratio, crop.zoom);
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, x * width - w / 2, y * height - h / 2, w, h, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
}
