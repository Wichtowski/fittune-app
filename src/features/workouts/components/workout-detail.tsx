import { t } from "@/lib/i18n";
import { type InfiniteData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ClipboardPlusIcon, EllipsisIcon, RotateCcwIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { type DraftWorkout, totals, workedMuscles, workoutFromPrevious } from "../draft";
import { setLabels, summariseSet } from "../previous";
import { useWorkoutStore } from "../store";
import { SyncIndicator } from "./sync-indicator";
import { meQuery } from "@/api/auth";
import { queryKeys } from "@/api/query-keys";
import { fittune } from "@/api/fittune";
import { workoutQuery } from "@/api/workouts";
import { PageHeader } from "@/components/layout/page-header";
import { QueryFallback } from "@/components/query-error";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { StatTile } from "@/features/analytics/components/stat-tile";
import { MuscleIllustration } from "@/features/exercises/components/muscle-illustration";
import { equipmentSummary } from "@/features/places/format";
import { WorkoutPhotos } from "@/features/progress/components/progress-photos";
import { usePreferences } from "@/hooks/use-preferences";
import { formatDate, formatDuration, formatTime } from "@/lib/format";
import { muscleLabels } from "@/lib/labels";
import { formatVolume } from "@/lib/units";
import type { Page } from "@/schemas/common";
import type { Workout, WorkoutSummary } from "@/schemas/workout";

type Viewable = Pick<Workout, "id" | "title" | "notes" | "started_at" | "ended_at" | "routine_id" | "exercises" | "place">;

export function WorkoutDetail({ workoutId, justCompleted = false }: { workoutId: string; justCompleted?: boolean }) {
  // A workout finished offline is shown from the device until the server has it.
  const local = useWorkoutStore((state) => state.outbox.find((w) => w.id === workoutId));
  const query = useQuery({ ...workoutQuery(workoutId), enabled: !local });
  const workout: Viewable | undefined = local ?? query.data;

  if (!workout) {
    return (
      <QueryFallback query={query}>
        <div className="grid gap-3 pt-8">
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-24" />
          <Skeleton className="h-48" />
        </div>
      </QueryFallback>
    );
  }
  return <WorkoutView workout={workout} local={local} justCompleted={justCompleted} />;
}

function WorkoutView({ workout, local, justCompleted }: { workout: Viewable; local: DraftWorkout | undefined; justCompleted: boolean }) {
  const preferences = usePreferences();
  const { data: me } = useQuery(meQuery());
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const hasActive = useWorkoutStore((state) => state.active !== null);
  const start = useWorkoutStore((state) => state.start);
  const summary = totals(workout);
  const muscles = workedMuscles(workout);
  const completedExercises = workout.exercises.filter((exercise) =>
    exercise.sets.some((set) => set.completed && set.kind !== "warmup"),
  ).length;
  const duration = workout.ended_at
    ? (new Date(workout.ended_at).getTime() - new Date(workout.started_at).getTime()) / 1000
    : null;
  const createPlan = useMutation({
    mutationFn: () =>
      fittune.createRoutine({
        name: workout.title,
        notes: workout.notes,
        exercises: workout.exercises.map((exercise) => ({
          exercise_id: exercise.exercise_id,
          rest_seconds: exercise.rest_seconds,
          notes: exercise.notes,
          sets: exercise.sets.map(({ kind, reps, weight_kg, duration_seconds, distance_m }) => ({
            kind,
            reps,
            weight_kg,
            duration_seconds,
            distance_m,
          })),
        })),
      }),
    onSuccess: (routine) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.routines.all });
      toast.success(t("Plan created"));
      void navigate({ to: "/routines/$routineId", params: { routineId: routine.id } });
    },
    onError: () => toast.error(t("Couldn't create the plan.")),
  });
  const repeatWorkout = () => {
    if (hasActive) {
      toast.error(t("Finish or discard your current workout first."));
      return;
    }
    start(workoutFromPrevious({ ...workout, revision: 0, created_at: "", updated_at: "" }));
    void navigate({ to: "/workout" });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow={`${formatDate(workout.started_at)} · ${formatTime(workout.started_at)}`}
        title={workout.title}
        actions={<WorkoutActions workout={workout} canEdit={!local} />}
      />
      {workout.place ? (
        <div className="mb-4 rounded-xl border bg-muted/50 p-4">
          <p className="font-medium">{workout.place.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{equipmentSummary(workout.place)}</p>
        </div>
      ) : null}
      {local ? <SyncIndicator className="mb-4" /> : null}

      {justCompleted ? (
        <div className="mb-4 rounded-2xl border border-primary/40 bg-primary/10 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl font-bold tracking-wide uppercase text-primary-strong">{t("Workout complete")}</p>
              <p className="text-sm text-muted-foreground">
                {t("Completed sets: {sets}. Exercises: {exercises}.", { sets: summary.completedSets, exercises: completedExercises })}{" "}
                {local ? t("Saved on this device and waiting to sync.") : t("Your session is saved.")}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Button type="button" variant="secondary" size="lg" disabled={!!local} onClick={repeatWorkout}>
                <RotateCcwIcon aria-hidden />{" "}{t("Repeat")}
              </Button>
              <Button
                type="button"
                size="lg"
                disabled={!!local || createPlan.isPending}
                onClick={() => createPlan.mutate()}
              >
                <ClipboardPlusIcon aria-hidden />{" "}{createPlan.isPending ? t("Creating…") : t("Create plan")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <h2 className="mb-3 font-display text-xl font-bold tracking-wide uppercase">
        {workout.ended_at ? t("Session summary") : t("Workout so far")}
      </h2>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label={t("Duration")} value={formatDuration(duration)} />
        <StatTile label={t("Volume")} value={formatVolume(summary.volumeKg, preferences.weightUnit)} />
        <StatTile label={t("Sets")} value={String(summary.completedSets)} />
        <StatTile label={t("Reps")} value={summary.reps.toLocaleString()} />
      </div>

      <section className="mt-4 rounded-2xl border bg-card p-4" aria-label={t("Muscles worked")}>
        <h3 className="font-semibold">{t("Muscles worked")}</h3>
        {muscles.length ? (
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {muscles.map(({ muscle, sets }) => (
              <li key={muscle} className="flex items-center gap-2 rounded-xl bg-muted/50 p-2">
                <MuscleIllustration muscle={muscle} compact className="size-12 shrink-0" />
                <span className="min-w-0 text-sm">
                  <span className="block font-medium">{t(muscleLabels[muscle])}</span>
                  <span className="text-muted-foreground">{t("Working sets: {count}", { count: sets })}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{t("No working sets completed.")}</p>
        )}
      </section>

      {workout.notes ? <p className="mt-4 rounded-2xl bg-muted/60 p-4 text-sm whitespace-pre-wrap">{workout.notes}</p> : null}

      {workout.ended_at ? (
        <WorkoutPhotos
          workoutId={workout.id}
          justCompleted={justCompleted}
          waitingForSync={!!local}
          overlay={{
            stats: [
              { label: t("Duration"), value: formatDuration(duration) },
              { label: t("Volume"), value: formatVolume(summary.volumeKg, preferences.weightUnit) },
              { label: t("Sets"), value: String(summary.completedSets) },
            ],
            handle: me?.username,
          }}
        />
      ) : null}

      <div className="mt-6 grid gap-3">
        {workout.exercises.map((exercise) => {
          const labels = setLabels(exercise.sets.map((set) => set.kind));
          return (
            <section key={exercise.id} className="rounded-2xl border bg-card p-4">
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <Link
                  to="/exercises/$exerciseId"
                  params={{ exerciseId: exercise.exercise_id }}
                  className="truncate text-lg font-semibold text-primary-strong hover:underline"
                >
                  {exercise.exercise_name}
                </Link>
                <span className="shrink-0 text-sm text-muted-foreground">{t(muscleLabels[exercise.primary_muscle])}</span>
              </div>
              {exercise.notes ? <p className="mb-2 text-sm text-muted-foreground">{exercise.notes}</p> : null}
              <ol className="grid gap-1">
                {exercise.sets.map((set, i) => (
                  <li
                    key={set.id}
                    className={`flex items-center gap-3 rounded-lg px-2 py-1.5 tabular ${set.completed ? "" : "opacity-50"}`}
                  >
                    <span className="w-6 text-center font-display font-bold text-muted-foreground">{labels[i]}</span>
                    <span className="font-medium">{summariseSet(set, exercise.tracking, preferences) ?? "-"}</span>
                    {set.rpe ? <span className="text-sm text-muted-foreground">RPE {set.rpe}</span> : null}
                    {!set.completed ? <span className="ml-auto text-xs text-muted-foreground">{t("not done")}</span> : null}
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function WorkoutActions({ workout, canEdit }: { workout: Viewable; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const hasActive = useWorkoutStore((state) => state.active !== null);
  const start = useWorkoutStore((state) => state.start);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const remove = useMutation({
    mutationFn: () => fittune.deleteWorkout(workout.id),
    onMutate: async () => {
      // Optimistically drop it from every cached history page.
      await queryClient.cancelQueries({ queryKey: queryKeys.workouts.all });
      const snapshot = queryClient.getQueriesData<InfiniteData<Page<WorkoutSummary>>>({ queryKey: queryKeys.workouts.all });
      queryClient.setQueriesData<InfiniteData<Page<WorkoutSummary>>>({ queryKey: ["workouts", "list"] }, (data) =>
        data
          ? { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.filter((w) => w.id !== workout.id) })) }
          : data,
      );
      return { snapshot };
    },
    onError: (_error, _vars, context) => {
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));
      toast.error(t("Couldn't delete the workout."));
    },
    onSuccess: () => {
      void navigate({ to: "/workouts", replace: true });
      toast.success(t("Workout deleted"));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.workouts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stats.all });
    },
  });

  const repeat = () => {
    if (hasActive) {
      toast.error(t("Finish or discard your current workout first."));
      return;
    }
    start(workoutFromPrevious({ ...workout, revision: 0, created_at: "", updated_at: "" }));
    void navigate({ to: "/workout" });
  };

  return (
    <>
      <Button size="sm" onClick={repeat} className="hidden sm:inline-flex">
        <RotateCcwIcon className="size-4" aria-hidden />{" "}{t("Repeat")}{" "}</Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="icon-sm" aria-label={t("Workout actions")}>
            <EllipsisIcon aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={repeat}>
            <RotateCcwIcon aria-hidden />{" "}{t("Repeat workout")}{" "}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" disabled={!canEdit || remove.isPending} onSelect={() => setConfirmDelete(true)}>
            <Trash2Icon aria-hidden />{" "}{t("Delete workout")}{" "}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Delete this workout?")}</AlertDialogTitle>
            <AlertDialogDescription>{t("It will be removed from your history and stats. This can't be undone.")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => remove.mutate()}>{t("Delete")}{" "}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
