import { useEffect, useState } from "react";

import { account } from "@/api/account";
import { fittune } from "@/api/fittune";
import { t } from "@/lib/i18n";
import { cachedPhoto, photoCacheKey } from "@/lib/photo-cache";

/**
 * Loads once the photo is about to scroll into view, from the device cache when it was seen before.
 * Object URLs stay in memory and are revoked when the photo is no longer shown. `ownerId` loads a
 * friend's shared photo instead of one of the user's own
 */
export function ProgressPhotoImage({
  id,
  ownerId,
  size = "thumb",
  alt = "Private progress photo",
  className = "",
}: {
  id: string;
  ownerId?: string;
  size?: "full" | "thumb";
  alt?: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (visible || !node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
    }, { rootMargin: "600px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, node]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    let objectUrl: string | null = null;
    const load = () => (ownerId ? account.friendPhotoBlob(ownerId, id, size) : fittune.photoBlob(id, size));
    void cachedPhoto(photoCacheKey(id, size, ownerId), load).then((blob) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => { if (active) setError(true); });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, ownerId, size, visible]);

  return url ? <img src={url} alt={alt} decoding="async" className={className} /> :
    <div ref={setNode} className={`flex items-center justify-center bg-muted text-xs text-muted-foreground ${className}`}>{error ? t("Photo unavailable") : t("Loading photo…")}</div>;
}
