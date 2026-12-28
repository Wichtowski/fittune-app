import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ExerciseForm } from "./exercise-form";
import { fittune } from "@/api/fittune";
import { queryKeys } from "@/api/query-keys";

afterEach(() => vi.restoreAllMocks());

function show(available: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(queryKeys.ai, { available });
  render(<QueryClientProvider client={client}><ExerciseForm initialName="Sled push" onDone={vi.fn()} /></QueryClientProvider>);
}

it("offers AI only when the server has it", () => {
  show(false);
  expect(screen.queryByRole("button", { name: "Fill in with AI" })).toBeNull();
});

it("fills the details in from the name and saves what the user reviewed", async () => {
  const suggest = vi.spyOn(fittune, "suggestExercise").mockResolvedValue({
    tracking: "weight_reps", primary_muscle: "quadriceps", secondary_muscles: ["glutes", "calves"],
    equipment: "other", requires: [], difficulty: "intermediate", instructions: "Grip the handles\nDrive with short steps",
  });
  const create = vi.spyOn(fittune, "createExercise").mockImplementation(async (input) => ({
    ...input, id: "00000000-0000-4000-8000-000000000001", is_custom: true, is_own: true, created_by: null,
    instructions_pl: null, archived_at: null, created_at: "", updated_at: "", media: [],
  }));
  show(true);

  fireEvent.click(screen.getByRole("button", { name: "Fill in with AI" }));
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Instructions" })).toHaveValue("Grip the handles\nDrive with short steps"));
  expect(suggest.mock.calls[0]?.[0]).toEqual({ name: "Sled push", language: "en" });
  expect(screen.getByRole("button", { name: "Glutes" })).toHaveAttribute("aria-pressed", "true");

  fireEvent.click(screen.getByRole("button", { name: "Create exercise" }));
  await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
  expect(create.mock.calls[0]?.[0]).toMatchObject({
    name: "Sled push", primary_muscle: "quadriceps", secondary_muscles: ["glutes", "calves"], difficulty: "intermediate",
  });
});
