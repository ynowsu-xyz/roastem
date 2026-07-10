import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crown } from "lucide-react";

import { AppNav } from "@/components/AppNav";
import { RoastCard } from "@/components/RoastCard";
import { useAuth } from "@/hooks/use-auth";
import { getHall } from "@/lib/roasts.functions";
import { TabsNav } from "./wall";

export const Route = createFileRoute("/_authenticated/hall")({
  head: () => ({
    meta: [
      { title: "Hall of Flame — Roast Em" },
      { name: "description", content: "The week's most iconic roasts." },
    ],
  }),
  component: HallPage,
});

function HallPage() {
  const { user } = useAuth();
  const fetchHall = useServerFn(getHall);
  const q = useQuery({
    queryKey: ["hall"],
    queryFn: () => fetchHall(),
    refetchInterval: 60000,
  });

  return (
    <div className="min-h-screen bg-background">
      <AppNav />
      <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-6">
        <TabsNav active="hall" />

        {q.data?.royalty && (
          <div className="flex items-center gap-4 rounded-xl border border-gold/40 bg-gradient-to-br from-[oklch(0.24_0.06_75)] to-surface p-5">
            <Crown className="h-10 w-10 text-gold" />
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-gold">
                This week's roast royalty
              </div>
              <div className="roast-heading text-2xl text-foreground">
                {q.data.royalty.displayName}
              </div>
              <div className="text-xs text-muted-foreground">
                🔥 {q.data.royalty.fire} · Top roast on "{q.data.royalty.target}"
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <h2 className="roast-heading text-2xl text-foreground">
            Hall of Flame
          </h2>
          <span className="rounded bg-fire-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-fire">
            7 days
          </span>
        </div>

        <section className="flex flex-col gap-3">
          {q.isLoading && (
            <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
              Loading…
            </div>
          )}
          {q.data && q.data.roasts.length === 0 && (
            <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
              No entries yet this week.
            </div>
          )}
          {q.data?.roasts.map((r) => (
            <RoastCard
              key={r.id}
              roast={r}
              currentUserId={user?.id ?? null}
            />
          ))}
        </section>
      </div>
    </div>
  );
}
