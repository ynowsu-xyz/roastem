import { Link, useRouter } from "@tanstack/react-router";
import { Flame, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";

export function AppNav() {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    router.navigate({ to: "/", replace: true });
  }

  return (
    <nav className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background/90 px-5 backdrop-blur-md">
      <Link to="/" className="flex items-center gap-2">
        <span className="roast-heading text-2xl text-fire">
          ROAST <span className="text-foreground">EM</span>
        </span>
      </Link>
      <div className="flex items-center gap-3">
        {user ? (
          <>
            <Link
              to="/wall"
              className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline"
            >
              Wall
            </Link>
            <Link
              to="/leaderboard"
              className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline"
            >
              Leaderboard
            </Link>
            <Link
              to="/hall"
              className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline"
            >
              Hall
            </Link>
            <button
              onClick={signOut}
              aria-label="Sign out"
              className="flex items-center gap-1.5 rounded-md border border-border bg-transparent px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-fire hover:text-fire"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </>
        ) : (
          <Link
            to="/auth"
            className="inline-flex items-center gap-1.5 rounded-md bg-fire px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-fire-dim"
          >
            <Flame className="h-4 w-4" />
            Join
          </Link>
        )}
      </div>
    </nav>
  );
}
