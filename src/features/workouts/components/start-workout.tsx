import { t } from "@/lib/i18n";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CloudDownloadIcon, PlayIcon, RotateCcwIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { createWorkout, workoutFromPrevious } from "../draft";
import { useWorkoutStore } from "../store";
import { placesQuery } from "@/api/places";
import { BrowseExercisesLink } from "@/features/exercises/components/browse-exercises-link";
import { workoutQuery, workoutsInfiniteQuery } from "@/api/workouts";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { PlacePicker } from "@/features/places/components/place-picker";
import { useSession } from "@/features/auth/session";
import { startingPlace } from "@/features/places/select";
import { formatDay } from "@/lib/format";

export function StartWorkout() {
  const [pickedPlaceId, setPickedPlaceId] = useState<string | null>(null);
  const start = useWorkoutStore((state) => state.start);
  const queryClient = useQueryClient();
  const places = useQuery(placesQuery());
  const recent = useInfiniteQuery(workoutsInfiniteQuery("completed"));
  const remote = useInfiniteQuery(workoutsInfiniteQuery("in_progress"));
  const lastWorkout = recent.data?.pages[0]?.items[0];
  const unfinished = remote.data?.pages[0]?.items[0];
  // Every new workout needs a place, so the exercise picker can match the equipment there
  const place = startingPlace(places.data ?? [], pickedPlaceId, lastWorkout?.place?.id);

  const load = useMutation({
    networkMode: "always",
    mutationFn: async (id: string) => {
      const token = useSession.getState().token;
      return { workout: await queryClient.fetchQuery(workoutQuery(id)), token };
    },
    onError: () => toast.error(t("Couldn't load that workout. Check your connection.")),
  });

  const repeatLast = () => {
    if (!lastWorkout || load.isPending) return;
    load.mutate(lastWorkout.id, { onSuccess: ({ workout, token }) => {
      if (place && useSession.getState().token === token) start({ ...workoutFromPrevious(workout), place });
    } });
  };

  const continueRemote = () => {
    if (!unfinished || load.isPending) return;
    load.mutate(unfinished.id, { onSuccess: ({ workout, token }) => {
      if (useSession.getState().token === token) start({ ...workout, syncedRevision: workout.revision, failedRevision: null, syncError: null });
    } });
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t("Workout")} eyebrow={t("Ready when you are")} />

      <PlacePicker value={place} onChange={(picked) => setPickedPlaceId(picked.id)} />

      <div className="grid gap-3">
        {unfinished ? (
          <button
            type="button"
            disabled={load.isPending}
            onClick={continueRemote}
            className="flex items-center gap-3 rounded-2xl border border-endurance/40 bg-endurance/10 p-4 text-left"
          >
            <CloudDownloadIcon className="size-6 text-endurance-strong" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t("Continue “")}{unfinished.title}”</span>
              <span className="block text-sm text-muted-foreground">{t("Started")}{" "}{formatDay(unfinished.started_at)}{" "}{t("on another device")}{" "}</span>
            </span>
          </button>
        ) : null}

        <Button size="lg" className="h-16 text-lg" disabled={!place || load.isPending} onClick={() => place && start(createWorkout({ place }))}>
          <PlayIcon className="fill-current" aria-hidden />{" "}{t("Start workout")}{" "}</Button>

        {lastWorkout ? (
          <Button size="lg" variant="secondary" disabled={!place || load.isPending} onClick={repeatLast}>
            <RotateCcwIcon aria-hidden />{" "}{t("Repeat “")}{lastWorkout.title}”
          </Button>
        ) : null}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Button asChild variant="secondary" size="lg">
          <Link to="/routines">{t("Plans")}</Link>
        </Button>
        <BrowseExercisesLink />
      </div>
    </div>
  );
}
