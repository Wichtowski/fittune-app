import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FriendFeed } from "./friend-feed";
import { account } from "@/api/account";
import { queryKeys } from "@/api/query-keys";
import { renderInRouter } from "@/test/router";

const bobby = { id: "00000000-0000-4000-8000-000000000002", username: "bobby", display_name: null };
const photoId = "00000000-0000-4000-8000-000000000003";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const alice = { id: "00000000-0000-4000-8000-000000000001", username: "alice", display_name: "Alice" };

function show(home = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(queryKeys.me, { ...alice, email: "alice@example.com", role: "user", birthday: null, weight_unit: "kg", distance_unit: "km", created_at: "2026-01-01T00:00:00Z" });
  renderInRouter(() => (
    <QueryClientProvider client={client}>
      <FriendFeed home={home} emptyDescription="empty" />
    </QueryClientProvider>
  ));
}

const workout = {
  type: "workout" as const,
  title: "Push Day",
  started_at: "2026-10-17T08:00:00Z",
  ended_at: "2026-10-17T09:10:00Z",
  duration_seconds: 4200,
  exercise_count: 1,
  set_count: 12,
  total_reps: 60,
  volume_kg: 8502,
  exercise_names: ["Barbell Bench Press"],
};

describe("friend feed", () => {
  it("shows a shared progress photo, loaded through the friend's photo endpoint", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:friend-photo");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(account, "getFriendFeed").mockResolvedValue({
      items: [{ type: "photo", user: bobby, id: photoId, taken_at: "2026-10-17T08:00:00Z", width: 1536, height: 2048 }],
      next_cursor: null,
    });
    const blob = vi.spyOn(account, "friendPhotoBlob").mockResolvedValue(new Blob(["jpeg"]));
    show();

    expect(await screen.findByRole("link", { name: "bobby" })).toBeInTheDocument();
    expect(screen.getByText("Progress photo")).toBeInTheDocument();
    expect(await screen.findByAltText("Progress photo of bobby")).toHaveAttribute("src", "blob:friend-photo");
    expect(blob).toHaveBeenCalledWith(bobby.id, photoId, "full");
  });

  it("lays a workout's stats and the athlete's handle over its photo", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:workout-photo");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(account, "getFriendFeed").mockResolvedValue({
      items: [{ ...workout, user: bobby, id: "00000000-0000-4000-8000-000000000010", photos: [{ id: photoId, taken_at: "2026-10-17T09:15:00Z", width: 1280, height: 2048 }] }],
      next_cursor: null,
    });
    vi.spyOn(account, "friendPhotoBlob").mockResolvedValue(new Blob(["jpeg"]));
    show();

    expect(await screen.findByAltText("Workout photo of bobby")).toHaveAttribute("src", "blob:workout-photo");
    expect(screen.getByText("@bobby")).toBeInTheDocument();
    expect(screen.getByText("1h 10m")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("Duration")).toBeInTheDocument();
  });

  it("mixes in the user's own sessions on the home feed, linked to their details", async () => {
    const home = vi.spyOn(account, "getHomeFeed").mockResolvedValue({
      items: [{ ...workout, user: alice, id: "00000000-0000-4000-8000-000000000011", photos: [] }],
      next_cursor: null,
    });
    show(true);

    expect(await screen.findByText("You")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Push Day" })).toHaveAttribute("href", "/workouts/00000000-0000-4000-8000-000000000011");
    expect(screen.queryByRole("link", { name: "Alice" })).toBeNull();
    expect(home).toHaveBeenCalled();
  });
});
