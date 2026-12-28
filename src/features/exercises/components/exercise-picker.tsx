import { t } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, CheckIcon, PlusIcon, SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { filterExercises } from "../filter";
import { ExerciseForm } from "./exercise-form";
import { ExercisePhoto, MediaCredits } from "./exercise-media";
import { exercisesQuery } from "@/api/exercises";
import { LoadMore } from "@/components/load-more";
import { QueryError, QueryFallback } from "@/components/query-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { equipmentSummary } from "@/features/places/format";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useIncrementalList } from "@/hooks/use-incremental-list";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { equipmentLabels, muscleLabels } from "@/lib/labels";
import { MUSCLES, type Muscle } from "@/schemas/common";
import type { Place } from "@/schemas/place";
import { type Exercise, exerciseOrigin } from "@/schemas/exercise";

type ExercisePickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (exercises: Exercise[]) => void;
  title?: string;
  place?: Place | null;
};

/**
 * Multi-select exercise search; works offline from the cached library. The search sits at the top
 * so results stay above a phone's keyboard, and a typed name that is missing can be created on the
 * spot (online), which adds it right away
 */
export function ExercisePicker({ open, onOpenChange, onPick, title = t("Add exercises"), place }: ExercisePickerProps) {
  const { data, error, isPending, fetchStatus, refetch } = useQuery(exercisesQuery());
  const online = useOnlineStatus();
  const [showAll, setShowAll] = useState(false);
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<Muscle | undefined>();
  const [selected, setSelected] = useState<string[]>([]);
  /** The name of the exercise being created, or `null` while searching */
  const [creating, setCreating] = useState<string | null>(null);

  // Typing stays instant; the list of over a thousand is only filtered once the text settles
  const settledQ = useDebouncedValue(q, 200);
  const results = useMemo(() => filterExercises(data ?? [], { q: settledQ, muscle, availableEquipment: place && !showAll ? place.equipment : undefined }), [data, settledQ, muscle, place, showAll]);

  const { shown, hasMore, showMore } = useIncrementalList(results);
  const shownMedia = useMemo(() => shown.flatMap((exercise) => exercise.media), [shown]);

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setSelected([]);
      setShowAll(false);
      setQ("");
      setMuscle(undefined);
      setCreating(null);
    }
  };

  const confirm = (created?: Exercise) => {
    const byId = new Map((data ?? []).map((exercise) => [exercise.id, exercise]));
    const picked = selected.map((id) => byId.get(id)).filter((e): e is Exercise => e !== undefined);
    onPick(created ? [...picked, created] : picked);
    close(false);
  };

  const name = q.trim();
  const create = () => {
    if (name && online) setCreating(name);
  };

  if (creating !== null) {
    return (
      <ResponsiveDialog open={open} onOpenChange={close} title={t("New exercise")} className="md:max-w-2xl" fullScreenOnPhone>
        <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4 md:mx-0 md:px-0">
          <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setCreating(null)}>
            <ArrowLeftIcon aria-hidden /> {t("Back to search")}
          </Button>
          <ExerciseForm initialName={creating} onDone={(exercise) => confirm(exercise)} />
        </div>
      </ResponsiveDialog>
    );
  }

  return (
    <ResponsiveDialog open={open} onOpenChange={close} title={title} className="md:max-w-2xl" fullScreenOnPhone>
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="relative">
          <SearchIcon className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && results.length === 0) create();
            }}
            placeholder={t("Search exercises")}
            aria-label={t("Search exercises")}
            className={name ? "pr-24 pl-11" : "pl-11"}
            type="search"
            enterKeyHint="search"
          />
          {name ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="absolute top-1/2 right-1.5 -translate-y-1/2"
              disabled={!online}
              title={online ? undefined : t("Connect to create an exercise")}
              aria-label={t("Create exercise “{name}”", { name })}
              onClick={create}
            >
              <PlusIcon aria-hidden /> {t("New")}
            </Button>
          ) : null}
        </div>

        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label={t("Filter by muscle")}>
          {MUSCLES.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={muscle === m}
              onClick={() => setMuscle(muscle === m ? undefined : m)}
              className="h-9 shrink-0 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {t(muscleLabels[m])}
            </button>
          ))}
        </div>

        {place ? (
          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} className="size-4 shrink-0 accent-primary" />
            <span className="min-w-0">
              {t("Show all exercises, including other equipment")}
              <span className="block truncate text-xs text-muted-foreground">
                {t("Equipment at")} {place.name}: {equipmentSummary(place, 6)}
              </span>
            </span>
          </label>
        ) : null}

        <div className="-mx-2 min-h-0 flex-1 overflow-y-auto md:max-h-[50dvh]">
          {error && !data ? <QueryError error={error} onRetry={() => void refetch()} /> : null}
          {isPending ? (
            <QueryFallback query={{ error, fetchStatus, refetch }}>
              <div className="grid gap-2 px-2">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-14" />
                ))}
              </div>
            </QueryFallback>
          ) : (
            <ul className="grid grid-cols-1 gap-0.5">
              {shown.map((exercise) => {
                const isSelected = selected.includes(exercise.id);
                return (
                  <li key={exercise.id}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        setSelected((current) =>
                          isSelected ? current.filter((id) => id !== exercise.id) : [...current, exercise.id],
                        )
                      }
                      className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left transition-colors hover:bg-accent aria-pressed:bg-primary/10"
                    >
                      <span className="relative size-10 shrink-0">
                        <ExercisePhoto
                          name={exercise.name}
                          muscle={exercise.primary_muscle}
                          media={exercise.media}
                          className="size-10 rounded-xl"
                        />
                        {isSelected ? (
                          <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-primary/85 text-primary-foreground">
                            <CheckIcon className="size-5" aria-hidden />
                          </span>
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{exercise.name}</span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {t(muscleLabels[exercise.primary_muscle])} · {t(equipmentLabels[exercise.equipment])}
                          {originNote(exercise)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
              {hasMore ? (
                <li>
                  <LoadMore key={shown.length} onLoadMore={showMore} />
                </li>
              ) : null}
              {shown.length > 0 ? (
                <li className="px-2 pt-2">
                  <MediaCredits media={shownMedia} />
                </li>
              ) : null}
              {results.length === 0 && data ? (
                <li className="grid justify-items-center gap-3 px-4 py-10 text-center text-sm text-muted-foreground">
                  {name ? t("No exercises match “{name}”.", { name }) : t("No exercises match.")}
                  {name ? (
                    <Button type="button" variant="secondary" disabled={!online} onClick={create}>
                      <PlusIcon aria-hidden /> {t("Create “{name}”", { name })}
                    </Button>
                  ) : null}
                  {name && !online ? <span className="text-xs">{t("Connect to create an exercise")}</span> : null}
                </li>
              ) : null}
            </ul>
          )}
        </div>

        <Button size="lg" disabled={selected.length === 0} onClick={() => confirm()} className="w-full">
          {selected.length === 0 ? t("Select exercises") : t("Add exercises: {count}", { count: selected.length })}
        </Button>
      </div>
    </ResponsiveDialog>
  );
}

function originNote(exercise: Exercise): string {
  const origin = exerciseOrigin(exercise);
  if (!origin) return "";
  return ` · ${origin.own || !origin.by ? t("Custom") : t("Created by {name}", { name: origin.by })}`;
}
