import { t } from "@/lib/i18n";
import { useRegisterSW } from "virtual:pwa-register/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { applyUpdate, useUpdates, watchForUpdates } from "@/features/pwa/updates";

/**
 * Registers the service worker and offers new versions as a toast instead of reloading on
 * its own - an automatic reload in the middle of a set would be hostile
 */
export function UpdatePrompt() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registered) {
      if (registered) setRegistration(registered);
    },
  });

  useEffect(() => {
    if (registration) return watchForUpdates(registration);
  }, [registration]);

  useEffect(() => {
    useUpdates.setState({ registration, activate: updateServiceWorker });
  }, [registration, updateServiceWorker]);

  useEffect(() => {
    if (!needRefresh) return;
    toast(t("A new version of FitTune is ready"), {
      id: "pwa-update",
      duration: Number.POSITIVE_INFINITY,
      action: { label: t("Update"), onClick: () => applyUpdate(updateServiceWorker) },
    });
  }, [needRefresh, updateServiceWorker]);

  return null;
}
