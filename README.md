<div align="center">

# ΦARK Hub

**Open-source full-stack trading ecosystem — Community CRM, Multi-Asset Trading Journal, Real-Time Macro & Quant Intelligence Terminal, Bilingual Research Wiki, and 24/7 Discord & Telegram Automation.**

[![CI](https://github.com/srikresna/arkhub/actions/workflows/ci.yml/badge.svg)](https://github.com/srikresna/arkhub/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Bun](https://img.shields.io/badge/Runtime-Bun-000000?logo=bun&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![ElysiaJS](https://img.shields.io/badge/API-ElysiaJS-18181B)
![Effect](https://img.shields.io/badge/Effect-TS-111111)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)

</div>

---

## Overview

**ΦARK Hub** is a modular TypeScript monorepo built for institutional-grade trading communities, prop desks, and disciplined independent traders. It brings trade journaling, mentor review workflows, real-time macro/quantitative intelligence, methodology documentation, and community access control into a single cohesive platform.

### Key Modules

| App / Package | Name | Stack | Purpose |
| --- | --- | --- | --- |
| `apps/web` | **ΦARK Hub** | React 19, Vite, Tailwind v4, TanStack Query | Community CRM, Multi-Asset Trading Journal, Plans, Playbooks, Gamification, Mentor & Admin Desk |
| `apps/terminal` | **ΦARK Watch** | React 19, Vite, Tailwind v4, Recharts | Real-time Macro & Quant Terminal (SSE live tape, cross-asset regimes, Shapley drivers, options/flow, shock lab, CRO risk) |
| `apps/docs` | **ΦARK Research** | Astro, Starlight, KaTeX, Mermaid | Bilingual (`EN` / `ID`) quantitative methodology documentation and interactive glossary |
| `apps/api` | **Core API** | Bun, ElysiaJS, Effect, Better Auth, `sharp` | REST API, SSE Live Tape hub, role-based auth (Email, Discord OAuth, WebAuthn Passkeys), WebP media pipeline, dynamic OG renderer |
| `apps/bot` | **Automation Worker** | Bun, Effect, `discord.js`, `grammY` | 24/7 Discord role sync, single-use Telegram group invites & revocation, scheduled reminders, slash commands |
| `packages/db` | **Database Layer** | Drizzle ORM, PostgreSQL 17, Effect | Relational schema, versioned migrations, `DbService` layer, and initial role seeding |
| `packages/shared` | **Shared Domain** | Effect Schema, TypeScript | Trading & quant math engines, killzone schedules, domain errors, and bilingual i18n dictionaries |

---

## Feature Highlights

### ΦARK Hub (`apps/web`)
- **Multi-Asset & Multi-Timeframe Journal**: Structured trade logging with automatic R-Multiple, Winrate, Profit Factor, Equity Curve, Drawdown, and P&L Calendar analytics.
- **Trading Plans & Visual Markup**: Daily, Weekly, and Monthly plans with interactive Before/After chart comparison sliders and an in-app canvas chart annotator.
- **Playbooks & Edge Discovery**: Codify setup checklists, score execution adherence, and track performance attribution per playbook.
- **Killzone & Macro Calendar**: Live session chronometer (`Asian`, `London`, `NY AM`, `NY PM`), Silver Bullet & Macro windows, and high-impact economic news awareness.
- **Gamification & Public Identity**: Φ Rank progression, unlockable badges with celebratory notifications, Weekly Challenges, Leaderboards, Public Trader Profiles (`/p/@handle`), and shareable Trade Dossiers (`/j/:slug`).
- **Security & UX**: WebAuthn Passkeys (FaceID / TouchID / Windows Hello / YubiKey), Discord OAuth, Mentor & Admin operations panel, Light/Dark themes, and English/Indonesian localization.

### ΦARK Watch (`apps/terminal`)
- **Live Market Intelligence**: Server-Sent Events (`/api/watch/stream`) streaming tape with resilient reconnect & alert polling backoff.
- **Cross-Asset Macro & Flow**: Regime timelines, Shapley driver attribution, G8 FX & central bank matrices, options GEX/CTA positioning, and ETF/futures flows.
- **Quant Workbench & Risk**: Point-in-time analogues, correlation & lead-lag analysis, custom formula lab, shock scenarios, and CRO portfolio risk simulation.

### ΦARK Research (`apps/docs`)
- **Glass-Box Documentation**: Full mathematical transparency rendered with KaTeX formulas, Mermaid architecture diagrams, and synchronized glossary references in English and Indonesian.

### Discord & Telegram Bot (`apps/bot`)
- **Automated Access Control**: Two-way role sync with Discord guilds and single-use invite / automatic revocation for private Telegram groups.
- **Interactive Workflows**: Scheduled live session alerts, content announcements, milestone DMs, and bot commands (`/verify`, `/status`, `/schedule`, `/log`).

---

## System Architecture

```mermaid
flowchart LR
  Browser[Browser Clients] --> Proxy[Caddy Reverse Proxy]
  Proxy -->|"/"| Web["apps/web (ΦARK Hub)"]
  Proxy -->|"watch subdomain"| Terminal["apps/terminal (ΦARK Watch)"]
  Proxy -->|"research subdomain"| Docs["apps/docs (ΦARK Research)"]
  Proxy -->|"/api/* & /media/*"| API["apps/api (ElysiaJS + Effect)"]
  Proxy -->|"/j/* & /p/* crawlers"| API
  API --> PG[(PostgreSQL 17)]
  API --> Media[(Media Volume)]
  Bot["apps/bot (Discord & Telegram)"] --> PG
  Bot --> Discord[Discord API]
  Bot --> Telegram[Telegram API]
```

### Frontend-to-Backend Integration

Both web applications communicate with `apps/api` via same-origin `/api/*` requests using HTTP-only cookie sessions (`credentials: "include"`) and SSE streams:

- **ΦARK Hub Client**: `apps/web/src/lib/api/http.ts` and domain modules under `apps/web/src/lib/api/` (`auth`, `journal`, `plans`, `market`, `admin`).
- **ΦARK Watch Client**: `apps/terminal/src/lib/apiClient.ts`, `apps/terminal/src/lib/api.ts`, and `apps/terminal/src/lib/liveTapeStore.ts` (SSE).
- **Development Proxies**: `apps/web/vite.config.ts` (`:5173`) and `apps/terminal/vite.config.ts` (`:5174`) proxy `/api` and `/media` to `http://localhost:3001`.
- **Production Routing**: `Caddyfile` routes API, SSE (`/api/watch/stream`), media, and social crawler OpenGraph rewrites (`/j/*`, `/p/*`) to `api:3001`.
- **Backend Entrypoint**: `apps/api/src/index.ts` configures CORS allowlists, CSRF origin validation, sliding-window rate limiters, Better Auth, and all route modules under `apps/api/src/routes/`.

---

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) `>= 1.2`
- [Docker](https://www.docker.com/) & Docker Compose (for PostgreSQL)

### Local Development

1. **Clone the repository**
   ```bash
   git clone https://github.com/srikresna/arkhub.git
   cd arkhub
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```

3. **Start PostgreSQL**
   ```bash
   docker compose up -d
   ```

4. **Install dependencies, push schema, and seed base roles**
   ```bash
   bun install
   bun run db:push
   bun run db:seed
   ```

5. **Launch the development stack**
   ```bash
   bun run dev
   ```
   Or start individual services:
   ```bash
   bun run dev:api       # Backend API       → http://localhost:3001
   bun run dev:web       # ΦARK Hub (Web)    → http://localhost:5173
   bun run dev:terminal  # ΦARK Watch        → http://localhost:5174
   bun run dev:docs      # ΦARK Research     → http://localhost:4321
   bun run dev:bot       # Discord & Telegram worker
   ```

6. **Create the initial administrator account**  
   Register at `http://localhost:5173/auth/register`. The first registered user (or any account matching `ADMIN_SEED_EMAIL`) is automatically granted the `Admin` role.

---

## Workspace Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Run all workspace apps concurrently in watch mode |
| `bun run build` | Build all packages and frontend/backend workspaces |
| `bun run typecheck` | Run TypeScript & Astro type checks across all workspaces |
| `bun run test` | Run unit and integration test suites (`shared`, `api`, `docs`, `terminal`) |
| `bun run db:push` | Push Drizzle ORM schema directly to PostgreSQL |
| `bun run db:generate` | Generate Drizzle SQL migration files |
| `bun run db:migrate` | Apply versioned Drizzle migrations |
| `bun run db:seed` | Seed default roles (`Admin`, `Mentor`, `Free`) |
| `bun run docs:sync` | Synchronize generated research glossary and catalog pages |

---

## Environment Configuration

See [`.env.example`](.env.example) for local development and [`.env.prod.example`](.env.prod.example) for production. Key variables include:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | 32+ character cryptographic signing secret (enforced in production) |
| `BETTER_AUTH_URL` / `WEB_URL` / `TERMINAL_URL` | Public URLs for Hub and Watch apps |
| `COOKIE_DOMAIN` | Optional shared parent domain for cross-subdomain SSO cookies |
| `ARK_INGEST_SECRET` | Shared secret for internal quant data ingestion endpoints |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | Discord OAuth credentials |
| `DISCORD_BOT_TOKEN` / `DISCORD_GUILD_ID` | Discord automation bot configuration |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_BOT_USERNAME` | Telegram automation bot configuration |
| `RESEND_API_KEY` / `EMAIL_FROM` | Transactional email delivery via Resend |
| `CLOUDFLARE_TUNNEL_TOKEN` | Optional Cloudflare Tunnel token for zero-port ingress |

---

## Production Deployment

The repository includes a production-ready containerized stack (`docker-compose.prod.yml`) running PostgreSQL 17, the Bun API, Bot Worker, Nginx-backed Web/Terminal/Docs containers, and a Caddy reverse proxy (with optional `cloudflared` ingress).

1. **Prepare production environment**
   ```bash
   cp .env.prod.example .env
   ```
   Fill in strong secrets (`POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `ARK_INGEST_SECRET`), target domain URLs, and optional OAuth/bot tokens.

2. **Configure hostnames**  
   Update the host matchers in `Caddyfile` to match your domains and point your reverse proxy, load balancer, or Cloudflare Tunnel to `http://caddy:80`.

3. **Build, start, and initialize the database**
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   docker compose -f docker-compose.prod.yml exec api bun run db:push
   docker compose -f docker-compose.prod.yml exec api bun run db:seed
   ```

4. **Persistent storage & backups**  
   Database state is persisted in `phark_pg_data` and uploaded WebP charts/PDFs are stored in `phark_media` (`/data/uploads`). A PostgreSQL backup utility is provided in [`scripts/backup-postgres.sh`](scripts/backup-postgres.sh).

---

## Contributing

Contributions are welcome. Before opening a pull request, please make sure all checks pass:

```bash
bun run test
bun run typecheck
bun run build
```

---

## License

Copyright (C) 2026 srikresna.

This project is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see the [LICENSE](LICENSE) file for full details. Any modified version made available over a network must also be distributed under the terms of AGPL-3.0.
