import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Flame } from "lucide-react";

import { AppNav } from "@/components/AppNav";
import { RoastCard } from "@/components/RoastCard";
import { useAuth } from "@/hooks/use-auth";
import { listRoastsForUser, postRoast } from "@/lib/roasts.functions";
import { PERSONAS } from "@/lib/roasts.shared";

export const Route = createFileRoute("/_authenticated/wall")({
  head: () => ({
    meta: [
      { title: "The Wall — Roast Em" },
      {
        name: "description",
        content: "The live roast wall. Post, react, counter-roast.",
      },
    ],
  }),
  component: WallPage,
});

function WallPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const list = useServerFn(listRoastsForUser);
  const create = useServerFn(postRoast);

  const roastsQuery = useQuery({
    queryKey: ["roasts"],
    queryFn: () => list(),
    refetchInterval: 15000,
  });

  const [target, setTarget] = useState("");
  const [body, setBody] = useState("");
  const [isAnon, setIsAnon] = useState(false);
  const [persona, setPersona] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: create,
    onSuccess: () => {
      setTarget("");
      setBody("");
      setIsAnon(false);
      setPersona(null);
      queryClient.invalidateQueries({ queryKey: ["roasts"] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      toast.success("Roast posted. Let the chaos begin. 🔥");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function submit() {
    if (!target.trim()) {
      toast.error("Who are you roasting?");
      return;
    }
    if (body.trim().length < 10) {
      toast.error("Make it hurt more than that");
      return;
    }
    if (isAnon && !persona) {
      toast.error("Pick a persona first");
      return;
    }
    createMutation.mutate({
      data: {
        target: target.trim(),
        body: body.trim(),
        isAnon,
        persona: isAnon ? persona : null,
      },
    });
  }

  return (
    <div className="min-h-screen bg-background">
      <AppNav />
      <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-6">
        <TabsNav active="wall" />

        {/* Submit */}
        <section
          aria-label="Post a roast"
          className="rounded-xl border border-border bg-surface p-5"
        >
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Drop a roast
          </h2>
          <input
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="Who are you roasting? (name or @)"
            maxLength={60}
            className="mb-2.5 w-full rounded-lg border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-fire"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your roast... be creative, be ruthless, be memorable."
            maxLength={280}
            rows={4}
            className="w-full resize-none rounded-lg border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-fire"
          />
          <div className="mt-1 text-right text-[11px] text-muted-foreground">
            {body.length} / 280
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={isAnon}
                onChange={(e) => {
                  setIsAnon(e.target.checked);
                  if (!e.target.checked) setPersona(null);
                }}
                className="sr-only"
              />
              <span
                aria-hidden
                className={`relative h-5 w-9 rounded-full transition-colors ${
                  isAnon ? "bg-fire" : "bg-border"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                    isAnon ? "translate-x-4" : "translate-x-0.5"
                  }`}
                />
              </span>
              {isAnon ? "Anonymous" : "Post anonymously"}
            </label>
            <button
              onClick={submit}
              disabled={createMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-md bg-fire px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-fire-dim disabled:opacity-60"
            >
              <Flame className="h-4 w-4" />
              Post roast
            </button>
          </div>

          {isAnon && (
            <div className="mt-3">
              <div className="mb-2 text-[11px] text-muted-foreground">
                Pick your persona:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PERSONAS.map((p) => (
                  <button
                    key={p}
                    onClick={() => setPersona(p)}
                    className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                      persona === p
                        ? "border-fire bg-fire-soft text-fire"
                        : "border-border bg-surface-2 text-muted-foreground hover:border-fire hover:text-fire"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Feed */}
        <section aria-label="Roast feed" className="flex flex-col gap-3">
          {roastsQuery.isLoading && (
            <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
              Loading roasts…
            </div>
          )}
          {roastsQuery.isError && (
            <div className="rounded-xl border border-destructive bg-surface p-6 text-center text-sm text-destructive">
              Failed to load the wall. Try again.
            </div>
          )}
          {roastsQuery.data && roastsQuery.data.length === 0 && (
            <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
              The wall is empty. Be the first to light it up.
            </div>
          )}
          {roastsQuery.data?.map((r, i) => (
            <RoastCard
              key={r.id}
              roast={r}
              currentUserId={user?.id ?? null}
              featured={i === 0 && r.fire + r.skull > 0}
            />
          ))}
        </section>
      </div>
    </div>
  );
}

export function TabsNav({
  active,
}: {
  active: "wall" | "leaderboard" | "hall";
}) {
  const items = [
    { key: "wall", label: "🔥 The Wall", to: "/wall" as const },
    { key: "leaderboard", label: "📊 Leaderboard", to: "/leaderboard" as const },
    { key: "hall", label: "👑 Hall of Flame", to: "/hall" as const },
  ];
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-border">
      {items.map((it) => (
        <Link
          key={it.key}
          to={it.to}
          className={`whitespace-nowrap px-4 py-2.5 text-sm font-medium transition-colors ${
            active === it.key
              ? "border-b-2 border-fire text-fire"
              : "border-b-2 border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          {it.label}
        </Link>
      ))}
    </div>
  );
}
