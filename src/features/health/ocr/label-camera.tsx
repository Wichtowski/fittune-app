import { useEffect, useRef, useState } from "react";

import type { Crop } from "./image";
import { cameraProblem, missingCamera, type Problem } from "../scanner/camera";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** The frame the table is lined up in; the same shares of the photo become its starting crop */
export const GUIDE: Crop = { left: 6, top: 10, right: 94, bottom: 90 };

/**
 * A still photo from the back camera. Unlike a barcode, a table is read from one sharp shot, so
 * nothing is scanned until the user takes it. The camera stops as soon as this closes
 */
export function LabelCamera({ onCapture, onClose }: { onCapture: (photo: Blob) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<Problem | null>(missingCamera);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (problem) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    void (async () => {
      try {
        const granted = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
        if (stopped || !video.current) {
          granted.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = granted;
        video.current.srcObject = granted;
        await video.current.play();
      } catch (error) {
        const next = await cameraProblem(error, t("FitTune needs the camera to photograph the label."));
        if (!stopped) setProblem(next);
      }
    })();
    return () => {
      stopped = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [problem, attempt]);

  const capture = () => {
    const source = video.current;
    if (!source) return;
    const canvas = document.createElement("canvas");
    canvas.width = source.videoWidth;
    canvas.height = source.videoHeight;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
    canvas.toBlob((photo) => { if (photo) onCapture(photo); }, "image/jpeg", 0.92);
  };

  if (problem) {
    return (
      <div className="grid gap-3">
        <div role="alert" className="grid gap-1 rounded-xl border border-dashed p-4 text-center text-sm">
          <p className="font-medium">{problem.message}</p>
          {problem.hint ? <p className="text-muted-foreground">{problem.hint}</p> : null}
        </div>
        <div className={problem.retry ? "grid grid-cols-2 gap-2" : "grid"}>
          <Button type="button" variant="secondary" onClick={onClose}>{t("Back")}</Button>
          {problem.retry ? (
            <Button type="button" onClick={() => { setProblem(null); setReady(false); setAttempt((n) => n + 1); }}>
              {problem.retry === "allow" ? t("Allow camera") : t("Try again")}
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      {/* Sized by the picture itself, so the frame's percentages match the photo's */}
      <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded-xl bg-black">
        <video ref={video} className="block max-h-[55dvh] max-w-full" muted playsInline aria-label={t("Camera")} onLoadedMetadata={() => setReady(true)} />
        <div aria-hidden className="pointer-events-none absolute rounded-lg border-2 border-white/90" style={{ left: `${GUIDE.left}%`, top: `${GUIDE.top}%`, width: `${GUIDE.right - GUIDE.left}%`, height: `${GUIDE.bottom - GUIDE.top}%` }} />
      </div>
      <p className="text-center text-xs text-muted-foreground">{t("Fit the whole nutrition table in the frame, including its header.")}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>{t("Back")}</Button>
        <Button type="button" disabled={!ready} onClick={capture}>{t("Capture")}</Button>
      </div>
    </div>
  );
}
