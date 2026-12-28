import { type PointerEvent, type RefObject, useRef, useState } from "react";

import { clampCrop, type Crop, cropSize, type OverlayStat, PHOTO_RATIOS, StatsOverlay } from "./photo-overlay";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Frames a chosen photo in one of the supported shapes. Drag to move it, use the slider to zoom,
 * and see it with the workout's stats over it exactly as the feed will show it
 */
export function PhotoCropper({
  src,
  crop,
  onChange,
  stats,
  handle,
  imageRef,
}: {
  src: string;
  crop: Crop;
  onChange: (crop: Crop) => void;
  stats: OverlayStat[];
  handle?: string;
  imageRef: RefObject<HTMLImageElement | null>;
}) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const drag = useRef<{ pointer: number; x: number; y: number; crop: Crop; width: number; height: number } | null>(null);
  const update = (next: Crop) => onChange(size ? clampCrop(next, size.width, size.height) : next);
  const region = size ? cropSize(size.width, size.height, crop.ratio, crop.zoom) : null;
  // Percentages of the frame, so the preview needs no measuring and follows any frame size
  const placement = size && region
    ? {
        width: `${(size.width / region.w) * 100}%`,
        height: `${(size.height / region.h) * 100}%`,
        left: `${50 - crop.x * (size.width / region.w) * 100}%`,
        top: `${50 - crop.y * (size.height / region.h) * 100}%`,
      }
    : undefined;

  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (!size || !region) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      crop,
      // On-screen size of the whole photo
      width: (bounds.width * size.width) / region.w,
      height: (bounds.height * size.height) / region.h,
    };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    update({
      ...current.crop,
      x: current.crop.x - (event.clientX - current.x) / current.width,
      y: current.crop.y - (event.clientY - current.y) / current.height,
    });
  };
  const end = () => {
    drag.current = null;
  };

  return (
    <div className="grid gap-3">
      <div role="group" aria-label={t("Photo shape")} className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
        {PHOTO_RATIOS.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={crop.ratio === option.value}
            onClick={() => update({ ...crop, ratio: option.value })}
            className="h-9 rounded-md text-sm font-semibold tabular text-muted-foreground transition-colors aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
          >
            {option.id}
          </button>
        ))}
      </div>
      <div
        className={cn("touch-none select-none", size ? "cursor-grab active:cursor-grabbing" : "")}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <StatsOverlay stats={stats} handle={handle} ratio={crop.ratio} className="rounded-lg">
          <img
            ref={imageRef}
            src={src}
            alt={t("Photo preview")}
            draggable={false}
            onLoad={(event) => {
              const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
              if (width && height) {
                setSize({ width, height });
                onChange(clampCrop(crop, width, height));
              }
            }}
            className={cn("absolute max-w-none", placement ? "" : "inset-0 size-full object-cover")}
            style={placement}
          />
        </StatsOverlay>
      </div>
      <label className="flex items-center gap-3 text-sm">
        <span className="shrink-0 text-muted-foreground">{t("Zoom")}</span>
        <input
          type="range"
          min={1}
          max={3}
          step={0.01}
          value={crop.zoom}
          onChange={(event) => update({ ...crop, zoom: Number(event.target.value) })}
          className="w-full accent-primary"
        />
      </label>
    </div>
  );
}
