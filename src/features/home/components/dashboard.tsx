import { t } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ActivityIcon, PlayIcon, UserPlusIcon, UsersIcon } from "lucide-react";

import { meQuery } from "@/api/auth";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { FriendFeed } from "@/features/friends/components/friend-feed";
import { ActiveWorkoutBar } from "@/features/workouts/components/active-workout-bar";
import { useWorkoutStore } from "@/features/workouts/store";
import { greeting } from "@/lib/format";

/** Home: a feed of the sessions friends share, mixed with the user's own, under the next action. Stats live on Progress */
export function Dashboard() {
  const { data: me } = useQuery(meQuery());
  const hasActive = useWorkoutStore((state) => state.active !== null);

  return (
    <div className="mx-auto w-full max-w-xl">
      <PageHeader
        eyebrow={greeting()}
        title={me?.display_name ?? me?.username ?? t("Today")}
        actions={
          <Button asChild variant="ghost" size="icon" aria-label={t("Friends")}>
            <Link to="/friends">
              <UsersIcon aria-hidden />
            </Link>
          </Button>
        }
      />

      {/* Phone: the next action sits above the feed; desktop has it in the sidebar */}
      <div className="mb-5 md:hidden">
        {hasActive ? (
          <ActiveWorkoutBar className="py-4" />
        ) : (
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Button asChild size="lg">
              <Link to="/workout">
                <PlayIcon className="fill-current" aria-hidden /> {t("Start workout")}
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" aria-label={t("Log activity")}>
              <Link to="/activity" search={{ log: true }}>
                <ActivityIcon aria-hidden />
              </Link>
            </Button>
          </div>
        )}
      </div>

      <section aria-labelledby="feed-heading">
        <h2 id="feed-heading" className="sr-only">{t("Feed")}</h2>
        <FriendFeed
          home
          emptyDescription={t("Your workouts and the ones your friends share show up here. Finish a session or add a friend to get started.")}
          emptyAction={
            <Button asChild variant="secondary">
              <Link to="/friends">
                <UserPlusIcon className="size-4" aria-hidden />{t("Add a friend")}
              </Link>
            </Button>
          }
        />
      </section>
    </div>
  );
}
