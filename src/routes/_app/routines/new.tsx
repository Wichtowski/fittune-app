import { t } from "@/lib/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { RoutineEditor } from "@/features/routines/components/routine-editor";

export const Route = createFileRoute("/_app/routines/new")({
  staticData: { app: "train" },
  component: NewRoutinePage,
});

function NewRoutinePage() {
  return (
    <>
      <PageHeader
        title={t("New plan")}
        eyebrow={t("Plan")}
        back={
          <Link to="/routines" aria-label={t("Back")} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-accent md:hidden">
            <ArrowLeftIcon className="size-5" aria-hidden />
          </Link>
        }
      />
      <RoutineEditor />
    </>
  );
}
