import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { AppNav } from "@/components/AppNav";
import { getLeaderboard } from "@/lib/roasts.functions";
import { TabsNav } from "./wall";

export const Route = createFileRoute("/_authenticated/leaderboard")({
  head: () => ({
    meta: [
      { title: "Leaderboard — Roast Em" },
      { name: "description", content: "Today's hottest roasts." },
    ],
  }),
  component: LeaderboardPage,
});

function useCountdown() {
  const [text, setText] = useState("--:--:--");
  useEffect(() => {
    function tick() {
      const now = new Date();
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      const diff = midnight.getTime() - now.getTime();
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setText(
        `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`,
      );
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return text;
}

function LeaderboardPage() {
  const fetchLb = useServerFn(getLeaderboard);
  const q = useQuery({
    queryKey: ["leaderboard"],
    queryFn: () => fetchLb(),
    refetchInterval: 30000,
  });
  const countdown = useCountdown();

  const rankColor = (i: number) =>
    i === 0
      ? "text-gold"
      : i === 1
        ? "text-silver"
        : i === 2
          ? "text-bronze"
          : "text-muted-foreground";

  return (
    <div className="min-h-screen bg-background">
      <AppNav />
      <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-6">
        <TabsNav active="leaderboard" />

        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <h1 className="roast-heading text-2xl text-foreground">
              Today's Leaderboard
            </h1>
            <div className="text-[11px] text-muted-foreground">
              Resets in <span className="font-mono font-semibold text-fire">{countdown}</span>
            </div>
          </div>

          {q.isLoading && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Loading…
            </div>
          )}
          {q.data && q.data.length === 0 && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No reactions in the last 24 hours yet. Get roasting.
            </div>
          )}
          {q.data && q.data.length > 0 && (
            <ol className="divide-y divide-border">
              {q.data.map((r, i) => (
                <li key={r.id} className="flex items-center gap-3 py-3">
                  <div className={`roast-heading w-8 text-center text-2xl ${rankColor(i)}`}>
                    {i + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] italic text-foreground">
                      "{r.body}"
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      → {r.target} · {r.displayName}
                    </div>
                  </div>
                  <div className="whitespace-nowrap font-mono text-[13px] text-fire">
                    🔥{r.fire} 💀{r.skull}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        <p className="text-center text-xs text-muted-foreground">
          Daily reset at midnight. Weekly Royalty crowned every Sunday.
        </p>
      </div>
    </div>
  );
}
