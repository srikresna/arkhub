# ΦARK: Trading Community CRM, Multi-Asset Journal & Bot Ecosystem

Monorepo platform untuk komunitas trading **ΦARK** yang menggabungkan Member Hub, Admin & Mentor CRM, Multi-Asset & Multi-Timeframe Trading Journal, Resource Library, Live Schedule, dan worker bot dua arah Discord serta Telegram.

## Arsitektur Monorepo

- `packages/shared`: Effect Schema, tagged domain errors, kalkulator analitik trading (R-Multiple, Winrate, Profit Factor, Equity Curve, P&L Calendar), dan kamus bilingual (`id` / `en`).
- `packages/db`: Skema PostgreSQL Drizzle ORM, Effect `DbService` Layer, dan seed role dasar (`Admin`, `Mentor`, `Free`).
- `apps/api`: ElysiaJS (Bun), Effect `ManagedRuntime`, Better Auth (Email & Discord OAuth), pipeline optimasi chart WebP menggunakan `sharp` (maks `2560px` + thumbnail `640px`), dan streaming PDF terproteksi role.
- `apps/web`: React 19, Vite, Tailwind CSS v4, Phosphor Icons, komponen Magic UI monokrom Swiss, Recharts, Light/Dark theme toggle, dan Bilingual ID/EN toggle.
- `apps/bot`: Worker bot 24/7 berbasis Effect (`discord.js` + `grammY`) untuk sinkronisasi role Discord, single-use invite & kick grup Telegram, pengingat jadwal live otomatis, pengumuman materi baru, dan slash commands (`/verify`, `/status`, `/schedule`, `/log`).

## Menjalankan Lokal (Development)

1. Salin file konfigurasi lingkungan:
   ```bash
   cp .env.example .env
   ```
2. Jalankan PostgreSQL lokal:
   ```bash
   docker compose up -d
   ```
3. Pasang dependensi, push skema database, dan jalankan seed role awal:
   ```bash
   bun install
   bun run db:push
   bun run db:seed
   ```
4. Jalankan seluruh layanan (API `:3001`, Web `:5173`, Bot Worker):
   ```bash
   bun run dev
   ```
5. Daftar akun pertama melalui `/auth/register` (akun pertama atau email yang cocok dengan `ADMIN_SEED_EMAIL` otomatis mendapatkan role `Admin`).

## Deployment ke Home Server + Cloudflare Tunnel

1. Di Cloudflare Zero Trust Dashboard, buat tunnel baru lalu salin `CLOUDFLARE_TUNNEL_TOKEN` dan arahkan Public Hostname (misal `app.domainkamu.com`) ke layanan `http://caddy:80`.
2. Kirim repository ke home server (`ssh kresna@100.99.63.110`), isi `.env` produksi termasuk `CLOUDFLARE_TUNNEL_TOKEN`, `BETTER_AUTH_SECRET`, `WEB_URL`, `BETTER_AUTH_URL`, token Bot Discord, dan token Bot Telegram.
3. Jalankan seluruh stack produksi:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   docker compose -f docker-compose.prod.yml exec api bun run db:push
   docker compose -f docker-compose.prod.yml exec api bun run db:seed
   ```
4. Seluruh screenshot chart WebP dan dokumen PDF disimpan di Docker persistent volume `phark_media` (`/data/uploads`).
