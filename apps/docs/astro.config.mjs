import { defineConfig } from "astro/config"
import starlight from "@astrojs/starlight"
import react from "@astrojs/react"
import { unified } from "@astrojs/markdown-remark"
import tailwindcss from "@tailwindcss/vite"
import remarkMath from "remark-math"
import rehypeKatex from "rehype-katex"
import { remarkMermaid } from "./src/lib/remark-mermaid.mjs"

export default defineConfig({
  site: "https://research.srikresna.tech",
  integrations: [
    starlight({
      title: "ΦARK RESEARCH",
      favicon: "/brand/favicon.svg",
      defaultLocale: "root",
      locales: {
        root: {
          label: "English",
          lang: "en",
        },
        id: {
          label: "Bahasa Indonesia",
          lang: "id",
        },
      },
      head: [
        {
          tag: "link",
          attrs: {
            rel: "icon",
            type: "image/svg+xml",
            href: "/brand/favicon.svg?v=4",
          },
        },
        {
          tag: "link",
          attrs: {
            rel: "icon",
            type: "image/png",
            sizes: "32x32",
            href: "/brand/favicon-32.png?v=4",
          },
        },
        {
          tag: "link",
          attrs: {
            rel: "icon",
            type: "image/png",
            sizes: "192x192",
            href: "/brand/favicon-192.png?v=4",
          },
        },
        {
          tag: "link",
          attrs: {
            rel: "apple-touch-icon",
            sizes: "180x180",
            href: "/brand/apple-touch-icon.png?v=4",
          },
        },
        {
          tag: "link",
          attrs: {
            rel: "preconnect",
            href: "https://fonts.googleapis.com",
          },
        },
        {
          tag: "link",
          attrs: {
            rel: "preconnect",
            href: "https://fonts.gstatic.com",
            crossorigin: true,
          },
        },
        {
          tag: "link",
          attrs: {
            rel: "stylesheet",
            href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=IBM+Plex+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
          },
        },
      ],
      customCss: ["./src/styles/custom.css"],
      components: {
        SiteTitle: "./src/components/SiteTitle.astro",
        Footer: "./src/components/Footer.astro",
      },
      pagefind: true,
      sidebar: [
        {
          label: "1. Start Here (Beginner)",
          translations: { id: "1. Mulai Dari Sini (Pemula)" },
          items: [
            {
              slug: "start-here/glass-box",
              label: "Glass-Box Philosophy & Architecture",
              translations: { id: "Filosofi Glass-Box & Arsitektur" },
            },
            {
              label: "Foundations Curriculum",
              translations: { id: "Panduan Belajar (Dari Nol)" },
              collapsed: false,
              items: [{ autogenerate: { directory: "start-here/explained" } }],
            },
          ],
        },
        {
          label: "2. Swing Models & Active Formulas",
          translations: { id: "2. Model Swing & Formula Aktif" },
          items: [
            {
              slug: "models/master-compass",
              label: "Master Compass v2 & Dalio Quadrant",
              translations: { id: "Kompas Utama v2 & Kuadran Dalio" },
            },
            {
              slug: "models/impact-matrix",
              label: "39-Asset IMPACT Matrix & I-075",
              translations: { id: "Matriks 39 Aset IMPACT & I-075" },
            },
            {
              slug: "models/daily-pulse-shapley",
              label: "Layers 1B & 2B: Daily Pulse & Shapley R²",
              translations: { id: "Lapis 1B & 2B: Daily Pulse & Shapley R²" },
            },
            {
              slug: "models/macro-frameworks-i106",
              label: "Macro Frameworks (I-106): Clock, Fiscal & Smile",
              translations: { id: "Kerangka Makro (I-106): Sektor, Fiskal & Smile" },
            },
            {
              slug: "models/methodologies",
              label: "Core Quantitative Methodologies",
              translations: { id: "Metodologi Kuantitatif Inti" },
            },
            {
              slug: "models/parameters",
              label: "Model Parameters & Provenance",
              translations: { id: "Parameter Model & Provenance" },
            },
          ],
        },
        {
          label: "3. Empirical Evidence & PIT Backtests",
          translations: { id: "3. Bukti Empiris & Backtest PIT" },
          items: [
            {
              slug: "backtest/protocol",
              label: "Anti Look-Ahead Protocol (PIT)",
              translations: { id: "Protokol Anti Look-Ahead (PIT)" },
            },
            {
              slug: "backtest/results",
              label: "1973–2026 & 1–5D PIT Results",
              translations: { id: "Hasil 1973–2026 & Fast Bias 1–5D" },
            },
            {
              label: "PIT Studies (RQ-01a – RQ-05)",
              translations: { id: "Studi PIT (RQ-01a – RQ-05)" },
              collapsed: false,
              items: [{ autogenerate: { directory: "backtest/studies" } }],
            },
          ],
        },
        {
          label: "4. Institutional Quant Workbench",
          translations: { id: "4. Workbench Kuantitatif Institusional" },
          items: [
            {
              slug: "quant/analogues-pit",
              label: "Historical Regime Archive & Analogues",
              translations: { id: "Arsip Rezim Historis & Analog" },
            },
            {
              slug: "quant/cross-asset-systemic",
              label: "Cross-Asset Correlation & Systemic Risk",
              translations: { id: "Korelasi Lintas Aset & Risiko Sistemik" },
            },
            {
              slug: "quant/diagnostics-2025",
              label: "Structural Diagnostics (BSADF & BIS-105)",
              translations: { id: "Diagnostik Struktural (BSADF & BIS-105)" },
            },
            {
              slug: "quant/seasonality-gli-divergence",
              label: "Seasonality, GLI Cycle & Divergence",
              translations: { id: "Musiman, Siklus GLI & Divergensi" },
            },
            {
              slug: "quant/events-audit-stress",
              label: "Event-Study CAR, Walk-Forward & Stress Lab",
              translations: { id: "Studi Peristiwa, Audit & Stress Lab" },
            },
            {
              slug: "quant/event-intelligence",
              label: "Macro Event Intelligence & DJKS Jump",
              translations: { id: "Intelijen Event Makro & Lompatan DJKS" },
            },
            {
              slug: "quant/event-scenarios-nowcast",
              label: "Pre-Event Scenarios, PIT Nowcasts & Catalysts",
              translations: { id: "Skenario Pra-Event, Nowcast PIT & Katalis" },
            },
            {
              slug: "quant/decision-derivatives-cro",
              label: "Decision Architecture, GEX/CTA, Fair-Value & CRO Risk",
              translations: { id: "Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO" },
            },
            {
              slug: "quant/formula-api-alerts",
              label: "Formula Lab, Revisions, Export & Alerts",
              translations: { id: "Lab Formula, Revisi, Ekspor & Notifikasi" },
            },
          ],
        },
        {
          label: "5. Institutional Desks",
          translations: { id: "5. Meja Institusi" },
          items: [
            {
              slug: "desks/treasury-plumbing",
              label: "Treasury Plumbing & Vol Surface",
              translations: { id: "Plumbing Treasury & Permukaan Volatilitas" },
            },
            {
              slug: "desks/global-dollar-sovereign",
              label: "Global Dollar & Sovereign Flows",
              translations: { id: "Dolar Global & Arus Kedaulatan" },
            },
            {
              slug: "desks/g8-fx-central-banks",
              label: "G8 FX & Central Banks Desk (I-102)",
              translations: { id: "Meja FX G8 & Bank Sentral (I-102)" },
            },
            {
              slug: "desks/crypto-institutional",
              label: "Crypto Institutional (Deribit & On-Chain)",
              translations: { id: "Kripto Institusional (Deribit & On-Chain)" },
            },
            {
              slug: "desks/physical-commodities",
              label: "Physical Commodities & Energy",
              translations: { id: "Komoditas Fisik & Energi" },
            },
          ],
        },
        {
          label: "6. Complete Glossary",
          translations: { id: "6. Glosarium Lengkap" },
          collapsed: true,
          items: [{ autogenerate: { directory: "glossary" } }],
        },
        {
          label: "7. Governance & Data Catalog",
          translations: { id: "7. Tata Kelola & Katalog Data" },
          items: [
            {
              slug: "governance/decisions",
              label: "Active Decisions & Superseded Archive",
              translations: { id: "Keputusan Aktif & Arsip Superseded" },
            },
            {
              slug: "governance/data-catalog",
              label: "Tier 0–2 Source Hierarchy & Release Lags",
              translations: { id: "Hierarki Sumber Tier 0–2 & Jeda Rilis" },
            },
            {
              slug: "governance/data-traps",
              label: "Known Data Traps & Boundaries",
              translations: { id: "Jebakan Data & Batasan Sistem" },
            },
            {
              slug: "governance/research-queue",
              label: "Open Research Queue (RQ-01–RQ-09)",
              translations: { id: "Antrean Riset Terbuka (RQ-01–RQ-09)" },
            },
            {
              label: "ΦARK WATCH Terminal ↗",
              translations: { id: "Terminal ΦARK WATCH ↗" },
              link: "https://watch.srikresna.tech/?page=overview",
              attrs: { target: "_blank", rel: "noopener noreferrer" },
            },
          ],
        },
      ],
    }),
    react(),
  ],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMermaid, [remarkMath, { singleDollarTextMath: false }]],
      rehypePlugins: [rehypeKatex],
    }),
  },
  vite: {
    plugins: [tailwindcss()],
  },
})
