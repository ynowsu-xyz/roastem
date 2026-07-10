import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Flame } from "lucide-react";

import { AppNav } from "@/components/AppNav";
import { RoastCard } from "@/components/RoastCard";
import { listRoasts } from "@/lib/roasts.functions";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

function LandingPage() {
  const list = useServerFn(listRoasts);
  const q = useQuery({
    queryKey: ["roasts-public"],
    queryFn: () => list(),
  });

  const previewRoasts = q.data?.slice(0, 3) ?? [];
  const stats = q.data ?? [];
  const totalRoasts = stats.length;
  const totalReactions = stats.reduce((acc, r) => acc + r.fire + r.skull, 0);

  return (
    <div className="min-h-screen bg-background">
      <AppNav />

      <section className="hero-glow overflow-hidden px-5 pb-10 pt-14 text-center">
        <div className="relative z-10">
          <div className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-fire">
            Your reputation ends here
          </div>
          <h1 className="roast-heading mx-auto max-w-2xl text-[clamp(3.25rem,10vw,6rem)] leading-[0.95] text-foreground">
            SAY WHAT
            <br />
            <span className="text-fire">NOBODY</span>
            <br />
            DARES TO
          </h1>
          <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
            Post a roast, earn reactions, climb the leaderboard. Free to join —
            and you can never unread what's already on the wall.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 rounded-md bg-fire px-6 py-3 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-fire-dim"
            >
              <Flame className="h-4 w-4" />
              Join the wall
            </Link>
            <a
              href="#preview"
              className="inline-flex items-center rounded-md border border-border bg-transparent px-6 py-3 text-[15px] font-medium text-foreground transition-colors hover:border-fire hover:text-fire"
            >
              Preview
            </a>
          </div>

          <div className="mx-auto mt-10 flex max-w-md justify-center gap-8 border-t border-border pt-8">
            <Stat num={totalRoasts.toLocaleString()} label="roasts posted" />
            <Stat num={totalReactions.toLocaleString()} label="reactions" />
            <Stat num="24h" label="leaderboard reset" />
          </div>
        </div>
      </section>

      <section
        id="preview"
        className="mx-auto max-w-2xl px-4 pb-16"
        aria-label="Preview of the wall"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="roast-heading text-2xl text-foreground">
            Latest on the wall
          </h2>
          <Link
            to="/auth"
            className="text-xs font-semibold uppercase tracking-widest text-fire hover:underline"
          >
            See it all →
          </Link>
        </div>

        {q.isLoading && (
          <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
            Loading…
          </div>
        )}
        {q.data && previewRoasts.length === 0 && (
          <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
            The wall is empty. Be the first to light it up.
          </div>
        )}
        <div className="flex flex-col gap-3">
          {previewRoasts.map((r) => (
            <RoastCard
              key={r.id}
              roast={r}
              currentUserId={null}
              interactive={false}
            />
          ))}
        </div>
        {previewRoasts.length > 0 && (
          <div className="mt-6 text-center">
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 rounded-md bg-fire px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-fire-dim"
            >
              <Flame className="h-4 w-4" />
              Join to react and post
            </Link>
          </div>
        )}
      </section>

      <footer className="border-t border-border px-5 py-6 text-center text-xs text-muted-foreground">
        <span className="roast-heading text-fire">ROAST EM</span> · Post
        responsibly. Or don't.
      </footer>
    </div>
  );
}

function Stat({ num, label }: { num: string; label: string }) {
  return (
    <div>
      <div className="roast-heading text-3xl leading-none text-fire">{num}</div>
      <div className="mt-1 text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}
