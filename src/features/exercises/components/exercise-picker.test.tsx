import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ExercisePicker } from "./exercise-picker";
import { fittune } from "@/api/fittune";
import { queryKeys } from "@/api/query-keys";
import type { Exercise } from "@/schemas/exercise";

vi.mock("@/hooks/use-media-query", () => ({ useIsDesktop: () => false }));

const exercise = (id: string, name: string): Exercise => ({
  id, name, tracking: "weight_reps", primary_muscle: "chest", secondary_muscles: [], equipment: "barbell",
  requires: [], difficulty: "beginner", video_id: null, instructions: null, instructions_pl: null,
  is_custom: false, created_by: null, archived_at: null, created_at: "", updated_at: "", media: [],
});
const bench = exercise("00000000-0000-4000-8000-000000000001", "Bench press");

afterEach(() => vi.restoreAllMocks());

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(queryKeys.exercises.list(), [bench]);
  client.setQueryData(queryKeys.ai, { available: false });
  const onPick = vi.fn();
  render(<QueryClientProvider client={client}><ExercisePicker open onOpenChange={vi.fn()} onPick={onPick} /></QueryClientProvider>);
  return onPick;
}

it("puts the search first on a phone, above the results", () => {
  show();
  const search = screen.getByRole("searchbox", { name: "Search exercises" });
  const result = screen.getByRole("button", { name: /Bench press/ });
  expect(search.compareDocumentPosition(result) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("creates a missing exercise from the search and adds it straight away", async () => {
  const sled = exercise("00000000-0000-4000-8000-000000000002", "Sled push");
  const create = vi.spyOn(fittune, "createExercise").mockResolvedValue({ ...sled, is_custom: true, is_own: true });
  const onPick = show();

  fireEvent.change(screen.getByRole("searchbox", { name: "Search exercises" }), { target: { value: "Sled push" } });
  fireEvent.click(screen.getByRole("button", { name: "Create exercise “Sled push”" }));

  expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Sled push");
  fireEvent.click(screen.getByRole("button", { name: "Create exercise" }));

  await waitFor(() => expect(onPick).toHaveBeenCalledTimes(1));
  expect(create.mock.calls[0]?.[0]).toMatchObject({ name: "Sled push" });
  expect(onPick.mock.calls[0]?.[0].map((e: Exercise) => e.name)).toEqual(["Sled push"]);
});
