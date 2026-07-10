import { useMemo } from "react";
import { Flame, Skull, MessageSquareReply, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useState } from "react";

import type { PublicRoast } from "@/lib/roasts.shared";
import {
  deleteRoast,
  postCounter,
  toggleReaction,
} from "@/lib/roasts.functions";

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function RoastCard({
  roast,
  currentUserId,
  interactive = true,
  featured = false,
}: {
  roast: PublicRoast;
  currentUserId: string | null;
  interactive?: boolean;
  featured?: boolean;
}) {
  const queryClient = useQueryClient();
  const react = useServerFn(toggleReaction);
  const counter = useServerFn(postCounter);
  const del = useServerFn(deleteRoast);
  const [counterOpen, setCounterOpen] = useState(false);
  const [counterText, setCounterText] = useState("");

  const reactMutation = useMutation({
    mutationFn: react,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roasts"] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["hall"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const counterMutation = useMutation({
    mutationFn: counter,
    onSuccess: () => {
      setCounterText("");
      setCounterOpen(false);
      queryClient.invalidateQueries({ queryKey: ["roasts"] });
      toast.success("Counter-roast posted 💀");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: del,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roasts"] });
      toast.success("Roast deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const displayName = roast.isAnon
    ? (roast.persona ?? "Anonymous")
    : (roast.authorUsername ?? "user");
  const avatarInitial = displayName.replace(/[^\w]/g, "").charAt(0).toUpperCase() || "?";
  const avatarColor = roast.isAnon ? undefined : (roast.authorColor ?? "#FF4D00");

  const isMine = useMemo(
    () => !!currentUserId && !roast.isAnon && !!roast.authorUsername,
    [currentUserId, roast.isAnon, roast.authorUsername],
  );

  return (
    <article
      className={`relative overflow-hidden rounded-xl border bg-surface p-5 transition-colors ${
        featured ? "border-fire/50" : "border-border hover:border-border/80"
      }`}
    >
      {featured && (
        <div className="absolute right-0 top-0 rounded-bl-lg bg-fire px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
          🔥 Top
        </div>
      )}
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {roast.isAnon ? (
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-border bg-surface-2 text-base text-muted-foreground"
              aria-hidden
            >
              👤
            </div>
          ) : (
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold text-white"
              style={{ backgroundColor: avatarColor }}
              aria-hidden
            >
              {avatarInitial}
            </div>
          )}
          <div>
            <div className="text-sm font-semibold text-foreground">
              {displayName}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {timeAgo(roast.createdAt)}
            </div>
          </div>
        </div>
        <div className="text-[11px] text-muted-foreground">
          {roast.fire + roast.skull} reactions
        </div>
      </header>

      <div className="mb-2 text-[11px] uppercase tracking-widest text-muted-foreground">
        Roasting → <span className="font-semibold text-fire">{roast.target}</span>
      </div>

      <blockquote className="mb-4 border-l-2 border-fire pl-3 text-[15px] italic leading-relaxed text-foreground">
        {roast.body}
      </blockquote>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() =>
            interactive
              ? reactMutation.mutate({
                  data: { roastId: roast.id, type: "fire" },
                })
              : undefined
          }
          disabled={!interactive || reactMutation.isPending}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            roast.myReaction === "fire"
              ? "border-fire bg-fire-soft text-fire"
              : "border-border bg-surface-2 text-muted-foreground hover:border-fire"
          } disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <Flame className="h-3.5 w-3.5" />
          {roast.fire}
        </button>
        <button
          onClick={() =>
            interactive
              ? reactMutation.mutate({
                  data: { roastId: roast.id, type: "skull" },
                })
              : undefined
          }
          disabled={!interactive || reactMutation.isPending}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            roast.myReaction === "skull"
              ? "border-skull bg-muted text-skull"
              : "border-border bg-surface-2 text-muted-foreground hover:border-skull"
          } disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <Skull className="h-3.5 w-3.5" />
          {roast.skull}
        </button>
        {interactive && (
          <button
            onClick={() => setCounterOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-transparent px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-fire hover:text-fire"
          >
            <MessageSquareReply className="h-3.5 w-3.5" />
            Counter
          </button>
        )}
        {isMine && interactive && (
          <button
            onClick={() =>
              deleteMutation.mutate({ data: { roastId: roast.id } })
            }
            aria-label="Delete roast"
            className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-transparent px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-destructive hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {counterOpen && interactive && (
        <div className="mt-3 rounded-lg border-l-2 border-border bg-surface-2 p-3">
          <textarea
            value={counterText}
            onChange={(e) => setCounterText(e.target.value)}
            placeholder="Fire back... (max 280 chars)"
            maxLength={280}
            rows={2}
            className="w-full resize-none border-none bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
          />
          <div className="mt-2 flex justify-end gap-2">
            <button
              onClick={() => {
                setCounterOpen(false);
                setCounterText("");
              }}
              className="rounded-md border border-border bg-transparent px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                const text = counterText.trim();
                if (!text) {
                  toast.error("Write something first");
                  return;
                }
                counterMutation.mutate({
                  data: { roastId: roast.id, body: text },
                });
              }}
              disabled={counterMutation.isPending}
              className="rounded-md bg-fire px-3 py-1 text-xs font-semibold text-primary-foreground hover:bg-fire-dim disabled:opacity-60"
            >
              Fire back 🔥
            </button>
          </div>
        </div>
      )}

      {roast.counters.length > 0 && (
        <div className="mt-3 space-y-2">
          {roast.counters.map((c) => (
            <div
              key={c.id}
              className="rounded-lg border-l-2 border-border bg-surface-2 px-3 py-2"
            >
              <div className="mb-1 text-[11px] text-muted-foreground">
                <span
                  className="font-semibold"
                  style={{ color: c.authorColor }}
                >
                  {c.authorUsername}
                </span>{" "}
                countered:
              </div>
              <div className="text-[13px] italic text-foreground">{c.body}</div>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
