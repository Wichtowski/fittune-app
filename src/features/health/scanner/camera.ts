import { t } from "@/lib/i18n";

/** Why the camera is not showing a picture, and whether asking again can help */
export type Problem = { message: string; hint?: string; retry?: "allow" | "again" };

/** Browsers only offer the camera on secure (https or localhost) pages */
export const missingCamera = (): Problem | null =>
  typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia
    ? { message: t("The camera needs a secure (https) connection, or this browser has no camera access.") }
    : null;

/**
 * Camera errors in words a user can act on. A dismissed prompt can be shown again; a site the
 * user blocked cannot, browsers only re-ask once it is allowed in the site settings.
 * `needed` says what the camera is for when the user turned the prompt down
 */
export async function cameraProblem(error: unknown, needed: string): Promise<Problem> {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotFoundError" || name === "OverconstrainedError") return { message: t("No camera found on this device.") };
  if (name === "NotAllowedError" || name === "SecurityError") {
    let state: PermissionState | undefined;
    try {
      state = (await navigator.permissions?.query({ name: "camera" as PermissionName }))?.state;
    } catch {
      // Safari and older browsers cannot query the camera permission
    }
    if (state === "denied") {
      return {
        message: t("Camera access is blocked for this site."),
        hint: t("Allow the camera for FitTune in your browser's site settings, then try again."),
        retry: "again",
      };
    }
    return { message: needed, retry: "allow" };
  }
  if (name === "NotReadableError") return { message: t("Another app is using the camera. Close it and try again."), retry: "again" };
  return { message: t("The camera could not start."), retry: "again" };
}
