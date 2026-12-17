# ΦARK Daily Chart Quest — System & Product Design Specification

**Date:** 2026-12-18  
**Status:** Ready for Final Approval  
**Scope:** Full-stack feature across `packages/db`, `packages/shared`, `apps/api`, `apps/web`, `apps/bot`, `Caddyfile`, and `ark-watch` quest generator.

---

## 1. Intent & The Why

Retail traders routinely avoid manual backtesting because it is tedious, clerical, and heavily distorted by hindsight bias and curve-fitting—causing strategies that look profitable in backtests to fail live. Conversely, pure forward testing is psychologically honest but takes months to accumulate statistically meaningful repetitions.

**ΦARK Daily Chart Quest** bridges this gap by compressing forward-testing uncertainty into a **2–4 minute Blind Multi-Timeframe (MTF) Execution & Calibration Drill** that:
1. **Builds real trading skill and retention** for ΦARK Hub members via deliberate practice, pre-committed risk management, probabilistic calibration, and disciplined patience (`WAIT / NO-TRADE`), seamlessly synchronized with ΦARK Hub's existing pure-computed gamification engine (ΦP, Φ Ranks, Badges, Streaks, Weekly Challenges, Playbooks).
2. **Acts as a standalone, public, viral marketing funnel** where every quest has its own shareable public URL (`/q/:slug`), standalone cohort statistics, standalone leaderboard, spoiler-free OG share card, and **embeddable external widget (`/embed/q/:slug`)**—while remaining centrally authored, moderated, and measured from ΦARK Hub's Admin Desk.

---

## 2. Goals, Non-Goals, & Anti-Goals

### Goals
- **Zero-friction public play:** Anyone can open `/q/:slug` or an embedded widget `/embed/q/:slug` without logging in, inspect Blind MTF charts (`HTF`, `MTF`, `LTF`), lock a risk-defined Sniper Ticket, watch a bar-by-bar replay reveal, and immediately see their outcome, cohort distribution, and rank percentile.
- **Constructive, evidence-based gamification:** Reward **execution discipline and calibration** (MTF inspection, valid SL/TP R:R, explicit invalidation, honest numeric confidence via Brier Score, and disciplined `NO-TRADE` on chop/trap regimes) rather than raw lucky outcomes.
- **Standalone Quest Hub + Centralized Control:** Every quest operates as an independent shareable challenge with its own statistics, leaderboard, OG preview, and debrief thread, while all quest creation, scheduling, visibility, embed policies, and funnel analytics are managed centrally in `/admin/quests`.
- **Seamless ecosystem sync:** Authenticated members (and guests who sign in/register via a signed claim token right after reveal) automatically sync verified quest attempts into `computeUserGamification()` (`packages/shared/src/gamification.ts`).
- **Institutional-grade anti-cheat & embed security:** Zero server-side data leaks before submission, price-scale normalization, strict MTF cutoff integrity, 1-minute sub-bar SL/TP sequencing, Sybil-resistant public leaderboards, and clickjacking-proof stateless embeds.

### Non-Goals
- Replacing full-featured discretionary bar-by-bar trading simulators (such as FX Replay or TradingView Bar Replay) with active mid-trade order management (partial closes, trailing SL, scaling in/out).
- Real-money or paper-account brokerage execution.
- Live streaming market quotes inside the quest chart (all quests use immutable, pre-baked historical bundles).

### Anti-Goals (What Would Make This a Failure Even If It Works Technically)
- **"Gamblification":** Binary "Up/Down" reflex clicking, frantic countdown timers, unlimited rapid-fire tilt loops, or per-trade casino confetti that trains overtrading and outcome bias.
- **Polluting live trading records:** Simulated quest trades must NEVER be inserted into `trade_journals` or distort a member's real equity curve, winrate, or R-Multiple journal analytics.
- **Hindsight leaks:** Exposing real tickers, real calendar dates, raw recognizable price levels (e.g. `2650` for Gold, `90000` for BTC), unsealed `future_bars` in network responses, or still-forming HTF bars that leak right-edge closes.
- **Cross-origin auth vulnerabilities:** Allowing third-party websites hosting `/embed/q/:slug` to clickjack or piggyback on authenticated ΦARK Hub session cookies.

---

## 3. Architectural Approaches & Selected Design

### Approaches Considered
1. **Approach 1 — Unified Mini-App in `apps/web` (`/q/:slug`, `/app/quest`, `/admin/quests`, `/tma/quest`) + Secure Embedded Widget (`/embed/q/:slug`) [SELECTED]**
   - Extends `apps/web`'s proven public-share pattern (`/j/:slug`, `/p/:handle` in `App.tsx` and `@journalCrawler` in `Caddyfile`).
   - Lazy-loads `lightweight-charts` v5 exclusively on quest routes so main app bundle size stays unaffected.
   - Zero new Docker containers, subdomains, or cross-domain SSO friction; guest → register claim flow happens same-origin.
   - Adds strict path-scoped framing headers in `Caddyfile` so ONLY `/embed/q/*` (stateless guest mode) and `/tma/quest` (Telegram WebView) are frameable while the rest of ΦARK Hub stays `X-Frame-Options: SAMEORIGIN`.
2. **Approach 2 — Dedicated Standalone Workspace (`apps/quest` → `quest.srikresna.tech`)**
   - Mirrors `apps/terminal` (`watch.srikresna.tech`) with a separate Vite bundle, Nginx container, DNS subdomain, and `crossSubDomainCookies` SSO.
   - *Rejected for now:* Adds deployment/infra maintenance, duplicates theme/i18n/auth scaffolding, and introduces cross-subdomain redirect friction during guest conversion, without delivering capabilities Approach 1 cannot provide cleanly.
3. **Approach 3 — Standalone + Full Authenticated Cross-Domain Widget**
   - Supports authenticated member actions inside third-party iframes using non-cookie bearer tokens.
   - *Rejected:* Unnecessary attack surface and browser storage partitioning headaches (Safari ITP / Chrome 3PCD). Keeping `/embed/q/*` strictly stateless guest-mode with top-level tab claim (`target="_blank"`) delivers full embeddability with maximum security.

---

## 4. Core Product Mechanics & User Flows

### 4.1 Surface Map

| Route | Auth Mode | Framing Policy (`Caddyfile`) | Purpose |
| --- | --- | --- | --- |
| `/q` | Public (auto-detects session) | `SAMEORIGIN` | Public Quest Hub: Today's Daily Quest + Featured Public Campaign Quests |
| `/q/:slug` | Public (auto-detects session) | `SAMEORIGIN` | Standalone Shareable Quest Page (play, reveal, per-quest stats, per-quest leaderboard, debrief, share/embed) |
| `/embed/q/:slug` | Strictly Stateless Guest (`credentials: "omit"`) | Routed through `apps/api` HTML shell emitting dynamic per-quest HTTP `CSP: frame-ancestors` (default `https:`, exact allowlist, or `403` when disabled); no `X-Frame-Options` | Embeddable interactive widget for external blogs, landing pages, and partner sites |
| `/tma/quest` & `/tma/quest/:slug` | Telegram `initData` HMAC-SHA256 (`Authorization: tma ...`) | `CSP frame-ancestors https://web.telegram.org https://*.telegram.org` | Chrome-less Telegram Mini App launched from `apps/bot` (supports `tgWebAppStartParam` for group Direct Links) |
| `/app/quest` & `/app/quest/:slug` | Authenticated Member (`AppShell`) | `SAMEORIGIN` | Member Arena view integrated with Φ Rank, Calibration Curve, Streak, Playbooks, and `MilestoneCelebration` |
| `/admin/quests` | Admin & Mentor (`requireMentor`) | `SAMEORIGIN` | Centralized Quest Control Desk: auto-draft queue, custom campaign creator, visibility/embed controls, marketing funnel analytics |

### 4.2 The 4-Step Gameplay Loop (Pre-Committed Sniper Ticket)

1. **Step 1 — Blind Multi-Timeframe Inspection (No Timer)**
   - User switches seamlessly between **HTF (`1D` or `4H`)**, **MTF (`1H`)**, and **LTF (`15m` or `5m`)** on an interactive `lightweight-charts` v5 candlestick canvas.
   - Optional clean overlays: toggleable Volume histogram and 1–2 neutral structure helpers (e.g., EMA 20/50, Session Separator bands for Asian / London / NY).
   - Client silently tracks which timeframes were inspected (`timeframesViewed: ["htf", "mtf", "ltf"]`) as a process signal (minimum 2 seconds view per TF to count, preventing instant rapid clicking).
   - Header displays: `QUEST #042 · BLIND MTF DRILL`, synthetic session context (e.g. `Wednesday · London/NY Overlap · Pre-Event`), and participant count—never ticker, date, or raw price.

2. **Step 2 — 3-Step Sniper Ticket (Locked Pre-Reveal)**
   - **Action Choice:** `LONG`, `SHORT`, or `WAIT / NO-TRADE`.
     - ~20–25% of scheduled daily quests are intentionally curated **chop / whipsaw / liquidity-trap / pre-news coin-flip regimes** where `WAIT / NO-TRADE` is the optimal decision.
   - **If `LONG` or `SHORT`:**
     - Choose order type: **Market (at cutoff close `100.00`)** or **Limit** (placed visually on LTF chart).
     - Drag visual **Entry**, **Stop Loss (Invalidation)**, and **Take Profit** handles directly on the LTF chart with a shaded **R-Box** overlay and live computed **Planned R:R** badge.
     - Validation rules: SL must be on the invalidation side of Entry; TP must be on the reward side; minimum SL distance `≥ 0.15 × ATR(14)` on LTF (prevents micro-stop gaming); for Limit orders, maximum entry distance from cutoff close `≤ 2.0 × ATR(14)` (prevents unreachable dummy limit orders); minimum planned R:R `≥ 1.0` to qualify for full discipline points (target benchmark `≥ 1.2R`).
   - **Pre-Commitment Metadata (Required for Full Process Score, Optional Quick-Skip for Guests):**
     - **Setup / Reason Tag** (1-tap chip: e.g., *Liquidity Sweep*, *BOS / Retest*, *HTF Trend Continuation*, *Range / Chop Trap*, *Event Risk Pass*, or synced with member's own Playbook names if logged in).
     - **Invalidation Trigger** (short 1-line input or quick-select chip, e.g., *"Close below LTF HL"*, forcing disconfirmatory thinking).
     - **Numeric Confidence Slider:** `50%` to `95%` (5% increments) representing subjective probability that their chosen action succeeds (TP hit for Long/Short, or market remains choppy/traps both sides for `NO-TRADE`).

3. **Step 3 — Server-Sealed Bar-by-Bar Replay Reveal**
   - Clicking **Lock & Reveal** sends `POST /api/quests/:slug/submit`.
   - Server grades the attempt deterministically against sealed **1-minute sub-bars**, persists the attempt, and returns `futureLtfBars`, exact fill/exit bar timestamps, MAE/MFE markers, unmask metadata, scoring breakdown, and updated cohort stats.
   - Frontend animates `futureLtfBars` bar-by-bar at **4–8 bars/sec** (with **Pause**, **Speed 1×/2×**, **Scrub**, and **Skip to Result** controls), rendering entry fill marker, live excursion / MAE drawdown highlight, and final TP/SL/Expiry stamp.
   - Mid-reveal editing is strictly impossible (ticket is immutable server-side before reveal payload is ever transmitted).

4. **Step 4 — Unmask, Dual-Track Scorecard, Standalone Hub, & Funnel Conversion**
   - **Unmask Card:** Reveals real **Symbol** (e.g., `XAUUSD`), **Real Date & Session**, **Market Regime** (`Trend Continuation`, `Liquidity Sweep Reversal`, `Chop / Whipsaw Trap`, `Macro Shock`), **Macro Economic Catalyst** (if aligned with `ark-watch` calendar event, e.g., `US CPI YoY +0.2% surprise`), and **Mentor Debrief Note** (if curated).
   - **Dual-Track Scorecard (Process First, Outcome Second):**
     - Displays **Process & Calibration Score (0–100)** + **ΦP Earned** *first*, followed by **Simulated R-Multiple**, **MAE / MFE**, and **Brier Calibration feedback** (e.g., *"You stated 80% confidence — over the last 30 quests your 80% calls hit 64%"*).
     - Celebratory effects (`MilestoneCelebration.tsx`) fire ONLY for rank-ups, badge unlocks, or calibration milestones—never per-trade fills.
   - **Standalone Quest Hub (Unlocked Post-Reveal):**
     - **Cohort Distribution:** `% Long · % Short · % No-Trade`, Median Planned R:R, Desk Average R, and Top Setup Tags.
     - **Per-Quest Leaderboard:** Official verified rankings for this specific quest + user's exact percentile (*"Beat 78% of 312 traders on Quest #042"*).
     - **Spoiler-Gated Desk Debrief:** Comment/rationale thread visible ONLY after submitting an attempt on this quest (authenticated members can post; guests can read preview and sign in to join).
     - **Viral Share & Embed Bar:**
       - 1-click copy **Spoiler-Free Text + Link** (`ΦARK Quest #042 | +2.1R | Process 92/100 | MTF 3/3 | 🔥 14d → https://ark.srikresna.tech/q/042`) — zero ticker or direction spoilers.
       - Download/Share **Spoiler-Free PNG Result Card** (`/api/og/quest-result/:attemptId.png`).
       - **Copy Embed Code** button (for quests with `embedEnabled = true`).
     - **Member Playbook Loop:** For logged-in members, 1-click **"Save Study Case to Playbook"** attaches the unmasked snapshot metadata & lesson note to a chosen playbook in `trading_playbooks` without touching `trade_journals`.
     - **Guest Conversion CTA:** For unauthenticated guests (and embed users via `target="_blank"`), prominent post-reveal card: *"Claim +55 ΦP, put your score on the Official Quest #042 Leaderboard, and track your 30-day Calibration Curve → Continue with Discord / Email / Passkey"*, passing the single-use `guestAttemptToken`.

---

## 5. Dual-Track Scoring, Execution Engine, & Gamification Sync

### 5.1 Deterministic 1-Minute Execution Engine (Server-Side)

All prices in the engine operate in the quest's **rebased price space** (where cutoff close = `100.00`). Evaluation runs sequentially over the sealed `future_1m_bars` window (default horizon: `240` 1m bars = 4 hours for intraday LTF `5m/15m` quests, or configurable per scenario up to `1440` 1m bars = 24 hours).

1. **Spread & Slippage Realism:** Apply a small asset-class-calibrated friction buffer `spreadBps` (stored on scenario, e.g., `1.5 bps` FX major, `3.0 bps` Gold/Indices, `5.0 bps` Crypto) against entry/stop fills so razor-thin unrealistic stops get penalized fairly.
2. **Entry Fill Logic:**
   - **Market:** Filled immediately at bar 0 open (`100.00 ± spread`).
   - **Limit:** Scans `future_1m_bars` until bar range `[low, high]` touches `entryPrice`. If untouched by horizon end → outcome = `unfilled` (`simulatedR = 0.0`).
3. **SL / TP Resolution & Conservative Tie-Breaking:**
   - Starting from the fill bar onward, check `sl` and `tp` against each 1m bar's `[low, high]`.
   - If **both SL and TP are touched within the same 1-minute bar**, resolve conservatively to **SL first** (standard institutional backtest hygiene, preventing optimistic fill bias).
   - Track **MAE (Max Adverse Excursion in R)** and **MFE (Max Favorable Excursion in R)** across all bars while position is open.
   - If neither SL nor TP hits before horizon end → close mark-to-market at final bar close (`outcome = "expired"`, `simulatedR = (finalClose - fillPrice) / riskDistance` signed by direction, clamped to `[-1.0, plannedRr]`).
4. **Evaluating `WAIT / NO-TRADE`:**
   - Every scenario carries a server-computed `optimalRegime` (`directional_long`, `directional_short`, or `no_trade_trap`) determined during pack generation (a scenario is labeled `no_trade_trap` if neither direction reaches `≥ 1.5 × ATR` cleanly without first sweeping `≥ 1.0 × ATR` in the opposite direction, or if manually marked by Mentor/Admin).
   - If user chooses `NO-TRADE`:
     - On a `no_trade_trap` scenario → `outcome = "no_trade_good"` (positive calibration hit = `1`).
     - On a clean directional scenario → `outcome = "no_trade_missed"` (neutral R = `0.0`, calibration hit = `0`, zero negative R penalty).

### 5.2 Strictly Proper Calibration (Brier Score)

Let $p \in [0.50, 0.95]$ be the user's stated numeric confidence, and $y \in \{0, 1\}$ be the binary realization:
- For `LONG` / `SHORT`: $y = 1$ if `simulatedR > 0` (TP hit or positive expiry), else $y = 0$ (unfilled orders are excluded from Brier penalty).
- For `NO-TRADE`: $y = 1$ if `outcome === "no_trade_good"`, else $y = 0$.

$$\text{Brier} = (p - y)^2 \in [0.0025, 0.9025]$$

$$\text{CalibrationPoints} = \text{round}\big(25 \times (1 - \text{Brier})\big) \in [2, 25]$$

Lower Brier is better (`0.00` = perfect, `0.25` = 50/50 coin flip). Because Brier is a **strictly proper scoring rule**, stating 95% confidence when genuinely unsure incurs a steep penalty (`(0.95 - 0)^2 = 0.9025`) when wrong, mathematically incentivizing calibrated honesty.

### 5.3 Process Score (0–100), Per-Quest Leaderboard Score, & ΦP Integration

#### A. Per-Quest Composite Score (0–100 — Used for Standalone Quest Leaderboard)
- **Process Discipline (max 50 pts):**
  - MTF Inspection: `HTF + MTF + LTF` all viewed = **20 pts** (2 TFs = 10 pts, 1 TF = 0 pts).
  - Risk Structure: Valid `LONG`/`SHORT` with `plannedRr >= 1.2` and `sl >= 0.15 ATR` = **15 pts** (`1.0 <= plannedRr < 1.2` = 8 pts); OR `NO-TRADE` with tag/invalidation = **15 pts**.
  - Pre-Commitment: Playbook/Setup Tag + Invalidation Trigger logged before reveal = **15 pts** (tag only = 8 pts).
- **Calibration Score (max 25 pts):** `CalibrationPoints` from Brier formula above (for legitimate `unfilled` limit orders within `≤ 2.0 ATR`, `brierScore = null` and `calibrationScore = 10` neutral, excluded from rolling Brier average).
- **Bounded Execution Outcome (max 25 pts):**
  - `LONG` / `SHORT` (filled): `round(clamp((simulatedR + 1.0) / 3.5, 0, 1) * 25)` (maps `-1.0R → 0 pts`, `0R → 7 pts`, `+1.0R → 14 pts`, `+2.5R+ → 25 pts` — bounded so reckless 10R lottery bets cannot dominate). `unfilled` = `0 pts`.
  - `NO-TRADE`: `no_trade_good` = **22 pts**; `no_trade_missed` = **8 pts** (capital preservation still beats reckless `-1R` stops).
- **Tie-breakers on Per-Quest Leaderboard:** (1) Higher Process+Calibration subtotal, (2) Lower Brier Score, (3) Lower MAE, (4) Earlier submission timestamp.

#### B. Syncing to ΦARK Hub `computeUserGamification()` (`packages/shared/src/gamification.ts`)
Because ΦP in ΦARK Hub is **purely computed** from raw activity rows (no mutable XP column), we add a lightweight `chartQuestAttempts: GamificationChartQuestInput[]` array to `GamificationUserInput` (including scenario `kind` and `activeDateKey`). All ΦP totals and daily caps are **computed purely inside `computeUserGamification()`** (the persisted `questPhiPoints` column on `chart_quest_attempts` is a single-attempt preview snapshot only):
- **ΦP per Verified Quest Attempt (Daily Cap: max 2 scored quests per UTC day toward ΦP, ranked by highest single-attempt ΦP on that UTC completion/claim day):**
  - Base Process & Calibration ΦP: `round((processScore + calibrationScore) * 0.6)` → **up to 45 ΦP** (max `(50 + 25) × 0.6`).
  - Bounded Execution Bonus: awarded **only** when `outcome === "tp"`, `(outcome === "expired" && simulatedR > 0)`, or `outcome === "no_trade_good"`, equal to `round(outcomeScore * 0.6)` → **up to +15 ΦP** (strictly `0` for `sl`, `unfilled`, `no_trade_missed`, or `<= 0R` expiry).
  - **Max 60 ΦP per quest** (comparable to a structured Daily Plan + Review = 50 ΦP, keeping live journaling at up to 90 ΦP/trade as the highest-value core activity).
- **Late Daily Quests & Campaign Quests Eligibility:**
  - Past Daily Quests (played after their UTC `activeDateKey`) and open Campaign Quests remain playable via shareable links, award ΦP (within the 2/day cap), progress badges, and appear on that quest's Official Per-Quest Leaderboard unless `closesAt` has passed (campaigns may set `closesAt`; daily quests stay open for viral share links with a visual "Archive Entry" tag if completed after `activeDateKey`).
  - **Quest Streak** advances ONLY when completing **today's** Daily Quest on its `activeDateKey` UTC day.
- **Daily Quests, Badges, Weekly Challenges, & Streaks:**
  - **Daily Quest Slot:** Add `"Complete Today's Blind MTF Quest"` (+25 ΦP) to `dailyQuests` in `gamification.ts`.
  - **Quest Streak & Pure-Computed Streak Freezes (Strictly Separate from Main Daily Streak):** Quest Streak is tracked **independently** from ΦARK Hub's main live-trading `dailyStreak` (so live journaling/plan discipline streaks remain uncompromised). Quest Streak is replayed chronologically inside `computeUserGamification()` across UTC weekday `activeDateKey`s (skipping UTC weekends): every 5 consecutive weekday completions earns `+1` freeze (cap `2` stored), which is **auto-consumed deterministically** on a missed weekday with zero mutable freeze columns in Postgres.
  - **New Tiered Badges (5 Tiers each, `Bronze` → `Sovereign Φ`):**
    1. `Blind Tape Reader` (verified attempts with 3/3 MTF inspection: `5 / 20 / 50 / 120 / 250`).
    2. `Calibrated Mind` (monotonic cumulative count of verified Brier-eligible quests—starting from quest #20 onward, evaluated chronologically—where the user's rolling 20-quest Brier score is `<= 0.20`; permanent once tiers unlock: `5 / 15 / 35 / 75 / 150`).
    3. `Patience Sentinel` (correct `NO-TRADE` calls on trap scenarios: `3 / 10 / 25 / 60 / 120`).
  - **Weekly Challenge RuleType:** Add `chart_quest_week` to `apps/api/src/routes/challenges.ts` (e.g., *"Complete 4 Blind MTF Quests with Process Score ≥ 70"*).
  - **Leaderboard Performance Guard:** In `getLeaderboardSnapshotEffect` (`apps/api/src/routes/gamification.ts`), query only compact columns `(userId, scenarioId, scenarioKind, activeDateKey, createdAt, claimedAt, processScore, calibrationScore, outcomeScore, simulatedR, outcome, brierScore, timeframesCount)` via SQL—never hydrate scenario JSONB blobs.

---

## 6. 4-Layer Anti-Cheat, Blinding, & Security Architecture

### 6.1 4-Layer Chart Anti-Cheat (Enforced Server-Side)
1. **Strict Payload Separation:** `chart_quest_scenarios` stores `blindPayload` (public-safe) and `sealedPayload` (server-only) in separate columns. `GET /api/quests/:slug` strictly selects ONLY `blindPayload`—never `sealedPayload`, real `symbol`, real `cutoffTs`, or `future_1m_bars`.
2. **Calendar Shifting with Session Preservation:** During pack generation, all timestamps in `blindPayload` are shifted by an integer number of weeks/years into a deterministic synthetic year (e.g., `2400-MM-DD`) such that **day-of-week and UTC hour/minute are preserved 100%** (Asian/London/NY Killzones and weekend gaps remain structurally authentic while real date lookup is defeated).
3. **Price Scale Rebasing:** All OHLC prices in `blindPayload` (and user ticket coordinates) are scaled linearly by `scaleFactor = 100.0 / realCutoffClose` (so cutoff close = `100.00`, with 2–4 decimal precision matching relative tick granularity). All percentage moves, ATR ratios, Fibonacci retracements, and R-Multiples are mathematically invariant under positive linear scaling while hiding iconic asset price levels.
4. **Right-Edge MTF Cutoff Synthesis:** When slicing `HTF` (`1D`/`4H`) and `MTF` (`1H`) candles at `cutoffTs`, the rightmost (in-progress) HTF and MTF candles are **reconstructed strictly from LTF bars `<= cutoffTs`** (`open = first`, `high = max`, `low = min`, `close = last`), eliminating the classic cloud-replay leak where switching to HTF reveals future high/low/close.

### 6.2 Public Leaderboard Sybil & Replay Protection
- **1 Verified Official Attempt per `(scenarioId, userId)`:** Enforced by a partial unique index in PostgreSQL (`UNIQUE (scenario_id, user_id) WHERE user_id IS NOT NULL`).
- **Cryptographic Guest Claim Flow:**
  1. When a guest submits an attempt on `/q/:slug` or `/embed/q/:slug`, server checks rate limit (`ipHash` + `scenarioId`: max 3 guest submits/IP/scenario/hour) and marks `isFirstGuestAttemptForIp = true` only on the first attempt for that `(scenarioId, ipHash)`.
  2. Server mints a short-lived (30-minute) **HMAC-SHA256 signed `guestClaimToken`** (`payload: { attemptId, scenarioId, issuedAt }`, signed with `BETTER_AUTH_SECRET` domain-separated key) ONLY if `isFirstGuestAttemptForIp === true`.
  3. If the guest clicks "Claim ΦP & Join Official Leaderboard" and signs in/registers within 30 minutes, `POST /api/quests/claim` verifies the HMAC signature, confirms the user has no prior attempt on `scenarioId`, binds `userId` to that exact first attempt, marks `isVerifiedOfficial = true`, invalidates the claim token, and triggers `syncUserMilestonesEffect`.
  4. Opening Incognito after seeing the reveal will still let someone practice, but cannot earn a claimable first-attempt token from the same IP or overwrite an existing member's official attempt.
- **Bot/Abuse Protection:** Dedicated `SlidingWindowRateLimiter` instances in `apps/api/src/index.ts` for `GET /api/quests/*` (120 req/min/IP) and `POST /api/quests/*/submit` (15 req/min/IP), plus optional Cloudflare Turnstile verification hook (`TURNSTILE_SECRET_KEY`, gracefully bypassed when unset in local dev) on guest submit endpoints when traffic spikes.

### 6.3 Embedded Widget (`/embed/q/*`) & Telegram Mini App (`/tma/quest`) Security
- **Dynamic Per-Quest HTTP CSP Enforcement (Zero Spoofable Client Checks):**
  - Global default in `Caddyfile` remains `X-Frame-Options: SAMEORIGIN` and `Content-Security-Policy: frame-ancestors 'self'`.
  - `handle /embed/q/*` in `Caddyfile` rewrites HTML document requests to `apps/api` (`GET /api/embed/shell/q/:slug`), which looks up the quest in PostgreSQL (with a short 60s LRU cache):
    - If `embedEnabled === false` or quest is not public → responds `403` with `Content-Security-Policy: frame-ancestors 'none'`.
    - If `embedAllowedOrigins` is non-empty → emits `Content-Security-Policy: frame-ancestors 'self' <sanitized origins...>;` (browser-enforced, unspoofable).
    - If `embedAllowedOrigins` is `null` → emits `Content-Security-Policy: frame-ancestors https:;`.
    - Omits `X-Frame-Options` and serves the built SPA shell HTML (while `/assets/*` continue serving directly from `web:80`).
  - Dedicated `handle /tma/*` block omits `X-Frame-Options` and sets `Content-Security-Policy: frame-ancestors https://web.telegram.org https://*.telegram.org;`.
- **Curator Preview Anti-Cheat:** Any Admin/Mentor who accesses an unmasked `sealedPayload` via `/api/admin/quests/:id` is recorded in `chart_quest_curator_views(scenarioId, userId)`; if they later submit an attempt on that quest, it is automatically marked `isVerifiedOfficial = false` (`questPhiPoints = 0`, excluded from Official Leaderboard).
- **Stateless Embed Isolation (`credentials: "omit"`):**
  - The `/embed/q/:slug` React route runs in a dedicated `EmbedQuestProvider` that NEVER sends session cookies (`credentials: "omit"`) and NEVER reads `localStorage` auth tokens.
  - All mutations from `/embed/q/:slug` go to `/api/quests/:slug/submit` with `Origin: https://ark.srikresna.tech` (same-origin from inside the iframe, passing `isAllowedMutationOrigin` natively without loosening API CORS).
  - Claiming ΦP or opening Debrief launches a top-level tab (`target="_blank" rel="noopener noreferrer"`) to `/q/:slug?claim=<guestClaimToken>`.
- **Safe `postMessage` Contract (Embed → Host Page):**
  - Only non-sensitive layout/telemetry events emitted: `{ source: "phark-quest", type: "resize", height: number }` and `{ source: "phark-quest", type: "completed", slug: string, processScore: number }`. Never emits tokens or PII.
- **Telegram Mini App Auth (`/tma/quest`):**
  - Verifies Telegram `WebApp.initData` using HMAC-SHA256 with `HMAC_SHA256("WebAppData", TELEGRAM_BOT_TOKEN)` and checks `auth_date` freshness (`<= 300s`).
  - Resolves `telegram_user_id` → `users.id` server-side; if already linked in ΦARK Hub, member plays immediately with zero login wall. If unlinked, plays as guest and gets a 1-tap link/register CTA.

---

## 7. Data Model & API Contract

### 7.1 PostgreSQL Schema Additions (`packages/db/src/schema.ts`)

1. **`chart_quest_scenarios`**
   - `id` (`text` PK), `slug` (`text` unique, e.g., `daily-042` or `nfp-gold-trap`)
   - `questNumber` (`integer` nullable unique — sequential for Daily Quests)
   - `kind` (`text`: `"daily" | "campaign"`)
   - `status` (`text`: `"draft" | "approved" | "scheduled" | "published" | "archived"`)
   - `visibility` (`text`: `"public" | "member_only"`, default `"public"`)
   - `embedEnabled` (`boolean`, default `true`)
   - `embedAllowedOrigins` (`jsonb` `string[] | null` — `null` allows any `https:` host)
   - `title` (`text`), `difficulty` (`text`: `"standard" | "advanced" | "trap"`)
   - `activeDateKey` (`text` nullable unique when `kind = 'daily'` — `YYYY-MM-DD` UTC)
   - `publishedAt` (`timestamptz` nullable), `closesAt` (`timestamptz` nullable — optional campaign leaderboard deadline; practice play remains open after close)
   - `blindPayload` (`jsonb` not null): `{ htfTf, mtfTf, ltfTf, htfBars, mtfBars, ltfBars, cutoffSyntheticTs, sessionLabel, atrLtfRebased, spreadBps, hints? }`
   - `sealedPayload` (`jsonb` not null): `{ symbol, assetClass, realCutoffTs, scaleFactor, optimalRegime, regimeTag, macroEvent?, mentorNote?, futureLtfBars, future1mBars }`
   - `createdByUserId` (`text` FK → `users.id` nullable), `createdAt`, `updatedAt`
   - Indexes: `(status, publishedAt DESC)`, `(kind, activeDateKey)`.

2. **`chart_quest_attempts`**
   - `id` (`text` PK)
   - `scenarioId` (`text` FK → `chart_quest_scenarios.id` on delete cascade)
   - `userId` (`text` FK → `users.id` on delete set null, nullable for guests)
   - `ipHash` (`text` not null — salted SHA-256 of client IP)
   - `guestClaimTokenHash` (`text` nullable unique)
   - `guestClaimExpiresAt` (`timestamptz` nullable)
   - `claimedAt` (`timestamptz` nullable)
   - `isVerifiedOfficial` (`boolean` not null default `false`)
   - `sourceSurface` (`text`: `"web_member" | "web_public" | "embed" | "tma"`)
   - `embedHost` (`text` nullable — hostname of embedding site for marketing attribution)
   - `action` (`text`: `"long" | "short" | "no_trade"`)
   - `orderType` (`text` nullable: `"market" | "limit"`)
   - `entryPriceRebased` (`doublePrecision` nullable)
   - `slPriceRebased` (`doublePrecision` nullable)
   - `tpPriceRebased` (`doublePrecision` nullable)
   - `plannedRr` (`doublePrecision` nullable)
   - `confidencePct` (`integer` not null — `50..95`)
   - `playbookTag` (`text` nullable)
   - `invalidationNote` (`text` nullable)
   - `timeframesViewed` (`jsonb` `string[]` not null)
   - `outcome` (`text` not null: `"tp" | "sl" | "expired" | "unfilled" | "no_trade_good" | "no_trade_missed"`)
   - `simulatedR` (`doublePrecision` not null)
   - `maeR` (`doublePrecision` not null default `0`)
   - `mfeR` (`doublePrecision` not null default `0`)
   - `brierScore` (`doublePrecision` nullable)
   - `processScore` (`integer` not null — `0..50`)
   - `calibrationScore` (`integer` not null — `0..25`)
   - `outcomeScore` (`integer` not null — `0..25`)
   - `compositeScore` (`integer` not null — `0..100`)
   - `questPhiPoints` (`integer` not null — `0..60`)
   - `createdAt` (`timestamptz` not null defaultNow)
   - Indexes:
     - Partial unique index `(scenarioId, userId) WHERE userId IS NOT NULL`
     - `(scenarioId, isVerifiedOfficial, compositeScore DESC, brierScore ASC, createdAt ASC)` for instant per-quest leaderboard queries
     - `(userId, createdAt DESC)` for member calibration curve & `computeUserGamification()`
     - `(scenarioId, ipHash, createdAt DESC)` for anti-Sybil check.

3. **`chart_quest_debrief_comments`**
   - `id` (`text` PK), `scenarioId` (`text` FK), `userId` (`text` FK), `attemptId` (`text` FK → `chart_quest_attempts.id`), `body` (`text` max 600 chars), `createdAt` (`timestamptz`).
   - Only readable/postable by users who have submitted an attempt on `scenarioId` (enforced server-side).

4. **`chart_quest_funnel_events`**
   - `id` (`text` PK), `scenarioId` (`text` FK), `eventType` (`text`: `"view" | "start" | "submit" | "claim" | "register_converted"`), `sourceSurface` (`text`), `embedHost` (`text` nullable), `utmSource` (`text` nullable), `createdAt` (`timestamptz`).

5. **`playbook_quest_study_cases`**
   - `id` (`text` PK), `playbookId` (`text` FK → `trading_playbooks.id` on delete cascade), `attemptId` (`text` FK → `chart_quest_attempts.id` on delete cascade), `userId` (`text` FK → `users.id` on delete cascade), `lessonNote` (`text` max 1000 chars), `createdAt` (`timestamptz`), unique `(playbookId, attemptId)`. Rendered in a dedicated "Quest Study Cases" section inside `PlaybooksPage.tsx` without mutating `trading_playbooks.exampleCharts` or `trade_journals`.

6. **`chart_quest_build_requests`** & **`chart_quest_curator_views`**
   - `chart_quest_build_requests`: `id` (`text` PK), `requestedByUserId` (`text` FK), `symbol` (`text`), `cutoffUtc` (`timestamptz`), `horizonMinutes` (`integer` default `240`), `title` (`text`), `slug` (`text`), `kind` (`text`), `mentorNote` (`text` nullable), `status` (`text`: `"pending" | "processing" | "completed" | "failed"`), `scenarioId` (`text` FK nullable), `errorMessage` (`text` nullable), `createdAt`, `updatedAt`.
   - `chart_quest_curator_views`: `(scenarioId, userId)` composite PK, `viewedAt` (`timestamptz`) — prevents curators who inspect `sealedPayload` from entering Official Leaderboards or earning ΦP on that quest.

### 7.2 REST API Endpoints (`apps/api/src/routes/quests.ts`)

| Method & Path | Access | Behavior |
| --- | --- | --- |
| `GET /api/quests/public` | Public | Lists active Daily Quest + published public Campaign Quests with participant counts & user's completion status (if logged in) |
| `GET /api/quests/:slug` | Public / Member / Embed / TMA | Returns metadata + `blindPayload` ONLY. If logged-in user already submitted, returns their full reveal + unmask + cohort stats directly. Rejects `member_only` quests for guests and rejects `embed=1` if `embedEnabled=false` |
| `POST /api/quests/:slug/submit` | Public / Member / Embed / TMA | Validates Sniper Ticket, runs 1m deterministic execution + Brier + Process scoring, persists attempt, returns `futureLtfBars` + fill/exit markers + Unmask + Scorecard + Cohort Stats + Percentile + (if eligible guest) `guestClaimToken`. Triggers `syncUserMilestonesEffect` for authenticated members |
| `POST /api/quests/claim` | Authenticated Member | Accepts `{ guestClaimToken }`, verifies HMAC + expiry + no prior user attempt, promotes guest attempt to `isVerifiedOfficial = true`, syncs ΦP/milestones, logs `claim` funnel event |
| `GET /api/quests/:slug/stats` | Public (Cohort summary gated post-submit for active play; participant count always public) | Returns per-quest Cohort Breakdown (`% Long/Short/No-Trade`, Avg R, Median R:R, Top Tags) & Official Per-Quest Leaderboard (paginated top 50 + caller's rank/percentile) |
| `GET /api/quests/:slug/debrief` & `POST /api/quests/:slug/debrief` | Spoiler-Gated (requires attempt on `:slug`; POST requires auth) | Lists / creates debrief comments tagged with the author's locked action & outcome badge |
| `GET /api/quests/me/calibration` | Authenticated Member | Returns member's rolling 30-quest Calibration Curve (bins: 50–60%, 65–75%, 80–95% predicted vs realized), Brier trend, Quest Streak, Streak Freezes, and per-regime R breakdown |
| `POST /api/quests/attempts/:attemptId/save-playbook` | Authenticated Member | Appends unmasked study case + lesson note to chosen `trading_playbooks` entry (never touches `trade_journals`) |
| `POST /api/internal/quests/drafts` & `GET /api/internal/quests/build-requests` | Internal (`ARK_INGEST_SECRET`) | Receives pre-baked draft bundles from `ark-watch` generator and lets `ark-watch` poll pending on-demand custom campaign build requests |
| `GET/POST/PATCH/DELETE /api/admin/quests/*` | Admin & Mentor (`requireMentor`) | Full centralized CRUD: inspect drafts (logging `chart_quest_curator_views`), preview unmasked chart, queue on-demand custom campaign build requests (`chart_quest_build_requests`) or promote existing drafts, schedule daily queue, toggle `visibility` / `embedEnabled` / `embedAllowedOrigins`, view marketing conversion funnel per quest & per `embedHost` |
| `GET /api/og/page/q/:slug` & `GET /api/og/quest/:slug.png` & `GET /api/og/quest-result/:attemptId.png` | Public (Crawler / Share) | Dynamic HTML meta tags + `sharp` SVG→PNG branded dark/gold teaser cards & spoiler-free personal result cards (`1200×630`) |

---

## 8. Quest Supply Pipeline (Hybrid Auto-Draft + Manual Campaign)

1. **Automated Candidate Miner (`ark-watch` Python module `arkwatch/quests/pack_builder.py`):**
   - Runs as a scheduled job (e.g., weekly batch generating 10–14 draft scenarios ahead of time) or on-demand CLI.
   - Sources intraday candles (`1m`, `5m`, `15m`, `1h`, `4h`) from `fmp_prices.py` (`fetch_fmp_intraday_extended`) + `1D` from `instrument_prices` SQLite + accumulated `watch_intraday_bars_1m` in Postgres, enriched with `events` (CPI/NFP/FOMC releases).
   - Selects diverse assets across FX (`EURUSD`, `GBPUSD`, `USDJPY`), Metals (`XAUUSD`), Indices (`NQ1`, `ES1`), and Crypto (`BTCUSD`, `ETHUSD`) and balances regime mix: **~75% directional structure setups** + **~25% chop/whipsaw/pre-news trap scenarios** (`optimalRegime = "no_trade_trap"`).
   - Performs all 4 blinding transforms (rebased scale, shifted calendar preserving weekday/UTC hour, strict LTF-synthesized right-edge HTF/MTF bars, 1m future sub-bars) and pushes immutable drafts to `POST /api/internal/quests/drafts`.
2. **On-Demand Custom Campaign Queue (Single Source of Truth in `ark-watch`):**
   - Because `ark-watch` already owns `FMP_API_KEY`, `fmp_prices.py`, `instrument_prices`, and `events` (and `apps/api` intentionally stays credential-free from market-data vendors), creating a Custom Campaign Quest from `/admin/quests` inserts a `pending` row into `chart_quest_build_requests` (or instantly customizes an existing pre-mined draft).
   - A lightweight poller inside `ark-watch` checks `GET /api/internal/quests/build-requests` every 30s (authenticated via `ARK_INGEST_SECRET`), fetches/slices/blinds the requested `{symbol, cutoffUtc, horizonMinutes}`, pushes the sealed bundle to `POST /api/internal/quests/drafts`, and marks the build request `completed` (typically < 15s end-to-end).
3. **Auto-Publish Fallback + Admin/Mentor Override (`/admin/quests`):**
   - A daily cron job in `apps/api` (advisory-locked like `COUNTDOWN_ADVISORY_LOCK_ID`) checks at `00:00 UTC` (07:00 WIB) using strict priority order: (1) a `scheduled` Daily Quest for today's `activeDateKey`, else (2) the oldest `approved` draft, else (3) the oldest unreviewed `ark-watch` `"draft"` in queue—so Daily Quests **never miss a day** even if no curator reviewed the queue.
   - From `/admin/quests`, Admins/Mentors can:
     - Review & approve/edit drafts (add Mentor Debrief Note, adjust regime label, override difficulty).
     - Create **Custom Public Campaign Quests** on demand (custom slug like `/q/nfp-gold-trap`, custom title, open/close window, public/member-only toggle, embed allowlist, copy `<iframe ...>` snippet).
     - View **Centralized Funnel Dashboard**: total views, embed hosts driving traffic, play completion rate, guest→member claim rate, and new registrations attributed to each quest.

---

## 9. UI/UX & Bot Distribution Standards

### 9.1 Visual & Interactive Craft (`apps/web`)
- **Charting Engine:** `lightweight-charts` v5 styled with ΦARK's exact dark/light monochrome + gold (`#C8A24A`) design tokens, responsive ResizeObserver, crisp crosshair, and touch-friendly drag handles for Entry / SL / TP lines + translucent emerald/rose R-Box zones.
- **Mobile & Embed Ergonomics:** Below `768px` (and inside `/embed/q/*` or `/tma/quest`), chart occupies ~55% viewport height with compact TF pill switcher (`HTF | MTF | LTF`) at top and a clean bottom Sniper Ticket drawer so the entire flow finishes comfortably one-handed.
- **Bilingual (`ID` / `EN`):** Full dictionary entries in `packages/shared` i18n dictionaries, inheriting user preference or `?lang=en|id` query parameter for embeds.
- **Calm, Institutional Aesthetics:** Zero slot-machine flashes, zero countdown timers, process-first scorecard hierarchy, explicit MAE drawdown callout during replay, and `prefers-reduced-motion` instant-reveal fallback.

### 9.2 Discord & Telegram Bot Integration (`apps/bot`)
- **Single Calm Daily Digest:** Reuses `telegram_scheduler_settings` / `telegram_scheduler_runs` (`apps/bot/src/telegram/scheduler.ts`) and a new `bot_jobs` type `broadcast_daily_quest` to send **one** scheduled daily message at the community's configured WIB hour (*"ΦARK Daily Quest #042 is Live — Blind MTF Drill · 3 mins"*).
  - **Telegram:** Because Telegram Bot API forbids `web_app` buttons inside group/supergroup chats, group daily digests use a standard `url` **Mini App Direct Link** (`https://t.me/<bot>/<TELEGRAM_TMA_SHORT_NAME>?startapp=<slug>`, parsed via `tgWebAppStartParam` in `/tma/quest`) when `TELEGRAM_TMA_SHORT_NAME` is configured, gracefully falling back to the public web URL (`/q/:slug`) if unset. Private-chat `/quest` commands always return a native `web_app` inline button opening `/tma/quest`.
  - **Discord:** Rich embed with spoiler-free teaser image (`/api/og/quest/:slug.png`), `ButtonStyle.Link` to `/q/:slug`, and `/quest` slash command returning today's active quest.
- **No Anxiety Pings:** Never send intraday volatility alerts or aggressive FOMO streak-loss spam.

---

## 10. Decisions, Engineering Calls, & Items Left to the Builder

### Product Decisions Confirmed by Owner
- **Architecture:** Unified Mini-App inside `apps/web` (`/q/:slug`, `/app/quest`, `/admin/quests`, `/tma/quest`) + secure stateless Embedded Widget (`/embed/q/:slug`).
- **Gameplay Model:** Pre-Committed Sniper Ticket at Cutoff (`LONG` / `SHORT` / `WAIT-NO-TRADE`, Entry Market/Limit, visual SL/TP R-Box, Invalidation/Playbook Tag, Numeric Confidence 50–95%) → Bar-by-Bar Replay Reveal.
- **Public & Growth Loop:** Standalone per-quest public URL, cohort stats, per-quest official leaderboard, spoiler-free OG share card, and centralized management/funnel tracking in `/admin/quests`.
- **Streak Separation:** Quest Streak (with earned freezes) is strictly separate from ΦARK Hub's main live-trading `dailyStreak`.
- **Curator Access & Daily Fallback:** `/admin/quests` accessible to Admin & Mentor (`requireMentor`) with automatic preview anti-cheat exclusion; `00:00 UTC` cron auto-publishes in priority order `scheduled → approved → ark-watch draft` so daily cadence never breaks.

### Engineering & Security Calls Settled by Designer (Reviewable)
- **Dynamic HTTP CSP for Embeds:** `/embed/q/*` HTML shell routed via `apps/api` (`GET /api/embed/shell/q/:slug`) so per-quest `embedEnabled` and `embedAllowedOrigins` are enforced via real HTTP `CSP: frame-ancestors` headers rather than spoofable client JS checks, while running strictly stateless (`credentials: "omit"`) with top-level tab claim.
- **On-Demand Campaign Build Queue:** `chart_quest_build_requests` polled by `ark-watch` every 30s keeps all vendor market-data fetching (`FMP_API_KEY`) and 4-layer blinding logic single-sourced in Python without duplicating pipelines or vendor credentials in `apps/api`.
- **Pure-Computed Gamification & ΦP Math:** All ΦP caps (max 2 quests/UTC day, max 60 ΦP/quest: `round((process + calibration) * 0.6)` + bounded execution bonus only on positive R or `no_trade_good`), Quest Streak freezes (chronological auto-consumption), and `Calibrated Mind` badge (monotonic count of chronological checkpoints with rolling-20 Brier `<= 0.20`) live purely in `packages/shared/src/gamification.ts`.
- **Unfilled Limit Order Fairness & Anti-Farming:** Limit orders require `entryDistance <= 2.0 × ATR(14)`; legitimate unfilled limits receive `brierScore = null`, neutral `calibrationScore = 10`, `outcomeScore = 0`, and still preserve Daily Quest Streak without distorting Brier calibration.
- **Late Daily Quest Viral Links:** Past Daily Quests remain playable via shared links and eligible for ΦP (within the 2/day cap) + Official Per-Quest Leaderboard (with an "Archive Entry" tag), while Quest Streak requires same-day completion.
- **Playbook Study Cases:** Stored in a dedicated `playbook_quest_study_cases` join table rendered in `PlaybooksPage.tsx` (zero mutation to `trade_journals` or `exampleCharts` image uploads).
- **Telegram Group Direct Link Compatibility:** Group daily digests use a BotFather Direct Link (`https://t.me/<bot>/<TELEGRAM_TMA_SHORT_NAME>?startapp=<slug>`, falling back to `/q/:slug` if unset) to comply with Telegram's ban on `web_app` buttons in group chats; private `/quest` uses native `web_app`.
- **Default Replay & Claim Windows:** 4-hour intraday replay horizon (`240` 1m bars, configurable per scenario), 30-minute HMAC-signed `guestClaimToken` window, and `embedEnabled = true` (`https:`) default for public quests.

### Left to the Builder
- Exact Drizzle migration filenames and Zod/Effect Schema runtime validators matching existing `packages/shared/src/schemas.ts` conventions.
- Internal helper decomposition for `lightweight-charts` primitive plugins (draggable price lines & R-Box shaded canvas overlay).
- Exact Tailwind v4 component markup and Vitest/Bun test fixtures for the 1m execution engine, Brier scoring, HMAC claim token, and Caddy framing headers.
