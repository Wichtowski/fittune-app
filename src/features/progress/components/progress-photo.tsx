import { useEffect, useState } from "react";

import { account } from "@/api/account";
import { fittune } from "@/api/fittune";
import { t } from "@/lib/i18n";

/**
 * Object URLs stay in memory and are revoked when the photo is no longer shown. `ownerId` loads a
 * friend's shared photo instead of one of the user's own. `lazy` waits until the photo is about to
 * scroll into view, for long feeds of full-size photos
 */
export function ProgressPhotoImage({
  id,
  ownerId,
  size = "thumb",
  alt = "Private progress photo",
  className = "",
  lazy = false,
}: {
  id: string;
  ownerId?: string;
  size?: "full" | "thumb";
  alt?: string;
  className?: string;
  lazy?: boolean;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [visible, setVisible] = useState(() => !lazy || typeof IntersectionObserver === "undefined");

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
    const blob = ownerId ? account.friendPhotoBlob(ownerId, id, size) : fittune.photoBlob(id, size);
    void blob.then((blob) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => { if (active) setError(true); });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, ownerId, size, visible]);

  return url ? <img src={url} alt={alt} className={className} /> :
    <div ref={setNode} className={`flex items-center justify-center bg-muted text-xs text-muted-foreground ${className}`}>{error ? t("Photo unavailable") : t("Loading photo…")}</div>;
}
