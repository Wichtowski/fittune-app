import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PhotoCropper } from "./photo-cropper";
import { type Crop, cropImage, frameRatio, type OverlayStat, PHOTO_RATIOS, StatsOverlay } from "./photo-overlay";
import { ProgressPhotoImage } from "./progress-photo";
import { fittune } from "@/api/fittune";
import { queryKeys } from "@/api/query-keys";
import { Button } from "@/components/ui/button";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { t } from "@/lib/i18n";
import { forgetPhoto } from "@/lib/photo-cache";

export const photoKeys = { all: ["progress-photos"] as const, workout: (id: string) => ["progress-photos", "workout", id] as const };

const initialCrop = (): Crop => ({ ratio: PHOTO_RATIOS[0].value, zoom: 1, x: 0.5, y: 0.5 });

/** The workout's numbers and the user's handle, laid over its photos as friends see them */
export type PhotoOverlay = { stats: OverlayStat[]; handle?: string };

export function WorkoutPhotos({ workoutId, justCompleted, waitingForSync, overlay }: { workoutId: string; justCompleted: boolean; waitingForSync: boolean; overlay?: PhotoOverlay }) {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const photos = useQuery({ queryKey: photoKeys.workout(workoutId), queryFn: () => fittune.listPhotos(workoutId), enabled: !waitingForSync });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [crop, setCrop] = useState<Crop>(initialCrop);
  const [uploadId, setUploadId] = useState(() => crypto.randomUUID());
  const [progress, setProgress] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const upload = useMutation({
    mutationFn: async () => {
      // Browsers that cannot draw the photo upload it as chosen, and the API keeps its shape
      const cropped = image.current ? await cropImage(image.current, crop) : null;
      const photo = cropped ? new File([cropped], "photo.jpg", { type: "image/jpeg" }) : file!;
      return fittune.uploadPhoto(uploadId, photo, workoutId, setProgress);
    },
    onSuccess: () => {
      setFile(null);
      setPreview(null);
      setUploadId(crypto.randomUUID());
      setProgress(0);
      void queryClient.invalidateQueries({ queryKey: photoKeys.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.friends.home });
      toast.success(t("Photo saved"));
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : t("Photo upload failed")),
  });
  const remove = useMutation({
    mutationFn: fittune.deletePhoto,
    onSuccess: (_, id) => {
      void forgetPhoto(id);
      void queryClient.invalidateQueries({ queryKey: photoKeys.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.friends.home });
      toast.success(t("Photo deleted"));
    },
    onError: () => toast.error(t("Couldn't delete the photo")),
  });
  const choose = (selected?: File) => {
    if (!selected || upload.isPending) return;
    if (selected.size > 10 * 1024 * 1024) { toast.error(t("Choose an image under 10 MB")); return; }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
    setCrop((current) => ({ ...initialCrop(), ratio: current.ratio }));
    setUploadId(crypto.randomUUID());
    setProgress(0);
  };
  const reset = () => {
    setFile(null); setPreview(null); setProgress(0);
  };
  const stats = overlay?.stats ?? [];

  return <section className="mt-6 rounded-xl border bg-card p-4" aria-label={t("Workout photos")}>
    <h2 className="font-display text-xl font-bold tracking-wide uppercase">{t("Workout photos")}</h2>
    <p className="mt-1 text-sm text-muted-foreground">{t("Shown on your feed with this workout's stats. Friends see it only if you share photos.")}</p>
    {justCompleted && !skipped && !file ? <Button variant="ghost" size="sm" onClick={() => setSkipped(true)}>{t("Skip for now")}</Button> : null}
    {skipped ? <Button className="mt-3" size="sm" variant="secondary" onClick={() => setSkipped(false)}>{t("Add photo")}</Button> : <div className="mt-3 flex flex-wrap gap-2">
      <input ref={camera} type="file" accept="image/*" capture="user" className="sr-only" aria-label={t("Take progress photo")} disabled={upload.isPending} onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ""; }} />
      <input ref={library} type="file" accept="image/*" className="sr-only" aria-label={t("Choose progress photo")} disabled={upload.isPending} onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ""; }} />
      <Button size="sm" variant="secondary" disabled={upload.isPending} onClick={() => camera.current?.click()}>{t("Take photo")}</Button>
      <Button size="sm" variant="secondary" disabled={upload.isPending} onClick={() => library.current?.click()}>{t("Choose from library")}</Button>
    </div>}
    {preview ? <div className="mt-4 max-w-sm">
      <PhotoCropper src={preview} crop={crop} onChange={setCrop} stats={stats} handle={overlay?.handle} imageRef={image} />
      <div className="mt-3 flex gap-2">
        <Button size="sm" onClick={() => upload.mutate()} disabled={!online || waitingForSync || upload.isPending}>{t("Save photo")}</Button>
        <Button size="sm" variant="ghost" onClick={reset} disabled={upload.isPending}>{t("Retake or cancel")}</Button>
      </div>
      {upload.isPending ? <p className="mt-1 text-sm">{t("Uploading {percent}%…", { percent: progress })}</p> : null}
      {!online || waitingForSync ? <p className="mt-1 text-sm text-muted-foreground">{t("Connect and let the workout sync, then save this photo. You can also return later and choose it again.")}</p> : null}
    </div> : null}
    {photos.data?.length ? <ul className="mt-4 grid max-w-sm gap-4">
      {photos.data.map((photo) => <li key={photo.id}>
        <StatsOverlay stats={stats} handle={overlay?.handle} ratio={frameRatio(photo.width, photo.height)} className="rounded-lg">
          <ProgressPhotoImage id={photo.id} size="full" alt={t("Workout photo")} className="absolute inset-0 size-full object-cover" />
        </StatsOverlay>
        <div className="mt-1 flex items-center justify-between">
          <p className="text-xs text-muted-foreground">{new Date(photo.taken_at).toLocaleDateString()}</p>
          <Button size="sm" variant="ghost" disabled={remove.isPending || !online} onClick={() => { if (window.confirm(t("Delete this photo?"))) remove.mutate(photo.id); }}>{t("Delete")}</Button>
        </div>
      </li>)}
    </ul> : null}
  </section>;
}

export function ProgressGallery() {
  const photos = useInfiniteQuery({ queryKey: photoKeys.all, queryFn: ({ pageParam }) => fittune.listPhotos(undefined, pageParam), initialPageParam: 0,
    getNextPageParam: (lastPage, pages) => lastPage.length === 100 ? pages.length * 100 : undefined });
  const items = photos.data?.pages.flat() ?? [];
  const [selected, setSelected] = useState<string[]>([]);
  return <section className="mt-8" aria-label="Progress photo gallery">
    <h2 className="font-display text-xl font-bold tracking-wide uppercase">Progress photos</h2>
    <p className="text-sm text-muted-foreground">Select two photos to compare. Only you can see them.</p>
    {selected.length === 2 ? <div className="mt-4 grid grid-cols-2 gap-3">
      {selected.map((id) => <ProgressPhotoImage key={id} id={id} size="full" className="max-h-[34rem] w-full rounded-xl object-contain" />)}
    </div> : null}
    {items.length ? <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
      {items.map((photo) => <button key={photo.id} type="button" aria-pressed={selected.includes(photo.id)}
        className={`overflow-hidden rounded-xl border-2 ${selected.includes(photo.id) ? "border-primary" : "border-transparent"}`}
        onClick={() => setSelected((current) => current.includes(photo.id) ? current.filter((id) => id !== photo.id) : [...current.slice(-1), photo.id])}>
        <ProgressPhotoImage id={photo.id} className="aspect-square w-full object-cover" />
      </button>)}
    </div> : <p className="mt-4 text-sm text-muted-foreground">{photos.isPending ? "Loading photos…" : photos.isError ? "Could not load photos." : "Add a photo after a workout to start your gallery."}</p>}
    {photos.hasNextPage ? <Button className="mt-4" variant="secondary" disabled={photos.isFetchingNextPage} onClick={() => void photos.fetchNextPage()}>Load more photos</Button> : null}
  </section>;
}
