import { create } from "zustand";

/** The registered service worker, shared so the profile can check for and apply a new version */
export const useUpdates = create<{
  registration: ServiceWorkerRegistration | null;
  activate: ((reload: boolean) => Promise<void>) | null;
}>(() => ({ registration: null, activate: null }));

/**
 * Asks the server for a new version on request. "ready" means it is downloaded and waiting to
 * take over. Throws when the server cannot be reached or the download does not install
 */
export async function checkForUpdate(registration: ServiceWorkerRegistration): Promise<"ready" | "current"> {
  await registration.update();
  const worker = registration.installing;
  if (worker) {
    if (worker.state === "installing") {
      await new Promise((resolve) => worker.addEventListener("statechange", resolve, { once: true }));
    }
    if ((worker.state as ServiceWorkerState) === "redundant") throw new Error("The new version did not install");
  }
  return registration.waiting ? "ready" : "current";
}

/** Long sessions still hear about new versions */
const HOURLY = 60 * 60 * 1000;
/** Time for the new version to take over before reloading anyway */
const TAKEOVER_TIMEOUT_MS = 2000;

/**
 * Asks the server for a new app version now, whenever the app comes back to the foreground or
 * online, and hourly. An installed app on iOS resumes instead of reloading, so without the
 * foreground check it would learn about a new version only much later. Returns a cleanup
 */
export function watchForUpdates(registration: ServiceWorkerRegistration): () => void {
  const check = () => {
    if (navigator.onLine === false) return;
    // A failed check (offline, server down) is simply retried by the next one
    registration.update().catch(() => {});
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") check();
  };

  check();
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", check);
  const timer = window.setInterval(check, HOURLY);
  return () => {
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("online", check);
    window.clearInterval(timer);
  };
}

/**
 * Switches to the waiting version. The page normally reloads once it takes over, but iOS
 * sometimes never reports the takeover, so it reloads itself after a moment regardless
 */
export function applyUpdate(activate: (reload: boolean) => Promise<void>, reload: () => void = () => window.location.reload()) {
  window.setTimeout(reload, TAKEOVER_TIMEOUT_MS);
  // The reload timer also recovers when activation fails
  void activate(true).catch(() => {});
}
