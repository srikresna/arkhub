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
      defaultLocale: "root",
      locales: {
        root: {
          label: "Bahasa Indonesia",
          lang: "id",
        },
        en: {
          label: "English",
          lang: "en",
        },
      },
      head: [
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
        Footer: "./src/components/Footer.astro",
      },
      pagefind: true,
      sidebar: [
        {
          label: "1. Mulai Dari Sini",
          translations: { en: "1. Start Here" },
          items: [
            {
              slug: "start-here/glass-box",
              label: "Filosofi Glass-Box & Arsitektur",
              translations: { en: "Glass-Box Philosophy & Architecture" },
            },
            {
              label: "Panduan Belajar (Dari Nol)",
              translations: { en: "Foundations Curriculum (ID)" },
              collapsed: true,
              items: [{ autogenerate: { directory: "start-here/explained" } }],
            },
          ],
        },
        {
          label: "2. Model & Formula Aktif",
          translations: { en: "2. Active Models & Formulas" },
          items: [
            {
              slug: "models/master-compass",
              label: "Kompas Utama v2 & Kuadran Dalio",
              translations: { en: "Master Compass v2 & Dalio Quadrant" },
            },
            {
              slug: "models/impact-matrix",
              label: "Matriks 14 Aset IMPACT & I-075",
              translations: { en: "14-Asset IMPACT Matrix & I-075" },
            },
            {
              slug: "models/daily-pulse-shapley",
              label: "Lapis 1B & 2B: Daily Pulse & Shapley R²",
              translations: { en: "Layers 1B & 2B: Daily Pulse & Shapley R²" },
            },
            {
              slug: "models/methodologies",
              label: "Metodologi Kuantitatif Inti",
              translations: { en: "Core Quantitative Methodologies" },
            },
            {
              slug: "models/parameters",
              label: "Parameter YAML & Provenance",
              translations: { en: "YAML Parameters & Provenance" },
            },
          ],
        },
        {
          label: "3. Bukti Empiris & Backtest PIT",
          translations: { en: "3. Empirical Evidence & PIT Backtests" },
          items: [
            {
              slug: "backtest/protocol",
              label: "Protokol Anti Look-Ahead (PIT)",
              translations: { en: "Anti Look-Ahead Protocol (PIT)" },
            },
            {
              slug: "backtest/results",
              label: "Hasil 1973–2026 & Fast Bias 1–5D",
              translations: { en: "1973–2026 & 1–5D PIT Results" },
            },
            {
              label: "Studi PIT (RQ-01a – RQ-05)",
              translations: { en: "PIT Studies (RQ-01a – RQ-05)" },
              collapsed: false,
              items: [{ autogenerate: { directory: "backtest/studies" } }],
            },
          ],
        },
        {
          label: "4. Glosarium Lengkap",
          translations: { en: "4. Complete Glossary" },
          collapsed: true,
          items: [{ autogenerate: { directory: "glossary" } }],
        },
        {
          label: "5. Tata Kelola & Katalog Data",
          translations: { en: "5. Governance & Data Catalog" },
          items: [
            {
              slug: "governance/decisions",
              label: "Keputusan Aktif & Arsip Superseded",
              translations: { en: "Active Decisions & Superseded Archive" },
            },
            {
              slug: "governance/data-catalog",
              label: "Hierarki Sumber Tier 0–2 & Jeda Rilis",
              translations: { en: "Tier 0–2 Source Hierarchy & Release Lags" },
            },
            {
              slug: "governance/data-traps",
              label: "Jebakan Data & Batasan Sistem",
              translations: { en: "Known Data Traps & Boundaries" },
            },
            {
              slug: "governance/research-queue",
              label: "Antrean Riset Terbuka (RQ-01–RQ-05)",
              translations: { en: "Open Research Queue (RQ-01–RQ-05)" },
            },
            {
              label: "Terminal ΦARK WATCH ↗",
              translations: { en: "ΦARK WATCH Terminal ↗" },
              link: "https://watch.srikresna.tech",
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
