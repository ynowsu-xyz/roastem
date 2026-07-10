import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import {
  counterSchema,
  postRoastSchema,
  reactionSchema,
  type LeaderboardEntry,
  type PublicRoast,
} from "./roasts.shared";

// Rate limit: max 10 roasts per user per hour.
const ROAST_RATE_LIMIT_PER_HOUR = 10;

type RoastRow = Database["public"]["Tables"]["roasts"]["Row"];
type ReactionRow = Database["public"]["Tables"]["reactions"]["Row"];
type CounterRow = Database["public"]["Tables"]["counter_roasts"]["Row"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

type SupabaseClient = ReturnType<typeof createClient<Database>>;

function createPublicClient(): SupabaseClient {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        storage: undefined,
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );
}

async function assembleRoasts(
  supabase: SupabaseClient,
  roasts: RoastRow[],
  currentUserId: string | null,
): Promise<PublicRoast[]> {
  if (roasts.length === 0) return [];
  const roastIds = roasts.map((r) => r.id);
  const authorIds = Array.from(new Set(roasts.map((r) => r.author_id)));

  const [profilesRes, reactionsRes, countersRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, avatar_color")
      .in("id", authorIds),
    supabase
      .from("reactions")
      .select("roast_id, user_id, type")
      .in("roast_id", roastIds),
    supabase
      .from("counter_roasts")
      .select("id, roast_id, author_id, body, created_at")
      .in("roast_id", roastIds)
      .order("created_at", { ascending: true }),
  ]);

  if (profilesRes.error) throw profilesRes.error;
  if (reactionsRes.error) throw reactionsRes.error;
  if (countersRes.error) throw countersRes.error;

  const profiles = new Map<string, ProfileRow>();
  for (const p of profilesRes.data ?? []) profiles.set(p.id, p as ProfileRow);

  // For counter authors we may need extra profiles
  const counterAuthorIds = Array.from(
    new Set((countersRes.data ?? []).map((c) => c.author_id)),
  ).filter((id) => !profiles.has(id));
  if (counterAuthorIds.length > 0) {
    const extra = await supabase
      .from("profiles")
      .select("id, username, avatar_color")
      .in("id", counterAuthorIds);
    if (extra.error) throw extra.error;
    for (const p of extra.data ?? []) profiles.set(p.id, p as ProfileRow);
  }

  const reactionCounts = new Map<string, { fire: number; skull: number }>();
  const myReactions = new Map<string, "fire" | "skull">();
  for (const r of (reactionsRes.data ?? []) as ReactionRow[]) {
    const bucket = reactionCounts.get(r.roast_id) ?? { fire: 0, skull: 0 };
    bucket[r.type] += 1;
    reactionCounts.set(r.roast_id, bucket);
    if (currentUserId && r.user_id === currentUserId) {
      myReactions.set(r.roast_id, r.type);
    }
  }

  const countersByRoast = new Map<string, PublicRoast["counters"]>();
  for (const c of (countersRes.data ?? []) as CounterRow[]) {
    const profile = profiles.get(c.author_id);
    const list = countersByRoast.get(c.roast_id) ?? [];
    list.push({
      id: c.id,
      body: c.body,
      createdAt: c.created_at,
      authorUsername: profile?.username ?? "user",
      authorColor: profile?.avatar_color ?? "#FF4D00",
    });
    countersByRoast.set(c.roast_id, list);
  }

  return roasts.map((r) => {
    const profile = profiles.get(r.author_id);
    const bucket = reactionCounts.get(r.id) ?? { fire: 0, skull: 0 };
    return {
      id: r.id,
      target: r.target_text,
      body: r.body,
      isAnon: r.is_anon,
      persona: r.persona,
      createdAt: r.created_at,
      authorUsername: r.is_anon ? null : (profile?.username ?? null),
      authorColor: r.is_anon ? null : (profile?.avatar_color ?? null),
      fire: bucket.fire,
      skull: bucket.skull,
      myReaction: myReactions.get(r.id) ?? null,
      counters: countersByRoast.get(r.id) ?? [],
    };
  });
}

// -------------------- PUBLIC READS (no auth required) --------------------

export const listRoasts = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicRoast[]> => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("roasts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return assembleRoasts(supabase, data ?? [], null);
  },
);

export const getLeaderboard = createServerFn({ method: "GET" }).handler(
  async (): Promise<LeaderboardEntry[]> => {
    const supabase = createPublicClient();
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: roasts, error } = await supabase
      .from("roasts")
      .select("*")
      .gte("created_at", since);
    if (error) throw error;
    const assembled = await assembleRoasts(supabase, roasts ?? [], null);
    return assembled
      .map((r) => ({
        id: r.id,
        target: r.target,
        body: r.body,
        displayName: r.isAnon
          ? (r.persona ?? "Anonymous")
          : (r.authorUsername ?? "user"),
        fire: r.fire,
        skull: r.skull,
        score: r.fire + r.skull,
      }))
      .sort((a, b) => b.score - a.score || b.fire - a.fire)
      .slice(0, 10);
  },
);

export const getHall = createServerFn({ method: "GET" }).handler(
  async (): Promise<{
    royalty: LeaderboardEntry | null;
    roasts: PublicRoast[];
  }> => {
    const supabase = createPublicClient();
    const since = new Date(
      Date.now() - 7 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const { data: roasts, error } = await supabase
      .from("roasts")
      .select("*")
      .gte("created_at", since);
    if (error) throw error;
    const assembled = await assembleRoasts(supabase, roasts ?? [], null);
    const sorted = [...assembled].sort((a, b) => b.fire - a.fire);
    const top = sorted[0];
    return {
      royalty: top
        ? {
            id: top.id,
            target: top.target,
            body: top.body,
            displayName: top.isAnon
              ? (top.persona ?? "Anonymous")
              : (top.authorUsername ?? "user"),
            fire: top.fire,
            skull: top.skull,
            score: top.fire + top.skull,
          }
        : null,
      roasts: sorted,
    };
  },
);

// -------------------- AUTHENTICATED READS/WRITES --------------------

export const listRoastsForUser = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PublicRoast[]> => {
    const { data, error } = await context.supabase
      .from("roasts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return assembleRoasts(context.supabase as SupabaseClient, data ?? [], context.userId);
  });

export const postRoast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => postRoastSchema.parse(input))
  .handler(async ({ data, context }) => {
    // Rate limit check
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error: countError } = await context.supabase
      .from("roasts")
      .select("id", { count: "exact", head: true })
      .eq("author_id", context.userId)
      .gte("created_at", since);
    if (countError) throw countError;
    if ((count ?? 0) >= ROAST_RATE_LIMIT_PER_HOUR) {
      throw new Error(
        `Slow down — max ${ROAST_RATE_LIMIT_PER_HOUR} roasts per hour.`,
      );
    }

    const persona = data.isAnon ? (data.persona ?? "Anonymous") : null;
    const { data: inserted, error } = await context.supabase
      .from("roasts")
      .insert({
        author_id: context.userId,
        target_text: data.target,
        body: data.body,
        is_anon: data.isAnon,
        persona,
      })
      .select("id")
      .single();
    if (error) throw error;
    return { id: inserted.id };
  });

export const toggleReaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => reactionSchema.parse(input))
  .handler(async ({ data, context }) => {
    // Existing reaction?
    const { data: existing, error: fetchErr } = await context.supabase
      .from("reactions")
      .select("id, type")
      .eq("roast_id", data.roastId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (fetchErr) throw fetchErr;

    if (!existing) {
      const { error } = await context.supabase.from("reactions").insert({
        roast_id: data.roastId,
        user_id: context.userId,
        type: data.type,
      });
      if (error) throw error;
      return { state: data.type as "fire" | "skull" };
    }

    if (existing.type === data.type) {
      // Toggle off
      const { error } = await context.supabase
        .from("reactions")
        .delete()
        .eq("id", existing.id);
      if (error) throw error;
      return { state: null };
    }

    // Switch
    const { error } = await context.supabase
      .from("reactions")
      .update({ type: data.type })
      .eq("id", existing.id);
    if (error) throw error;
    return { state: data.type as "fire" | "skull" };
  });

export const postCounter = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => counterSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("counter_roasts").insert({
      roast_id: data.roastId,
      author_id: context.userId,
      body: data.body,
    });
    if (error) throw error;
    return { ok: true };
  });

export const deleteRoast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ roastId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("roasts")
      .delete()
      .eq("id", data.roastId)
      .eq("author_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });
