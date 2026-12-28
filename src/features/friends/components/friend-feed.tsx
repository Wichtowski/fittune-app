import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { UsersIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { UserAvatar } from "./user-avatar";
import { meQuery } from "@/api/auth";
import { friendFeedQuery } from "@/api/friends";
import { EmptyState } from "@/components/empty-state";
import { LoadMore } from "@/components/load-more";
import { QueryFallback } from "@/components/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { activityRate } from "@/features/activity/meta";
import { frameRatio, type OverlayStat, StatsOverlay } from "@/features/progress/components/photo-overlay";
import { ProgressPhotoImage } from "@/features/progress/components/progress-photo";
import { usePreferences } from "@/hooks/use-preferences";
import { formatDay, formatDuration, formatTime } from "@/lib/format";
import { t } from "@/lib/i18n";
import { activityLabels } from "@/lib/labels";
import { formatDistance, formatVolume } from "@/lib/units";
import type { DistanceUnit, WeightUnit } from "@/schemas/common";
import { displayName, type FeedEntry, type FeedPhoto } from "@/schemas/friend";

/**
 * Shared sessions and photos as a feed of posts: every friend's, one friend's on their profile
 * (`userId`), or the Train home's mix of friends and the user's own (`home`)
 */
export function FriendFeed({
  userId,
  home = false,
  emptyDescription,
  emptyAction,
}: {
  userId?: string;
  home?: boolean;
  emptyDescription: string;
  emptyAction?: ReactNode;
}) {
  const query = useInfiniteQuery(friendFeedQuery({ userId, home }));
  const { data: me } = useQuery(meQuery());
  const { weightUnit, distanceUnit } = usePreferences();
  const entries = query.data?.pages.flatMap((page) => page.items);

  if (!entries) {
    return (
      <QueryFallback query={query}>
        <div className="grid grid-cols-1 gap-4">
          <Skeleton className="h-28" />
          <Skeleton className="aspect-[5/8] w-full" />
        </div>
      </QueryFallback>
    );
  }
  if (!entries.length) {
    return <EmptyState icon={UsersIcon} title={t("Nothing shared yet")} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <ul className="grid grid-cols-1 gap-4">
        {entries.map((entry) => (
          <li key={`${entry.type}-${entry.id}`}>
            <FeedPost
              entry={entry}
              own={entry.user.id === me?.id}
              linkUser={!userId}
              weightUnit={weightUnit}
              distanceUnit={distanceUnit}
            />
          </li>
        ))}
      </ul>
      {query.hasNextPage ? <LoadMore key={entries.length} onLoadMore={() => { if (!query.isFetchingNextPage) void query.fetchNextPage(); }} /> : null}
    </div>
  );
}

function FeedPost({
  entry,
  own,
  linkUser,
  weightUnit,
  distanceUnit,
}: {
  entry: FeedEntry;
  own: boolean;
  linkUser: boolean;
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
}) {
  const at = entry.type === "photo" ? entry.taken_at : entry.started_at;
  const name = displayName(entry.user);
  const author = own ? (
    <span className="block truncate text-sm font-semibold">{t("You")}</span>
  ) : linkUser ? (
    <Link
      to="/friends/$userId"
      params={{ userId: entry.user.id }}
      className="block truncate text-sm font-semibold underline-offset-4 hover:underline"
    >
      {name}
    </Link>
  ) : (
    <span className="block truncate text-sm font-semibold">{name}</span>
  );
  const kind =
    entry.type === "workout" ? t("Workout") : entry.type === "activity" ? t(activityLabels[entry.kind]) : t("Progress photo");

  return (
    <article className="overflow-hidden rounded-xl border bg-card">
      <header className="flex items-center gap-3 px-4 pt-4">
        <UserAvatar user={entry.user} className="size-10 text-base" />
        <div className="min-w-0 flex-1">
          {author}
          <p className="truncate text-xs text-muted-foreground">
            {kind} · {formatDay(at)} · {formatTime(at)}
          </p>
        </div>
      </header>
      {entry.type === "photo" ? (
        <div className="mt-3">
          <h3 className="sr-only">{t("Progress photo")}</h3>
          <div style={{ aspectRatio: String(frameRatio(entry.width, entry.height)) }} className="relative bg-muted">
            <ProgressPhotoImage
              id={entry.id}
              ownerId={entry.user.id}
              size="full"
              lazy
              alt={t("Progress photo of {name}", { name })}
              className="absolute inset-0 size-full object-cover"
            />
          </div>
        </div>
      ) : entry.type === "workout" ? (
        <WorkoutPost entry={entry} own={own} weightUnit={weightUnit} />
      ) : (
        <>
          <h3 className="px-4 pt-3 font-semibold">{entry.title}</h3>
          <StatRow
            stats={[
              ...(entry.distance_m ? [{ label: t("Distance"), value: formatDistance(entry.distance_m, distanceUnit) }] : []),
              { label: t("Duration"), value: formatDuration(entry.duration_seconds) },
              ...(() => {
                const rate = activityRate(entry.kind, entry.duration_seconds, entry.distance_m, distanceUnit);
                return rate ? [{ label: entry.kind === "ride" || entry.kind === "row" ? t("Speed") : t("Pace"), value: rate }] : [];
              })(),
            ]}
          />
        </>
      )}
    </article>
  );
}

function WorkoutPost({ entry, own, weightUnit }: { entry: Extract<FeedEntry, { type: "workout" }>; own: boolean; weightUnit: WeightUnit }) {
  const stats: OverlayStat[] = [
    { label: t("Duration"), value: formatDuration(entry.duration_seconds) },
    { label: t("Volume"), value: formatVolume(entry.volume_kg, weightUnit) },
    { label: t("Sets"), value: String(entry.set_count) },
  ];
  const title = own ? (
    <Link to="/workouts/$workoutId" params={{ workoutId: entry.id }} className="underline-offset-4 hover:underline">
      {entry.title}
    </Link>
  ) : (
    entry.title
  );
  return (
    <>
      <div className="px-4 pt-3 pb-3">
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{entry.exercise_names.join(", ") || t("No exercises")}</p>
      </div>
      {entry.photos.length ? (
        <PhotoStack photos={entry.photos} ownerId={entry.user.id} handle={entry.user.username} stats={stats} alt={t("Workout photo of {name}", { name: displayName(entry.user) })} />
      ) : (
        <StatRow stats={stats} />
      )}
    </>
  );
}

/** A workout's photos under its stats; more than one swipe sideways while the stats stay put */
function PhotoStack({ photos, ownerId, handle, stats, alt }: { photos: FeedPhoto[]; ownerId: string; handle: string; stats: OverlayStat[]; alt: string }) {
  const [index, setIndex] = useState(0);
  const first = photos[0]!;
  return (
    <StatsOverlay
      stats={stats}
      handle={handle}
      ratio={frameRatio(first.width, first.height)}
      corner={photos.length > 1 ? <span className="tabular">{index + 1}/{photos.length}</span> : null}
    >
      <div
        className="absolute inset-0 flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(event) => setIndex(Math.round(event.currentTarget.scrollLeft / Math.max(1, event.currentTarget.clientWidth)))}
      >
        {photos.map((photo) => (
          <div key={photo.id} className="relative h-full w-full shrink-0 snap-center">
            <ProgressPhotoImage id={photo.id} ownerId={ownerId} size="full" lazy alt={alt} className="absolute inset-0 size-full object-cover" />
          </div>
        ))}
      </div>
    </StatsOverlay>
  );
}

function StatRow({ stats }: { stats: OverlayStat[] }) {
  return (
    <dl
      className="grid border-t text-center"
      style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
    >
      {stats.map((stat) => (
        <div key={stat.label} className="min-w-0 px-2 py-3">
          <dt className="truncate text-xs text-muted-foreground">{stat.label}</dt>
          <dd className="truncate text-lg font-bold tracking-tight tabular">{stat.value}</dd>
        </div>
      ))}
    </dl>
  );
}
