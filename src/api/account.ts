import { z } from "zod";

import { ocrSettingsSchema } from "@/schemas/ocr";

import { ApiClient } from "./client";
import {
  blockedUserSchema,
  feedPageSchema,
  friendRequestsSchema,
  friendSchema,
  type Sharing,
  sharingSchema,
  userWithRelationshipSchema,
} from "@/schemas/friend";
import { createdInviteSchema, type InviteInput, inviteSchema } from "@/schemas/invite";
import { exerciseRecordSchema, overviewSchema, type Period } from "@/schemas/stats";
import {
  authResponseSchema,
  type LoginInput,
  type ProfileUpdate,
  type RegisterInput,
  userSchema,
} from "@/schemas/user";

/**
 * Account and social endpoints, shared by FitTune and FitHealth. Methods are arrow fields so
 * they can be passed straight to `mutationFn`
 */
class AccountClient extends ApiClient {
  constructor() {
    super("");
  }

  // Session and profile
  login = (input: LoginInput) =>
    this.request("/auth/login", { method: "POST", body: input, schema: authResponseSchema, anonymous: true });
  register = (input: RegisterInput) =>
    this.request("/auth/register", { method: "POST", body: input, schema: authResponseSchema, anonymous: true });
  logout = () => this.request("/auth/logout", { method: "POST" });
  getMe = (signal?: AbortSignal) => this.request("/me", { schema: userSchema, signal });
  getAiCapabilities = (signal?: AbortSignal) =>
    this.request("/ai/capabilities", { schema: z.object({ available: z.boolean() }), signal, trackConnectivity: false });
  updateProfile = (update: ProfileUpdate) => this.request("/me", { method: "PATCH", body: update, schema: userSchema });
  changePassword = (body: { current_password: string; new_password: string }) =>
    this.request("/me/password", { method: "POST", body });
  deleteAccount = (password: string) => this.request("/me", { method: "DELETE", body: { password } });
  listUsers = (offset = 0, signal?: AbortSignal) => this.request("/users", { schema: z.array(userSchema), query: { offset, limit: 50 }, signal });

  getOcrSettings = (signal?: AbortSignal) => this.request("/admin/ocr-settings", { schema: ocrSettingsSchema, signal });
  setOcrModel = (ocr_model: string) => this.request("/admin/ocr-settings", { method: "PUT", body: { ocr_model }, schema: ocrSettingsSchema });

  // Invites (admin)
  getInvites = (signal?: AbortSignal) => this.request("/admin/invites", { schema: inviteSchema.array(), signal });
  createInvite = (input: InviteInput) =>
    this.request("/admin/invites", {
      method: "POST",
      body: { ...input, note: input.note || null },
      schema: createdInviteSchema,
    });
  revokeInvite = (id: string) => this.request(`/admin/invites/${id}`, { method: "DELETE" });

  // Friends, blocks and sharing
  getFriends = (signal?: AbortSignal) => this.request("/friends", { schema: z.array(friendSchema), signal });
  getFriendRequests = (signal?: AbortSignal) => this.request("/friends/requests", { schema: friendRequestsSchema, signal });
  getBlocks = (signal?: AbortSignal) => this.request("/blocks", { schema: z.array(blockedUserSchema), signal });
  getSharing = (signal?: AbortSignal) => this.request("/me/sharing", { schema: sharingSchema, signal });
  lookupUser = (username: string, signal?: AbortSignal) =>
    this.request("/users/lookup", { schema: userWithRelationshipSchema, query: { username }, signal });
  /** Every friend's shared sessions and photos, or one friend's when `userId` is given */
  getFriendFeed = (userId: string | undefined, cursor: string | undefined, signal?: AbortSignal) =>
    this.request(userId ? `/friends/${userId}/feed` : "/friends/feed", {
      schema: feedPageSchema,
      query: { cursor, limit: 20 },
      signal,
    });
  /** Friends' shared entries and all of the user's own, for the Train home */
  getHomeFeed = (cursor: string | undefined, signal?: AbortSignal) =>
    this.request("/friends/feed", { schema: feedPageSchema, query: { cursor, limit: 20, include_self: "true" }, signal });
  getFriend = (userId: string, signal?: AbortSignal) => this.request(`/friends/${userId}`, { schema: friendSchema, signal });
  getFriendOverview = (userId: string, period: Period, tz: string, signal?: AbortSignal) =>
    this.request(`/friends/${userId}/stats/overview`, { schema: overviewSchema, query: { ...period, tz }, signal });
  getFriendRecords = (userId: string, signal?: AbortSignal) =>
    this.request(`/friends/${userId}/records`, { schema: z.array(exerciseRecordSchema), signal });
  friendPhotoBlob = (userId: string, photoId: string, size: "full" | "thumb") =>
    this.imageBlob(`/friends/${userId}/photos/${photoId}/file?size=${size}`);
  sendFriendRequest = (username: string) =>
    this.request("/friends/requests", { method: "POST", body: { username }, schema: userWithRelationshipSchema });
  acceptFriendRequest = (userId: string) =>
    this.request(`/friends/requests/${userId}/accept`, { method: "POST", schema: friendSchema });
  /** Declines an incoming request or cancels an outgoing one */
  deleteFriendRequest = (userId: string) => this.request(`/friends/requests/${userId}`, { method: "DELETE" });
  removeFriend = (userId: string) => this.request(`/friends/${userId}`, { method: "DELETE" });
  blockUser = (userId: string) => this.request(`/blocks/${userId}`, { method: "PUT" });
  unblockUser = (userId: string) => this.request(`/blocks/${userId}`, { method: "DELETE" });
  updateSharing = (sharing: Sharing) => this.request("/me/sharing", { method: "PUT", body: sharing, schema: sharingSchema });
}

export const account = new AccountClient();
