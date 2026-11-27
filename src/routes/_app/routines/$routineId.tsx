import { t } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";

import { routineQuery } from "@/api/routines";
import { PageHeader } from "@/components/layout/page-header";
import { QueryError } from "@/components/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { RoutineEditor } from "@/features/routines/components/routine-editor";

export const Route = createFileRoute("/_app/routines/$routineId")({
  staticData: { app: "train" },
  loader: ({ context, params }) => void context.queryClient.prefetchQuery(routineQuery(params.routineId)),
  component: EditRoutinePage,
});

function EditRoutinePage() {
  const { routineId } = Route.useParams();
  const { data, error, refetch } = useQuery(routineQuery(routineId));

  return (
    <>
      <PageHeader
        title={data?.name ?? t("Plan")}
        eyebrow={t("Edit plan")}
        back={
          <Link to="/routines" aria-label={t("Back")} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-accent md:hidden">
            <ArrowLeftIcon className="size-5" aria-hidden />
          </Link>
        }
      />
      {data ? (
        <RoutineEditor key={data.id} routine={data} />
      ) : error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <Skeleton className="h-96" />
      )}
    </>
  );
}
