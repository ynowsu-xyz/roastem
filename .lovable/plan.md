
# Roast Em — step-by-step rebuild

Your call on the tricky bits:
- **Targets stay as free text** (a name, an @handle, or just "Group Chat"). No entity table, no requirement that the target already has an account. Later, if a target string matches a signed-up user's handle, we can auto-link — but that's optional polish, not step 1.
- **Notifications: in-app bell only** (no email, no push).
- **Pagination: leave as-is** for now.
- **Reset cadence: daily leaderboard + weekly ceremony.** My take → keep both. Daily keeps the wall feeling alive (new #1 every 24h = daily reason to come back). Weekly is the *ceremony* — crown "Roast Royalty of the Week", archive the week, big visual moment. Two different loops, they don't compete.
- **No payments yet.** "Join" = free sign-up until we're ready.

---

## The stack (what actually runs)

- **Frontend:** TanStack Start (React 19 + Vite 7), file-based routing under `src/routes/`.
- **Styling:** Tailwind v4 with semantic tokens in `src/styles.css` (your fire/gold/surface colors become `--color-fire`, `--color-gold`, etc.). Fonts (Bebas Neue, Inter, Space Mono) loaded via `<link>` in the root route.
- **Backend:** Lovable Cloud → Postgres + Auth + server functions. No separate service, no external accounts.
- **Server logic:** `createServerFn` (typed RPC). No edge functions unless we hit webhooks later.
- **Data fetching:** TanStack Query (already in the template).
- **Deploy:** click **Publish** → live at `<slug>.lovable.app`. Backend deploys automatically; frontend re-publishes on click.

---

## Step 1 — Enable Cloud + auth + shared wall (the foundation)

Ships: real accounts, one shared wall, roasts persist forever.

**Database (migration):**
```
profiles(id → auth.users, username unique, avatar_color, created_at)
roasts(id, author_id, target_text, body, is_anon, persona, created_at)
reactions(id, roast_id, user_id, type: 'fire'|'skull', unique(roast_id, user_id))
counter_roasts(id, roast_id, author_id, body, created_at)
```
- RLS on all tables. Read: any signed-in user. Write: `auth.uid()` matches author.
- Trigger auto-creates a `profiles` row on signup.
- `user_roles` table set up now (empty) so moderation can plug in later without a migration.

**Auth:** email/password + Google sign-in.

**Routes:**
- `/` — public landing (hero + read-only preview of latest 5 roasts for shareability).
- `/auth` — sign in / sign up.
- `/_authenticated/wall` — the live wall (submit box + feed).
- `/_authenticated/leaderboard` — today's ranking.
- `/_authenticated/hall` — hall of flame + royalty card.

**Server functions:** `listRoasts`, `postRoast`, `toggleReaction`, `postCounter`, `getLeaderboard`, `getHall`.

**Technical fixes rolled into step 1** (see "Code health" below): XSS-safe rendering, tokenized styles, focus states, ESC-close modals.

## Step 2 — Anonymous personas + counter chains polished

Ships: persona picker wired to `is_anon` + `persona` fields. Counter-roasts render as threaded replies with their own reactions.

## Step 3 — Daily leaderboard + weekly ceremony

- Daily leaderboard: server-side query filtered to `created_at > now() - 24h`, sorted by fire+skull. Resets visually at local midnight (the countdown you already have).
- Weekly ceremony: Sunday 11:59pm, a scheduled job snapshots the week's top roast + top author into a `weekly_royalty` table. Hall of Flame shows the current reign + past crowns. Big visual reveal Monday morning.
- Users see: "Reset in 08:42:11" (daily) + "New Royalty crowned in 2d" (weekly).

## Step 4 — In-app notification bell

Ships: bell icon in nav with unread count. Triggers:
- Someone reacts to your roast (batched: "3 people fired your roast on Carlo")
- Someone counter-roasts you
- Your roast hits #1 on the daily leaderboard
- You get crowned Weekly Royalty

`notifications` table + realtime subscription so the bell updates live. Click a notification → jumps to the roast.

## Step 5 — Sharing (the growth loop)

Public per-roast page at `/r/:id` — no login needed to view. OG image auto-generated from the roast text so it looks great when pasted in Messenger/Twitter/IG. This is the free marketing that makes the wall grow.

## Step 6 — Roast Battles (1v1)

Dedicated mode: two people take a target, community votes, winner takes the slot for 24h. This is what your dashboard already teases but doesn't build.

## Later (not scheduled, say the word)

- ₱20 paywall via Paddle (supports PHP better than Stripe for your market)
- Moderation queue + reporting
- Streaks & persona XP
- Auto-link targets to accounts when handles match

---

## Code health fixes (baked into step 1, non-negotiable)

- **XSS**: your prototype does `innerHTML` with raw roast text. One post with `<img onerror=...>` owns every viewer. React renders text as children by default → fixed for free once ported.
- **Onclick string interpolation**: `openShare('${r.text.replace(/'/g,"\\'")}')` breaks on newlines and is another XSS path. Replaced with React event handlers.
- **Design tokens**: all your colors (`--fire`, `--gold`, `--skull`, surfaces) move into `src/styles.css` as oklch tokens. No more inline `style="..."` in components. Dark mode still works out of the box.
- **Accessibility**: focus rings on `.tab` and `.react-btn`, ESC/click-outside closes modals, focus trap inside them, aria-labels on icon buttons, `--muted` bumped for WCAG contrast.
- **Server-side counts**: `fire` and `skull` on `roasts` were client-side counters. Now they're computed from the `reactions` table so counts are truthful and can't be faked.
- **Anonymous is real**: server stores `author_id` (needed for moderation) but the API never returns it for anon roasts. Personas are the only public identity.
- **Rate limits**: soft cap of 10 roasts / user / hour so nobody floods the wall. Server-enforced.

---

## Deploy answer (recap)

Once step 1 ships and you click **Publish**:
1. Frontend goes live at `<slug>.lovable.app` — public.
2. Backend (database + server functions) is already live automatically.
3. Every visitor sees the same wall, backed by Postgres.
4. Later frontend changes need another **Publish** click; backend changes auto-deploy.
5. You can export the full database anytime from Cloud → Advanced → Export data.

---

**Approve this and I'll start with Step 1** (Cloud + auth + shared wall + code-health fixes). Everything after can be reordered — just say which step you want next when we get there.
