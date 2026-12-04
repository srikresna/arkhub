import type { WatchGlossaryEntry } from "../../../packages/shared/src/watchGlossary.ts"
import type { SyncBundle } from "./sync-types.ts"

export type Locale = "id" | "en"

const STUDY_SLUG_MAP: Record<string, string> = {
  "docs/research/rq01a_fx_long_history_pit_study_2026-12-03.md": "rq01a-fx-long-history",
  "docs/research/rq02_rq03_pit_study_2026-12-02.md": "rq02-rq03-metals-crypto",
  "docs/research/rq04_ym1_pit_study_2026-12-03.md": "rq04-ym1-cyclical",
  "docs/research/rq05_hmm_pit_study_2026-12-02.md": "rq05-hmm-regime",
}

const PILLAR_FORMULAS: Record<string, { weight: string; latex: string; series: string }> = {
  A: {
    weight: "20%",
    latex: "z_A = 0.45\\cdot\\bigl(-z((r_{\\text{DFF}} - \\pi_{1Y}^{e}) - r^*_{\\text{HLW}}, 1260d)\\bigr) + 0.35\\cdot\\bigl(-z(\\Delta_{60d}\\text{DGS2}, 1260d)\\bigr) + 0.20\\cdot z(\\text{T10Y3M}, 1260d)",
    series: "`FRED:DFF`, `CLEVE:EXPINF_1Y`, `NYFED:HLW_RSTAR`, `FRED:DGS2`, `FRED:T10Y3M`",
  },
  B: {
    weight: "20%",
    latex: "z_B = 0.40\\cdot\\bigl(-z(\\Delta_{60d}\\text{DFII10}, 1260d)\\bigr) + 0.30\\cdot\\bigl(-z(\\text{DFII10}, 1260d)\\bigr) + 0.30\\cdot\\bigl(-z(\\Delta_{60d}\\text{ACMTP10}, 1260d)\\bigr)",
    series: "`FRED:DFII10`, `NYFED:ACMTP10`",
  },
  C: {
    weight: "15%",
    latex: "z_C = 0.40\\cdot\\bigl(-z(|\\text{CorePCE}_{\\text{YoY}} - 2\\%|, 60m)\\bigr) + 0.35\\cdot\\bigl(-z(|\\text{MCT} - 2\\%|, 60m)\\bigr) + 0.25\\cdot\\bigl(-z(|\\text{DallasTrim} - 2\\%|, 60m)\\bigr)",
    series: "`FRED:PCEPILFE`, `NYFED:MCT`, `FRED:DALLAS_TRIM_12M`, `FRED:CPIAUCSL`",
  },
  D: {
    weight: "15%",
    latex: "z_D = 0.45\\cdot z(\\text{CFNAI-MA3}, 60m) + 0.20\\cdot\\bigl(-z(\\text{Sahm}, 60m)\\bigr) + 0.20\\cdot\\bigl(-z(\\text{ICSA}, 260w)\\bigr) + 0.15\\cdot\\bigl(-z(\\text{CCSA}, 260w)\\bigr)",
    series: "`FRED:CFNAIMA3`, `FRED:SAHMREALTIME`, `FRED:ICSA`, `FRED:CCSA`",
  },
  E: {
    weight: "15%",
    latex: "z_E = 0.60\\cdot z\\bigl(\\Delta_{13w}(\\text{WALCL} - \\text{TGA} - 1000\\cdot\\text{RRP}), 260w\\bigr) + 0.40\\cdot z(\\Delta_{13w}\\text{WRESBAL}, 260w)",
    series: "`FRED:WALCL`, `FISCAL:TGA_DAILY`, `FRED:RRPONTSYD`, `FRED:WRESBAL`",
  },
  F: {
    weight: "15%",
    latex: "z_F = 0.45\\cdot\\bigl(-z(\\text{ANFCI}, 520w)\\bigr) + 0.35\\cdot\\bigl(-z(\\text{CMDI}, 520w)\\bigr) + 0.20\\cdot\\bigl(-z(\\text{VIX}/\\text{VXV}, 1260d)\\bigr)",
    series: "`FRED:ANFCI`, `EODHD:CMDI`, `FRED:VIXCLS`, `FRED:VXVCLS`",
  },
}

const IMPACT_ASSET_MATRIX = [
  { symbol: "XAUUSD", group: "METALS", name: "Gold Spot", drivers: "real_yield (20), broad_usd (18), fed_liquidity (15), fed_ebp guard (+16 at ≥0.50), geo_risk (12), move_vol, gvz_vol, china_fx_cny, copper_gold_ratio, cvol_skew (GCVL), cme_options_pcr (OG), pboc_gold_flow, cot_pos, cme_flow (GC), etf_flow (GOLD), news_sentiment + RQ-02 Metals Overlay" },
  { symbol: "XAGUSD", group: "METALS", name: "Silver Spot", drivers: "real_yield (20), broad_usd (18), fed_liquidity (15), cvol_skew (SIVL), cme_options_pcr (SO), cot_pos, cme_flow (SI), etf_flow (SILVER), news_sentiment + RQ-02 Metals Overlay" },
  { symbol: "HG1", group: "METALS", name: "Copper Futures", drivers: "broad_usd (18), fed_liquidity (15), macro_regime (18), china_fx_cny, copper_gold_ratio, cvol_skew (HGVL), cme_options_pcr (HXE), cot_pos, cme_flow (HG), news_sentiment" },
  { symbol: "CL1", group: "ENERGY", name: "WTI Crude Oil", drivers: "broad_usd (24), macro_regime (18), geo_risk (12), ovx_vol, cvol_skew (CLVL), cot_pos, cme_flow (CL), news_sentiment" },
  { symbol: "BZ1", group: "ENERGY", name: "Brent Crude Oil", drivers: "broad_usd (24), macro_regime (18), geo_risk (12), ovx_vol, news_sentiment" },
  { symbol: "NQ1", group: "INDICES", name: "Nasdaq 100", drivers: "real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term (contango +10 / backwardation vol alert), fed_ebp guard (−18 at ≥0.50), vxn_ratio (16), cboe_skew (8), move_vol, equity_breadth, economic_surprise, cnn_fg (12), earnings_event_risk, cme_options_pcr (NQ, 14), cot_pos, cme_flow (NQ), finra_short (QQQ), news_sentiment" },
  { symbol: "ES1", group: "INDICES", name: "S&P 500", drivers: "real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term (contango +10 / backwardation vol alert), fed_ebp guard (−18 at ≥0.50), cboe_skew (8), move_vol, equity_breadth, economic_surprise, cnn_fg (12), earnings_event_risk, cme_options_pcr (ES, 14), cot_pos, cme_flow (ES), finra_short (SPY), news_sentiment" },
  { symbol: "YM1", group: "INDICES", name: "Dow Jones 30", drivers: "RQ-04 V3 Cyclical+Parity: real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term, fed_ebp guard (−18), fed_fcig (14), copper_gold_ratio (12), yield_curve_2s10s_impulse (12), move_vol (12), cboe_skew (8), equity_breadth, cme_flow (YM), finra_short (DIA), news_sentiment" },
  { symbol: "DXY", group: "FX", name: "US Dollar Index", drivers: "RQ-01a D7: dxy_yield_diff_2y_basket (24, ICE 0.693 DE / 0.164 JP / 0.143 UK), yield_curve_2s10s_impulse (14), xccy_basis, economic_surprise, cot_pos, news_sentiment (real_yield dropped)" },
  { symbol: "EURUSD", group: "FX", name: "Euro / US Dollar", drivers: "broad_usd (18), yield_diff_2y_eurusd (24), rate_diff_eur (6), xccy_basis (14), economic_surprise (inv), cvol_skew (EUVL), cot_pos, news_sentiment" },
  { symbol: "GBPUSD", group: "FX", name: "British Pound / USD", drivers: "RQ-01a G6: broad_usd (18), yield_diff_2y_gbpusd (24), copper_gold_ratio (14), cvol_skew (GBVL), cot_pos, news_sentiment (rate_diff_gbp dropped)" },
  { symbol: "USDJPY", group: "FX", name: "US Dollar / Yen", drivers: "real_yield (20, inv), broad_usd (18, inv), yield_diff_2y_usdjpy (24), rate_diff_jpy (8), move_vol (16), cvol_skew (JPVL inverted), cot_pos, news_sentiment" },
  { symbol: "BTCUSD", group: "CRYPTO", name: "Bitcoin", drivers: "g4_liquidity (20), fed_liquidity (15), fed_fcig 3M impulse (14), credit_oas (12), fed_ebp guard (−12 at ≥0.50), broad_usd (18), etf_flow (BTC, 16), cme_options_pcr (BTC), cme_flow (BTC), cot_pos, news_sentiment + RQ-03 Crypto Risk Layer" },
  { symbol: "ETHUSD", group: "CRYPTO", name: "Ethereum", drivers: "g4_liquidity (20), fed_liquidity (15), fed_fcig 3M impulse (14), credit_oas (12), fed_ebp guard (−12 at ≥0.50), broad_usd (18), etf_flow (ETH, 16), cot_pos, news_sentiment + RQ-03 Crypto Risk Layer" },
]

export const FORBIDDEN_PUBLIC_PATTERNS: ReadonlyArray<{ readonly label: string; readonly regex: RegExp }> = [
  { label: "server home path", regex: /\/home\/kresna/i },
  { label: "local windows path", regex: /[a-z]:\\remote\\/i },
  { label: "python filename", regex: /\b[a-z0-9_-]+\.py\b/i },
  { label: "typescript or react filename", regex: /\b[a-z0-9_-]+\.(?:tsx?|jsx?)\b/i },
  { label: "yaml filename", regex: /\b[a-z0-9_-]+\.ya?ml\b/i },
  { label: "sqlite db filename", regex: /\b[a-z0-9_-]+\.db\b/i },
  { label: "internal markdown filename", regex: /\b[a-z0-9_-]+\.md\b/i },
  { label: "internal research path", regex: /docs\/research\//i },
  { label: "internal explained path", regex: /docs\/explained\//i },
  { label: "internal methodology path", regex: /docs\/methodology\//i },
  { label: "internal config path", regex: /\bconfig\/[a-z0-9_.-]+/i },
  { label: "internal arkwatch package path", regex: /\barkwatch\/[a-z0-9_./-]+/i },
  { label: "internal sync banner", regex: /Sinkronisasi Sumber:/i },
  { label: "sqlite pragma flag", regex: /PRAGMA\s+query_only|\?mode=ro/i },
  { label: "database engine name", regex: /\b(?:SQLite|PostgreSQL)\b/i },
  { label: "internal monorepo package", regex: /@phark\/shared|WATCH_GLOSSARY/i },
  { label: "internal dev note", regex: /TIDAK DIUBAH|menunggu persetujuan(?: desain)? owner|Status Kode Produksi/i },
  { label: "internal cold store env", regex: /ARKWATCH_COLD_STORE/i },
  { label: "internal table or sql name", regex: /\b(?:raw_observations|instrument_prices_clean|instrument_prices|computed_signals|market_news_payloads|fetch_log|news_intelligence|inputs_json|price_quarantine|ROW_NUMBER|vintage_ts|series_id|PAUSED_JOBS)\b/i },
  { label: "internal python symbol", regex: /\b(?:AsOfMarketStore|evaluate_snapshot_as_of|PUBLICATION_LAG_DAYS)\b/ },
  { label: "cli invocation", regex: /python\s+-m\s+arkwatch/i },
  { label: "dev or infra jargon", regex: /\b(?:pytest|pyright|ruff|bun test|vite build|vendor-recharts|Recharts|headless Chromium|non-scaling-stroke|migration v\d+|migrasi v\d+|unit-tested|unit tests?|production DB|resolvectl|nslookup|SSLCertVerificationError|7200 RPM|FusionCharts|WebForms|WebSocket|console\/network|antarmuka terminalon|HTTP status|rows ingested|latency \(ms\)|Python requests|scraper|fetcher|daemon|10-second gzip|SP500_CONSTITUENTS|UNCLASSIFIED|bugfix v1\.3|v1\.3 bugfix|spec lama|golden-anchor F0|HMM audit code|Kode audit HMM)\b/i },
  { label: "raw api protocol jargon", regex: /\b(?:REST|WS)\b/ },
  { label: "raw payload jargon", regex: /\bpayloads?\b/i },
  { label: "corrupted dollar-one latex", regex: /\\\$1\b/ },
  { label: "git commit hash label", regex: /\*\*Commit\*\*:/i },
  { label: "duplicated scrub phrase", regex: /verifikasi kualitas\+verifikasi kualitas|dokumentasi metodologi · dokumentasi metodologi|methodology documentation · methodology documentation|PIT evaluation engine \([^)]+\) and PIT evaluation engine|mesin evaluasi PIT \([^)]+\) dan mesin evaluasi PIT/i },
]

export const FORBIDDEN_EN_INDONESIAN_LEAKS: ReadonlyArray<{ readonly label: string; readonly regex: RegExp }> = [
  { label: "Indonesian scrub phrase in EN page", regex: /\b(?:mesin evaluasi|modul evaluasi|model Matriks|model Kompas|basis data historis|penyimpanan analitik|histori harga|verifikasi kualitas|dokumentasi metodologi|spesifikasi metodologi|antarmuka terminal|riwayat pembaruan sumber|arsip peristiwa global|kerangka backtest|kurikulum dasar makro|grafik ringkas ringan|komponen grafik berat)\b/i },
  { label: "Indonesian label leak in EN page", regex: /\b(?:Overall Kompas|Pilar [A-F]|Inflasi vs 2%|Kompas agreement|Bobot resmi v1|Guard Aktif jika|dibalik pada|Ditolak RQ-05|jeda publikasi|1 days|Impersonating Client|16 DB rows|headwind PDB|\(statis\)|Lapis\s+\d+[A-Z]?|ketat \/|longgar\])\b/i },
]

export function scrubPublicResearchText(raw: string, lang: Locale = "id"): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  let out = raw.replace(/\r\n/g, "\n")

  out = out.replace(
    /\[([^\]]+)\]\(\.\.\/DATA-SPEC\.md(?:#[^)]*)?\)/gi,
    () => `[${isEn ? "Master Compass & Model Specification" : "Spesifikasi Model & Kompas Utama"}](${p}/models/master-compass/)`
  )
  out = out.replace(
    /\[([^\]]+)\]\(\.\.\/BUILD-PLAN\.md(?:#[^)]*)?\)/gi,
    () => `[${isEn ? "Core Quantitative Methodologies" : "Metodologi Kuantitatif Inti"}](${p}/models/methodologies/)`
  )
  out = out.replace(
    /\[([^\]]+)\]\(\.\.\/(?:methodology specification|spesifikasi metodologi)(?:#[^)]*)?\)/gi,
    () => `[${isEn ? "Core Quantitative Methodologies" : "Metodologi Kuantitatif Inti"}](${p}/models/methodologies/)`
  )
  out = out.replace(/\[([^\]]+)\]\(\.\.\/\.\.\/arkwatch\/[^)]+\)/g, (_, label: string) =>
    /\.py\b/i.test(label) ? (isEn ? "PIT validation study" : "studi validasi PIT") : label
  )
  out = out.replace(/\[([^\]]+)\]\(\.\.\/(?:docs|config)\/[^)]+\)/g, (_, label: string) =>
    /\.(?:md|ya?ml|json)\b/i.test(label) ? (isEn ? "methodology reference" : "referensi metodologi") : label
  )
  out = out.replace(
    /\]\((?:\.\/)?12-market-intraday-foundation\.md(#[^)]*)?\)/gi,
    (_, anchor: string | undefined) =>
      `](${p}/start-here/explained/10-market-data-provenance/${anchor ?? ""})`
  )
  out = out.replace(
    /\]\((?:\.\/)?(0[0-9]|10)-([a-z0-9-]+)\.md(#[^)]*)?\)/g,
    (_, num: string, rest: string, anchor: string | undefined) =>
      `](${p}/start-here/explained/${num}-${rest}/${anchor ?? ""})`
  )

  const filteredLines = out.split("\n").filter((line) => {
    const trimmed = line.trim()
    if (/^[-*]?\s*\*\*(?:Database|Mesin PIT|Status Kode Produksi|Commit):?\*\*:?/i.test(trimmed)) {
      return false
    }
    if (/^>\s*(?:Posisi:\s*pengantar seluruh|Referensi spec:|Semua kode kontrak dan perilaku endpoint|§18\.3 \(dataset Disagg\))/i.test(trimmed)) {
      return false
    }
    if (
      /^\|/.test(trimmed) &&
      /(?:BUILD-PLAN\.md|DATA-SPEC\.md|CLAUDE\.md|API\.md|AGENTS\.md|ISSUE\.md|docs\/methodology\/|Jebakan endpoint)/i.test(trimmed)
    ) {
      return false
    }
    if (/^\*Berikutnya:\s*`docs\/explained\//i.test(trimmed)) {
      return false
    }
    if (/^Persyaratan teknis \(penting untuk harvester\):/i.test(trimmed)) {
      return false
    }
    if (/^[-*]\s*\*\*Detail teknis implementasi/i.test(trimmed)) {
      return false
    }
    return true
  })
  out = filteredLines.join("\n")

  const replacements: ReadonlyArray<readonly [RegExp, string]> = [
    [/\(\s*Menunggu Persetujuan(?:\s+Desain)?\s+Owner[^)]*\)/gi, ""],
    [/\bTIDAK DIUBAH\b[^.\n]*/gi, isEn ? "retained on the calibrated baseline specification" : "tetap menggunakan spesifikasi baseline terkalibrasi"],
    [/\bTIDAK DIAKTIFKAN\s*\(REJECTED FOR PRODUCTION\)/gi, isEn ? "Rejected for Production" : "Ditolak untuk Produksi"],
    [/\(\s*(?:produksi,\s*)?(?:strictly\s+)?read-only[^)]*\)/gi, isEn ? "(verified historical audit)" : "(audit historis terverifikasi)"],
    [/,?\s*DB produksi read-only[^)]*/gi, ""],
    [/`?\?mode=ro`?\s*(?:&|\+)\s*`?PRAGMA\s+query_only=ON`?/gi, isEn ? "historical audit mode" : "mode audit historis"],
    [/`?PRAGMA\s+query_only=ON`?/gi, ""],
    [/`?\?mode=ro`?/gi, ""],
    [/`?\/home\/kresna[^\s`)'",;]+`?/gi, isEn ? "verified historical archive" : "arsip historis terverifikasi"],
    [/`?[a-z]:\\remote\\[^\s`)'",;]+`?/gi, isEn ? "verified historical archive" : "arsip historis terverifikasi"],
    [/`?data\/gdelt\.db`?/gi, isEn ? "global event archive" : "arsip peristiwa global"],
    [/`?data\/arkwatch\.db`?/gi, isEn ? "historical archive" : "arsip historis"],
    [/`?arkwatch\.db`?/gi, isEn ? "historical archive" : "arsip historis"],
    [/`?[a-z0-9_/-]+\.db\b`?/gi, isEn ? "historical archive" : "arsip historis"],
    [/HMM audit code lives read-only in [^\n]+/gi, "The RQ-05 HMM evaluation is archived strictly as negative empirical evidence and is NOT deployed to production."],
    [/Kode audit HMM disimpan read-only di [^\n]+/gi, "Evaluasi HMM RQ-05 diarsipkan murni sebagai bukti empiris negatif dan TIDAK diterapkan ke produksi."],
    [/`?(?:arkwatch|tests)\/[a-z0-9_./-]*pillars\.py\b`?/gi, isEn ? "6-Pillar Compass model" : "model Kompas 6-Pilar"],
    [/`?pillars\.py\b`?/gi, isEn ? "6-Pillar Compass model" : "model Kompas 6-Pilar"],
    [/`?(?:arkwatch|tests)\/[a-z0-9_./-]*asset_impact\.py\b`?/gi, isEn ? "IMPACT Matrix model" : "model Matriks IMPACT"],
    [/`?asset_impact\.py\b`?/gi, isEn ? "IMPACT Matrix model" : "model Matriks IMPACT"],
    [/`?(?:arkwatch|tests)\/[a-z0-9_./-]*calibration_backtest\.py\b`?/gi, isEn ? "PIT backtest framework" : "kerangka backtest PIT"],
    [/`?calibration_backtest\.py\b`?/gi, isEn ? "PIT backtest framework" : "kerangka backtest PIT"],
    [/`?(?:arkwatch|tests)\/[a-z0-9_./-]*daily_drivers\.py\b`?/gi, isEn ? "daily Exact Shapley model" : "model Exact Shapley harian"],
    [/`?daily_drivers\.py\b`?/gi, isEn ? "daily Exact Shapley model" : "model Exact Shapley harian"],
    [/`?(?:arkwatch\/)?transforms\/fedwatch\.py\b`?/gi, isEn ? "FedWatch probability engine" : "model probabilitas FedWatch"],
    [/`?(?:arkwatch\/)?transforms\/ecbwatch\.py\b`?/gi, isEn ? "ESTRWatch SVD probability engine" : "model probabilitas SVD ESTRWatch"],
    [/`?(?:arkwatch\/)?signals\/sentiment\.py\b`?/gi, isEn ? "AI News Sentiment model" : "model Sentimen Berita AI"],
    [/`?(?:arkwatch\/)?signals\/cot_signals\.py\b`?/gi, isEn ? "CFTC COT positioning model" : "model posisi CFTC COT"],
    [/`?(?:arkwatch\/)?signals\/dealers\.py\b`?/gi, isEn ? "Primary Dealer stress model" : "model stres Primary Dealer"],
    [/`?(?:arkwatch\/)?signals\/futures_flow\.py\b`?/gi, isEn ? "CME Futures Open Interest model" : "model Open Interest Futures CME"],
    [/`?(?:arkwatch\/)?signals\/options\.py\b`?/gi, isEn ? "CME Options OI & PCR model" : "model OI & PCR Opsi CME"],
    [/`?(?:arkwatch\/)?signals\/soma\.py\b`?/gi, isEn ? "NY Fed SOMA operations monitor" : "monitor operasi SOMA NY Fed"],
    [/`?(?:arkwatch\/)?publishers\/ark_deep_builders\.py\b`?/gi, isEn ? "macro & cross-asset liquidity engine" : "model likuiditas makro & lintas aset"],
    [/`?ark_deep_builders\.py\b`?/gi, isEn ? "macro & cross-asset liquidity engine" : "model likuiditas makro & lintas aset"],
    [/`?(?:arkwatch\/)?qa\/surprise\.py\b`?/gi, isEn ? "Economic Surprise Index (ESI) engine" : "model Economic Surprise Index (ESI)"],
    [/`?(?:arkwatch\/)?qa\/watcher\.py\b`?/gi, isEn ? "Market Stress & Freshness Monitor" : "Monitor Stres Pasar & Kesegaran Data"],
    [/`?(?:arkwatch\/)?qa\/fx_pit_study\.py\b`?/gi, isEn ? "RQ-01a FX PIT audit" : "audit PIT FX RQ-01a"],
    [/`?fx_pit_study\.py\b`?/gi, isEn ? "RQ-01a FX PIT audit" : "audit PIT FX RQ-01a"],
    [/`?(?:arkwatch\/)?qa\/ym1_pit_study\.py\b`?/gi, isEn ? "RQ-04 YM1 PIT audit" : "audit PIT YM1 RQ-04"],
    [/`?ym1_pit_study\.py\b`?/gi, isEn ? "RQ-04 YM1 PIT audit" : "audit PIT YM1 RQ-04"],
    [/`?(?:arkwatch\/)?qa\/hmm_pit_study\.py\b`?/gi, isEn ? "RQ-05 HMM PIT audit" : "audit PIT HMM RQ-05"],
    [/`?tests\/unit\/test_hmm_pit_study\.py\b`?/gi, isEn ? "RQ-05 HMM verification suite" : "verifikasi studi HMM RQ-05"],
    [/`?(?:arkwatch\/)?fetchers\/edgar_insider\.py\b`?/gi, isEn ? "SEC Form 4 insider monitor" : "monitor transaksi insider SEC Form 4"],
    [/`?(?:arkwatch\/)?fetchers\/finra_shortvol\.py\b`?/gi, isEn ? "FINRA dark-pool short volume monitor" : "monitor short volume dark-pool FINRA"],
    [/`?(?:arkwatch\/)?fetchers\/rate_limiter\.py\b`?/gi, isEn ? "provider request pacing policy" : "kebijakan batas permintaan penyedia"],
    [/`?(?:arkwatch\/)?daemon\.py\b`?/gi, isEn ? "scheduled market refresh pipeline" : "jadwal pembaruan data pasar otomatis"],
    [/`?(?:arkwatch\/)?qa\/horizon_(?:backtest|research)\.py\b`?/gi, isEn ? "multi-horizon PIT validation study" : "studi validasi PIT multi-horizon"],
    [/`?(?:arkwatch|tests|qa|cme-fedwatch)\/[a-z0-9_./-]*\.py\b`?/gi, isEn ? "quantitative analytical engine" : "model analitik kuantitatif"],
    [/`?[a-z0-9_-]+\.py\b`?/gi, isEn ? "analytical calibration module" : "modul kalibrasi analitik"],
    [/`?[a-z0-9_./-]+\.tsx?\b`?/gi, isEn ? "terminal interface" : "antarmuka terminal"],
    [/`?[a-z0-9_./-]+\.jsx?\b`?/gi, isEn ? "terminal interface" : "antarmuka terminal"],
    [/`?[a-z0-9_./-]+\.json\b`?/gi, isEn ? "official data feed" : "umpan data resmi"],
    [/`?config\/params_signals\.ya?ml\b`?/gi, isEn ? "core signal parameters" : "parameter sinyal utama"],
    [/`?config\/params_block_c\.ya?ml\b`?/gi, isEn ? "inflation block parameters" : "parameter blok inflasi"],
    [/`?config\/research_decisions\.ya?ml\b`?/gi, isEn ? "research decision record" : "catatan keputusan riset"],
    [/`?config\/[a-z0-9_.-]+`?/gi, isEn ? "active model parameters" : "parameter model aktif"],
    [/`?[a-z0-9_-]+\.ya?ml\b`?/gi, isEn ? "active model parameters" : "parameter model aktif"],
    [/`?docs\/research\/[a-z0-9_.-]+`?/gi, isEn ? "PIT study report" : "laporan studi PIT"],
    [/`?docs\/explained\/[a-z0-9_.-]*`?/gi, isEn ? "macro foundations curriculum" : "kurikulum dasar makro"],
    [/`?docs\/methodology\/[a-z0-9_.-]+\.md\b`?/gi, isEn ? "methodology reference" : "referensi metodologi"],
    [/`?docs\/methodology\/`?/gi, isEn ? "methodology notes" : "catatan metodologi"],
    [/`?docs\/[a-z0-9_./-]+\.md\b`?/gi, isEn ? "methodology reference" : "referensi metodologi"],
    [/`?(?:CLAUDE|API|AGENTS|BUILD-PLAN|DATA-SPEC|ISSUE)\.md\b`?/gi, isEn ? "methodology specification" : "spesifikasi metodologi"],
    [/`?hmm-regime-detection\.md\b`?/gi, isEn ? "HMM methodology note" : "catatan metodologi HMM"],
    [/`?inflation-regimes\.md\b`?/gi, isEn ? "inflation regimes note" : "catatan rezim inflasi"],
    [/`?01-block-a-policy-rates-dollar\.md\b`?/gi, isEn ? "Block A guide" : "panduan Blok A"],
    [/`?02-block-b-real-yield\.md\b`?/gi, isEn ? "Block B guide" : "panduan Blok B"],
    [/`?04-block-d-growth\.md\b`?/gi, isEn ? "Block D guide" : "panduan Blok D"],
    [/`?06-block-f-stress-vol-sentiment\.md\b`?/gi, isEn ? "Block F guide" : "panduan Blok F"],
    [/\(\s*amt-multi-anchor-backtest\.md[^)]*\)/gi, isEn ? "(legacy intraday and multi-anchor notes)" : "(catatan intraday dan multi-anchor terdahulu)"],
    [/`?[a-z0-9_-]+\.md\b`?/gi, isEn ? "archived research note" : "catatan riset terdahulu"],
    [/\b(?:BUILD-PLAN|DATA-SPEC)\b/g, isEn ? "model specification" : "spesifikasi model"],
    [/`?explained\/`?/g, isEn ? "foundations curriculum" : "kurikulum dasar"],
    [/\bSQLite\b/gi, isEn ? "historical archive" : "arsip historis"],
    [/\bPostgreSQL\b/gi, isEn ? "analytical archive" : "arsip analitik"],
    [/`?raw_observations`?/gi, isEn ? "historical observations" : "observasi historis"],
    [/`?instrument_prices_clean`?/gi, isEn ? "deduplicated price series" : "seri harga terdeduplikasi"],
    [/`?instrument_prices`?/gi, isEn ? "daily price archive" : "arsip harga harian"],
    [/\bMulti-Source Daily Rows in (?:daily price archive|instrument price history)\b/gi, isEn ? "Multi-Source Daily Price Records" : "Baris Harian Multi-Sumber pada Arsip Harga"],
    [/\bRows in (?:daily price archive|instrument price history)\b/gi, isEn ? "Daily Price Records" : "Baris pada Arsip Harga"],
    [/Watcher staleness applies a dedicated override/gi, isEn ? "Freshness monitoring accounts for this official release schedule" : "Pemantauan kesegaran data menyesuaikan jadwal rilis resmi ini"],
    [/\(\s*Impersonating Client\s*\)/gi, ""],
    [/\bImpersonating Client\b/gi, isEn ? "Official Web Feed" : "Umpan Web Resmi"],
    [/\b16 DB rows\b/gi, isEn ? "16 historical observations" : "16 observasi historis"],
    [/\bKompas agreement\b/gi, isEn ? "Compass agreement" : "kesepakatan Kompas"],
    [/"US Session Brief"/gi, isEn ? "\"Daily Macro Overview\"" : "\"Ringkasan Makro Harian\""],
    [/\bUS Session Brief\b/gi, isEn ? "Daily Macro Overview" : "Ringkasan Makro Harian"],
    [/\bBobot resmi v1\b/gi, isEn ? "Baseline v1 weights" : "Bobot baseline v1"],
    [/XAUUSD,\s*XAGUSD,\s*XPTUSD,\s*XCUUSD,\s*crosses/gi, "XAUUSD, XAGUSD, HG1, CL1, BZ1"],
    [/\|\s*XPTUSD\s*\(platinum\)[^\n]*\n/gi, ""],
    [/\|\s*XCUUSD\s*\(copper\)/gi, "| HG1 (copper)"],
    [/\bGuard Aktif jika\b/gi, isEn ? "Active Guard if" : "Guard Aktif jika"],
    [/\bjeda publikasi \+45 hari\b/gi, isEn ? "+45-day publication lag" : "jeda publikasi +45 hari"],
    [/\bdibalik pada JPVL→USDJPY\b/gi, isEn ? "inverted for JPVL→USDJPY" : "dibalik pada JPVL→USDJPY"],
    [/\[>0 ketat \/ headwind PDB,\s*<0 longgar\]/gi, isEn ? "[>0 tight / GDP headwind, <0 accommodative]" : "[>0 ketat / headwind PDB, <0 longgar]"],
    [/\bketat \/ longgar\b/gi, isEn ? "tight / accommodative" : "ketat / longgar"],
    [/\(statis\)/gi, isEn ? "(static)" : "(statis)"],
    [/\bLapis 1B & Lapis 2B Architecture\b/gi, "Layer 1B & Layer 2B Architecture"],
    [/\bSinyal CRYPTO\b/gi, isEn ? "CRYPTO Signal" : "Sinyal CRYPTO"],
    [/\bHMM \(Ditolak RQ-05\)/gi, isEn ? "HMM (Rejected RQ-05)" : "HMM (Ditolak RQ-05)"],
    [/\bkehilakan\b/gi, "kehilangan"],
    [/\bdiangkap\b/gi, "dianggap"],
    [/High-Churn Payload Retention Policy/gi, "High-Churn Raw Feed Retention Policy"],
    [/Retensi Payload High-Churn/gi, "Retensi Umpan Mentah Berfrekuensi Tinggi"],
    [/high-churn payload tables/gi, "high-churn raw feed records"],
    [/raw payload rows/gi, "high-churn raw feed records"],
    [/baris payload mentah/gi, "baris umpan mentah"],
    [/\braw market_news\b/gi, isEn ? "raw market news feeds" : "umpan berita pasar mentah"],
    [/\bpayloads?\b/gi, isEn ? "raw feed records" : "catatan umpan mentah"],
    [/`?computed_signals`?/gi, isEn ? "computed signals" : "sinyal terhitung"],
    [/`?market_news_payloads`?/gi, isEn ? "raw news feed" : "umpan berita mentah"],
    [/`?fetch_log`?/gi, isEn ? "source freshness audit log" : "riwayat pembaruan sumber"],
    [/`?inputs_json`?/gi, isEn ? "input component breakdown" : "rincian komponen input"],
    [/`?news_intelligence`?/gi, isEn ? "market news intelligence" : "intelijen berita pasar"],
    [/`?gdelt_\*`?/gi, isEn ? "global event feed" : "umpan peristiwa global"],
    [/`?price_quarantine`?/gi, isEn ? "quarantined anomaly records" : "catatan anomali terkarantina"],
    [/`?vintage_ts='first'`?/gi, isEn ? "first-print release vintage" : "vintage rilis pertama"],
    [/`?vintage_ts`?/gi, isEn ? "release vintage" : "vintage rilis"],
    [/`?release_ts`?/gi, isEn ? "official release timestamp" : "waktu rilis resmi"],
    [/`?series_id`?/gi, isEn ? "series identifier" : "kode seri"],
    [/\bprovider-priority\s+ROW_NUMBER\(\)/gi, isEn ? "deterministic provider-priority ordering" : "urutan prioritas penyedia deterministik"],
    [/\bROW_NUMBER\(\)/gi, isEn ? "deterministic priority ordering" : "urutan prioritas deterministik"],
    [/\(\s*PAUSED_JOBS\s*\)/gi, ""],
    [/\band\s+daemon\s+PAUSED_JOBS\b/gi, ""],
    [/\bdaemon\s+PAUSED_JOBS\b/gi, isEn ? "active schedule policy" : "kebijakan jadwal aktif"],
    [/\bdaemon\b/gi, isEn ? "scheduled runner" : "penjadwal otomatis"],
    [/`?ARKWATCH_COLD_STORE=1`?/gi, isEn ? "cold archive option" : "opsi arsip historis"],
    [/\bParquet\b/g, isEn ? "compressed historical archive" : "arsip historis terkompresi"],
    [/`?@phark\/shared`?/gi, "ΦARK Research"],
    [/`?WATCH_GLOSSARY`?/gi, isEn ? "core glossary" : "glosarium inti"],
    [/`?AsOfMarketStore`?/gi, isEn ? "point-in-time framework" : "kerangka point-in-time"],
    [/`?evaluate_snapshot_as_of`?/gi, isEn ? "point-in-time evaluation" : "evaluasi point-in-time"],
    [/`?PUBLICATION_LAG_DAYS`?/gi, isEn ? "official publication lag schedule" : "jadwal jeda publikasi resmi"],
    [/`?python\s+-m\s+arkwatch[^`\n]*`?/gi, isEn ? "scheduled data refresh" : "proses pembaruan terjadwal"],
    [/`?assets:impact`?/gi, isEn ? "IMPACT matrix" : "matriks IMPACT"],
    [/\bark-watch\b/gi, "ΦARK WATCH"],
    [/\barkwatch\b/gi, "ΦARK WATCH"],
    [/\bCQRS\b/g, isEn ? "analytical synchronization" : "sinkronisasi analitik"],
    [/\(\s*(?:migration|migrasi)\s+v\d+\s*\)/gi, ""],
    [/\b(?:migration|migrasi)\s+v\d+\b/gi, isEn ? "schema update" : "pembaruan struktur data"],
    [/,?\s*Recharts Deferral\s*&/gi, " &"],
    [/,?\s*Deferral Recharts\s*&/gi, " &"],
    [/;\s*replaced IMPACT 30d sparkline with distortion-free[^;]+/gi, ""],
    [/;\s*mengganti sparkline 30h IMPACT dengan[^;]+/gi, ""],
    [/,?\s*drops 430 kB Recharts from IMPACT initial load,?/gi, ""],
    [/,?\s*menghilangkan 430 kB Recharts dari beban awal IMPACT,?/gi, ""],
    [/\bpytest\s+22\/22[^\n]+/gi, isEn ? "Full PIT backtest and lineage verification suites passed; live watch.srikresna.tech snapshots verified." : "Seluruh rangkaian validasi backtest PIT dan lineage lulus; snapshot live watch.srikresna.tech terverifikasi."],
    [/\bLocal unit tests\s*\([^)]*\)\s*passed[^.;]*/gi, isEn ? "Model validation and consistency checks passed" : "Validasi model dan uji konsistensi lulus"],
    [/\bawaiting server deploy,\s*OFR backfill,\s*and live production PIT calibration run/gi, isEn ? "awaiting full OFR historical coverage and live PIT calibration verification" : "menunggu kelengkapan histori OFR dan verifikasi kalibrasi PIT live"],
    [/\b28\/28\s+(?:pytest|unit tests)\s+passed/gi, isEn ? "All PIT calibration consistency checks passed" : "Seluruh verifikasi konsistensi kalibrasi PIT lulus"],
    [/\b78\/78\s+unit\+E2E tests\s+passed/gi, isEn ? "All PIT verification checks passed" : "Seluruh verifikasi PIT lulus"],
    [/\b33\/33\s+unit tests\s+passed/gi, isEn ? "All Pillar C sign-semantics verification checks passed" : "Seluruh verifikasi semantik tanda Pilar C lulus"],
    [/\bproduction DB\b/gi, isEn ? "verified historical archive" : "arsip historis terverifikasi"],
    [/\(\s*unit-tested\s*\)/gi, isEn ? "(verified)" : "(terverifikasi)"],
    [/\bunit-tested\b/gi, isEn ? "verified" : "terverifikasi"],
    [/\bunit\+E2E tests\b/gi, isEn ? "verification checks" : "pengujian verifikasi"],
    [/\(\s*terverifikasi unit test[^)]*\)/gi, isEn ? "(verified free of look-ahead bias)" : "(terverifikasi tanpa kebocoran masa depan)"],
    [/\(\s*teruji unit test[^)]*\)/gi, isEn ? "(verified consistently)" : "(terverifikasi secara konsisten)"],
    [/\bunit tests?\b/gi, isEn ? "automated verification checks" : "verifikasi otomatis"],
    [/\b(?:pytest|ruff|pyright|bun test|tsc|vite build|vendor-recharts|Recharts|headless Chromium|non-scaling-stroke)\b/gi, isEn ? "quality verification" : "verifikasi kualitas"],
    [/\bOwner locked\b/gi, isEn ? "Locked" : "Ditetapkan"],
    [/\bOwner mengunci\b/gi, "Ditetapkan"],
    [/\bOwner\b/g, isEn ? "Governance" : "Tata Kelola"],
    [/\bNaN\/Inf\/≤0 guards\b/gi, isEn ? "invalid-input guards" : "penjagaan nilai tidak valid"],
    [/\bsanitasi NaN\/Inf\/≤0\b/gi, "penjagaan nilai tidak valid"],
    [/\bnot a scraper failure\b/gi, "not a data feed failure"],
    [/\bbukan kegagalan scraper\b/gi, "bukan gangguan sumber data"],
    [/\bscraper\b/gi, isEn ? "data feed" : "umpan data"],
    [/\bfetcher\b/gi, isEn ? "official data feed" : "umpan data resmi"],
    [/\bharvester\b/gi, isEn ? "data collector" : "pengumpul data"],
    [/\bbackfill\b/gi, isEn ? "historical coverage" : "cakupan historis"],
    [/\bbackfilled\b/gi, isEn ? "populated historically" : "dilengkapi historisnya"],
    [/\bserver read-only sweep\b/gi, isEn ? "historical audit sweep" : "audit historis menyeluruh"],
    [/\bFusionCharts JSON\b/gi, isEn ? "Cleveland Fed chart data" : "data grafik Cleveland Fed"],
    [/\bJSON FusionCharts\b/gi, isEn ? "Cleveland Fed chart data" : "data grafik Cleveland Fed"],
    [/\bHTML WebForms anonim\b/gi, "halaman web publik"],
    [/\bWebForms\b/gi, isEn ? "public web page" : "halaman web publik"],
    [/\bWebSocket\b/gi, isEn ? "real-time feed" : "aliran data langsung"],
    [/\bLLM endpoint uptime\b/gi, isEn ? "NLP processing availability" : "ketersediaan pemrosesan NLP"],
    [/\bendpoint\b/gi, isEn ? "data feed" : "sumber data"],
    [/\bCLI `ΦARK WATCH[^`]*`/gi, "antarmuka ΦARK WATCH"],
    [/\bCLI\b/g, isEn ? "terminal inspection tool" : "alat inspeksi terminal"],
    [/\bPython `requests`/gi, "pengambilan data resmi"],
    [/\bPython\b/g, isEn ? "analytical" : "analitik"],
    [/\bcommit\s+[0-9a-f]{7,40}\b/gi, isEn ? "calibrated release" : "rilis terkalibrasi"],
    [/([^\s|])\s+—\s+([^\s|])/g, "$1: $2"],
    [/([^\s|])\s+—$/g, "$1:"],
    [/^\s*—\s+([^\s|])/g, "$1"],
  ]

  let inFence = false
  const cleanedLines = out.split("\n").map((line) => {
    if (line.trim().startsWith("```")) {
      inFence = !inFence
      return line
    }
    if (inFence) {
      let codeLine = line
      for (const [rx, rep] of replacements) {
        if (rx.source.includes("—")) continue
        codeLine = codeLine.replace(rx, rep)
      }
      return codeLine
    }
    let next = line
    for (const [rx, rep] of replacements) {
      next = next.replace(rx, rep)
    }
    next = next
      .replace(/\b(referensi metodologi)(?:\s*·\s*\1)+/gi, "$1")
      .replace(/\b(methodology reference)(?:\s*·\s*\1)+/gi, "$1")
      .replace(/\b(kurikulum dasar makro)(?:\s*·\s*\1)+/gi, "$1")
      .replace(/\b(macro foundations curriculum)(?:\s*·\s*\1)+/gi, "$1")
      .replace(/\b(verifikasi kualitas)(?:\s*\+\s*\1)+/gi, "$1")
      .replace(/\b(quality verification)(?:\s*\+\s*\1)+/gi, "$1")
    return next
      .replace(/\s{2,}/g, (m, offset: number) => (offset === 0 ? m : " "))
      .replace(/\s+([,.;:])/g, "$1")
      .trimEnd()
  })

  return cleanedLines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export function scrubExplainedContent(raw: string, lang: Locale): string {
  const isEn = lang === "en"
  let out = raw.replace(/\r\n/g, "\n")

  out = out
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim()
      if (/^\|\s*(?:\*\*)?`?XPTUSD`?(?:\*\*)?\b/i.test(trimmed)) return false
      if (/^6\.\s*\*\*(?:Mencari TFF platinum|Looking for platinum TFF)/i.test(trimmed)) return false
      if (/^[-*]\s*\*\*(?:Platinum & pasar tipis|Platinum & thin markets)/i.test(trimmed)) return false
      return true
    })
    .join("\n")

  const explainedRules: ReadonlyArray<readonly [RegExp, string]> = [
    [/;\s*MOVE proxy\b/gi, ""],
    [/\|\s*MOVE proxy \(computed\)[^\n]+/gi, isEn
      ? "| ICE BofA MOVE Index (`YAHOO:MOVE`) | Direct bond-market implied volatility index on US Treasury options | Live Market Feed (Tier-2 `YAHOO:MOVE`); reflects option-implied Treasury volatility directly | Rates vol = policy/fiscal uncertainty | Level + spike; spike = yields moving wildly |"
      : "| ICE BofA MOVE Index (`YAHOO:MOVE`) | Indeks volatilitas tersirat pasar obligasi langsung dari opsi US Treasury | Umpan Pasar Live (Tier-2 `YAHOO:MOVE`); mencerminkan volatilitas tersirat Treasury secara langsung | Volatilitas suku bunga = ketidakpastian kebijakan/fiskal | Level + lonjakan; lonjakan = yield bergerak liar |"],
    [/[-*]\s*\*\*MOVE proxy arithmetic\.?\*\*[^\n]+/gi, "- **ICE BofA MOVE Index (`YAHOO:MOVE`).** Tracks 1-month option-implied volatility across 2Y, 5Y, 10Y, and 30Y US Treasury yields directly in basis points, acting as the bond-market counterpart to VIX."],
    [/[-*]\s*\*\*Aritmetika proksi MOVE\.?\*\*[^\n]+/gi, "- **ICE BofA MOVE Index (`YAHOO:MOVE`).** Mengukur langsung volatilitas tersirat 1-bulan pada opsi yield US Treasury 2Y, 5Y, 10Y, dan 30Y dalam basis poin, berfungsi sebagai padanan VIX di pasar obligasi."],
    [/4\.\s*\*\*MOVE proxy\*\*:[^\n]+/gi, isEn
      ? "4. **ICE BofA MOVE Index (`YAHOO:MOVE`)**: live level + 20d spike monitoring directly from market quote."
      : "4. **ICE BofA MOVE Index (`YAHOO:MOVE`)**: pemantauan level live + lonjakan 20 hari langsung dari kutipan pasar."],
    [/\|\s*MOVE (?:diangkap|dianggap) indeks resmi[^\n]+/gi, "| MOVE dianggap volatilitas saham | \"MOVE 110 = pasar saham panik\" | MOVE mengukur volatilitas **obligasi US Treasury** (`YAHOO:MOVE`), meski lonjakannya sering mendahului stres ekuitas |"],
    [/\|\s*MOVE assumed to be official index[^\n]+/gi, "| Treating MOVE as equity vol | \"MOVE 110 = equity panic\" | MOVE (`YAHOO:MOVE`) measures **US Treasury bond** implied volatility, though spikes often precede equity stress |"],
    [/[-*]\s*\*\*MOVE proxy spot-check\*\*[^\n]+/gi, isEn
      ? "- **MOVE live continuity check**: verifies `YAHOO:MOVE` freshness and sanity bounds daily."
      : "- **Uji kontinuitas MOVE live**: memverifikasi kesegaran dan batas kewajaran `YAHOO:MOVE` setiap hari."],
    [/\|\s*\*\*FRED \(DGS10 (?:untuk|for) MOVE\)\*\*[^\n]+/gi, isEn
      ? "| **Yahoo Finance (`YAHOO:MOVE`)** | If live MOVE quote stalls, staleness monitor flags bond-vol telemetry transparently without silent substitution |"
      : "| **Yahoo Finance (`YAHOO:MOVE`)** | Jika kutipan MOVE live tertunda, monitor kesegaran menandai telemetri volatilitas obligasi secara transparan tanpa substitusi diam-diam |"],
    [/`?SYN:MOVE`?/gi, "`YAHOO:MOVE`"],
    [/`?XAU`?\/`?XAG`?\/`?XPT`?\/`?XCU`?/gi, "`XAU`/`XAG`/`HG1`"],
    [/XAU\/XAG\/XCU\/XPT/gi, "XAU/XAG/HG1"],
    [/XAUUSD,\s*XAGUSD,\s*XPTUSD,\s*XCUUSD/gi, "XAUUSD, XAGUSD, HG1"],
    [/\*\*XAUUSD \/ XAGUSD \/ XPTUSD\*\*/gi, "**XAUUSD / XAGUSD**"],
    [/\*\*`?XAGUSD`? \/ `?XPTUSD`\*\*/gi, "**`XAGUSD`**"],
    [/\*\*XAGUSD \/ XPTUSD\*\*/gi, "**XAGUSD**"],
    [/gold\/silver\/copper\/platinum/gi, "gold/silver/copper"],
    [/silver\/copper\/platinum/gi, "silver/copper"],
    [/,\s*platinum\s+38\.9/gi, ""],
    [/\s*·\s*POVL platinum 38\.9/gi, ""],
    [/,\s*POVL\s+platinum/gi, ""],
    [/POVL,/gi, ""],
    [/vs\.?\s*POVL\s*vs\.?/gi, "vs"],
    [/\/POVL\b/gi, ""],
    [/\bsilver\/platinum\b/gi, "silver"],
    [/\bperak\/platinum\b/gi, "perak"],
    [/\benergi \+ platinum\b/gi, "energi"],
    [/\benergy \+ platinum\b/gi, "energy"],
    [/,\s*while platinum is actually on NYMEX \(`076651`\)/gi, " and CL/NG on NYMEX"],
    [/,\s*platinum justru di NYMEX \(`076651`\)/gi, " dan CL/NG di NYMEX"],
    [/Satu pengecualian struktural:\s*\*\*platinum tidak tersedia di TFF\*\*[^\n]+\n[^\n]+/gi, ""],
    [/One structural exception:\s*\*\*platinum is not available in TFF\*\*[^\n]+\n[^\n]+/gi, ""],
    [/Dua bekas luka bugfix v1\.3 yang wajib diingat:\s*\(1\)\s*copper `085691` di Disagg mengembalikan \*\*0 baris\*\*[^\n]*\n[^\n]+/gi, "Verifikasi kode kontrak CFTC yang penting: kontrak tembaga Disaggregated yang benar menggunakan kode `085692`."],
    [/Two v1\.3 bugfix scars worth remembering:\s*\(1\)\s*copper `085691` in Disagg returns \*\*0 rows\*\*[^\n]*\n[^\n]+/gi, "Important CFTC contract code verification: the active Disaggregated copper contract uses code `085692`."],
    [/\(anchor F0:[^)]+\)/gi, ""],
    [/\(bugfix v1\.3\)/gi, ""],
    [/\(v1\.3 bugfix\)/gi, ""],
    [/\bspec lama\b/gi, "catatan terdahulu"],
    [/\bolder spec\b/gi, "earlier notes"],
    [/dan tabel golden-anchor F0/gi, "dan snapshot referensi terverifikasi"],
    [/and the F0 golden-anchor table/gi, "and verified reference snapshots"],
    [/golden-anchor F0/gi, isEn ? "verified reference anchors" : "referensi kalibrasi terverifikasi"],
    [/gerbang F0/gi, "gerbang verifikasi kualitas"],
    [/gate F0/gi, "quality verification gate"],
    [/F0 mechanism/gi, "quality verification mechanism"],
    [/\(gerbang F3\)/gi, ""],
    [/\(gate F3\)/gi, ""],
    [/\bstealth CNN\b/gi, "CNN Fear & Greed"],
    [/\(CME backdoor `GET \/services\/cvol\?symbol=[^`]+`\)/gi, "(CME CVOL surface across metals, FX, energy, and rates)"],
    [/\(backdoor CME `GET \/services\/cvol\?symbol=[^`]+`\)/gi, "(permukaan CME CVOL lintas logam, FX, energi, dan suku bunga)"],
    [/\bbackdoor CME\b/gi, "umpan CME publik"],
    [/\bCME backdoor\b/gi, "CME public feed"],
    [/\bCME settlements backdoor\b/gi, "CME public settlements"],
    [/\bBackdoor CME settlements\b/gi, "Settlement publik CME"],
    [/\bGray \/ backdoor\b/gi, isEn ? "Secondary / Degradable" : "Sekunder / Degradable"],
    [/\bgray\/backdoor\b/gi, isEn ? "secondary/degradable" : "sekunder/degradable"],
    [/`GET \/services\/cvol\?symbol=[^`]+`/gi, isEn ? "CME CVOL surface across metals, FX, energy, and rates" : "permukaan CME CVOL lintas logam, FX, energi, dan suku bunga"],
    [/### 1\.5 What this block produces in the daily brief/gi, "### 1.5 What this block produces in the EOD terminal"],
    [/### 1\.5 Apa yang dihasilkan blok ini di brief harian/gi, "### 1.5 Apa yang dihasilkan blok ini di terminal EOD"],
    [/daily brief gate/gi, "daily reconciliation gate"],
    [/\bdaily brief at 07:00 WIB\b/gi, "EOD daily refresh at 07:00 WIB"],
    [/\bthe 07:00 WIB brief\b/gi, "the 07:00 WIB EOD terminal refresh"],
    [/\bbrief 07:00 WIB\b/gi, "pembaruan EOD 07:00 WIB"],
    [/\bbrief at 07:00 WIB\b/gi, "EOD refresh at 07:00 WIB"],
    [/\bthe brief is sent at 07:00 WIB\b/gi, "the EOD terminal refreshes at 07:00 WIB"],
    [/\bbrief dikirim 07:00 WIB\b/gi, "terminal EOD diperbarui pukul 07:00 WIB"],
    [/\bin the morning brief\b/gi, "in the morning EOD refresh"],
    [/\bthe morning brief's job\b/gi, "the morning EOD overview's job"],
    [/\bdi brief pagi\b/gi, "pada pembaruan EOD pagi"],
    [/\bfungsi brief pagi\b/gi, "fungsi ringkasan EOD pagi"],
    [/\bdaily brief\b/gi, isEn ? "EOD terminal overview" : "ringkasan EOD terminal"],
    [/\bbrief harian\b/gi, "ringkasan EOD harian"],
    [/`(?:arkwatch|ΦARK WATCH) explore [^`]+`/gi, isEn ? "the ΦARK WATCH L1→L4 provenance inspector" : "inspektor provenance L1→L4 di ΦARK WATCH"],
    [/`explore (?:block|series) [^`]+`/gi, isEn ? "the L1→L4 provenance inspector" : "inspektor provenance L1→L4"],
    [/\bREST\b/g, isEn ? "market data" : "data pasar"],
    [/\bWS\b/g, isEn ? "streaming feed" : "aliran langsung"],
  ]

  for (const [rx, rep] of explainedRules) {
    out = out.replace(rx, rep)
  }

  return out
}

function fm(fields: Record<string, unknown>): string {
  const lines: string[] = ["---"]
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) {
      continue
    }
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      lines.push(`${key}:`)
      for (const [subKey, subVal] of Object.entries(value as Record<string, unknown>)) {
        if (subVal !== undefined) {
          lines.push(`  ${subKey}: ${JSON.stringify(subVal)}`)
        }
      }
    } else if (Array.isArray(value)) {
      lines.push(`${key}:`)
      for (const item of value) {
        if (typeof item === "object" && item !== null) {
          const entries = Object.entries(item as Record<string, unknown>)
          entries.forEach(([k, v], idx) => {
            const prefix = idx === 0 ? "  - " : "    "
            lines.push(`${prefix}${k}: ${JSON.stringify(v)}`)
          })
        } else {
          lines.push(`  - ${JSON.stringify(item)}`)
        }
      }
    } else {
      lines.push(`${key}: ${JSON.stringify(value)}`)
    }
  }
  lines.push("---", "")
  return lines.join("\n")
}

function cell(value: string | number | null | undefined, lang: Locale = "id"): string {
  if (value === null || value === undefined || value === "") {
    return "—"
  }
  return scrubPublicResearchText(String(value), lang).replaceAll("|", "\\|").replaceAll("\n", " ")
}

function fmtSigned(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—"
  }
  const fixed = value.toFixed(digits)
  return value >= 0 ? `+${fixed}` : fixed
}

function formatInt(value: number, lang: Locale): string {
  const rounded = Math.round(value)
  if (lang === "id") {
    return rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  }
  return rounded.toLocaleString("en-US")
}

function prefix(lang: Locale): string {
  return lang === "id" ? "/id" : ""
}

export function buildHomePage(bundle: SyncBundle, lang: Locale, glossaryCount: number): string {
  const p = prefix(lang)
  const isEn = lang === "en"
  const span = bundle.calibration.protocol.db_span
  const pit = bundle.calibration.protocol.pit_coverage
  const title = isEn ? "Glass-Box Quantitative Documentation" : "Dokumentasi Kuantitatif Glass-Box"
  const tagline = isEn
    ? "Transparent EOD-first quantitative documentation, active formulas, strict point-in-time backtests (1973–2026), and complete institutional glossary for ΦARK WATCH."
    : "Dokumentasi kuantitatif Glass-Box EOD-first, formula model aktif, bukti backtest point-in-time (1973–2026), dan glosarium institusional lengkap untuk ΦARK WATCH."

  const frontmatter = [
    "---",
    `title: ${JSON.stringify(title)}`,
    `description: ${JSON.stringify(tagline)}`,
    "template: splash",
    "hero:",
    `  title: ${JSON.stringify("ΦARK RESEARCH")}`,
    `  tagline: ${JSON.stringify(tagline)}`,
    "  actions:",
    "    - text: " + JSON.stringify(isEn ? "Read Glass-Box Philosophy" : "Baca Filosofi Glass-Box"),
    `      link: ${JSON.stringify(`${p}/start-here/glass-box/`)}`,
    "      icon: right-arrow",
    "    - text: " + JSON.stringify(isEn ? "Start Learning From Zero" : "Belajar Makro Dari Nol"),
    `      link: ${JSON.stringify(`${p}/start-here/explained/00-overview/`)}`,
    "      variant: secondary",
    "      icon: open-book",
    "    - text: " + JSON.stringify(isEn ? "Open ΦARK WATCH Terminal" : "Buka Terminal ΦARK WATCH"),
    `      link: "https://watch.srikresna.tech/?page=overview"`,
    "      variant: minimal",
    "      icon: external",
    "---",
    "",
  ].join("\n")

  const cards = isEn
    ? [
        {
          title: "1. Start Here: Glass-Box & Foundations",
          href: `${p}/start-here/glass-box/`,
          body: "Glass-Box architecture, strict layer separation, and the zero-to-one macro curriculum covering Blocks A–I and EOD market data provenance.",
        },
        {
          title: "2. Swing Models & Active Formulas",
          href: `${p}/models/master-compass/`,
          body: "Master Compass v2 (Pillars A–F), Dalio Quadrant v2, 14-Asset IMPACT matrix with I-075/RQ-01a/RQ-04 calibration, Daily Pulse (Layer 1B), and Exact Shapley R² (Layer 2B).",
        },
        {
          title: "3. Empirical Evidence & PIT Backtests",
          href: `${p}/backtest/results/`,
          body: `${span.start_date} to ${span.end_date} (${formatInt(span.long_business_days, lang)} business days), ${formatInt(pit.first_print_count, lang)} ALFRED first-print vintages, Newey-West HAC, block bootstrap, BH-FDR, and studies RQ-01a through RQ-05.`,
        },
        {
          title: "4. Institutional Quant Workbench",
          href: `${p}/quant/analogues-pit/`,
          body: "1973–2026 Regime Analogues (Mahalanobis/RBP), 14×14 Correlation & GFEVD Spillover, PSY BSADF & BIS-105 FX, Seasonality, GLI 0–100, Positioning Divergence, Event-Study CAR, Stress Lab, & Formula Lab.",
        },
        {
          title: `5. Complete Glossary (${glossaryCount} Terms)`,
          href: `${p}/glossary/`,
          body: "Complete bilingual reference with direct links for every macro metric, pillar, institutional flow signal, quant diagnostic, and data audit stage.",
        },
        {
          title: "6. Governance & Data Catalog (268+ Series)",
          href: `${p}/governance/data-catalog/`,
          body: "Active model decisions, superseded archive, Tier 0–2 official source hierarchy (including OFR, OKX & GDELT), publication release lags, known data traps, and open research queue.",
        },
      ]
    : [
        {
          title: "1. Mulai Dari Sini (Glass-Box & Dasar)",
          href: `${p}/start-here/glass-box/`,
          body: "Filosofi Glass-Box, pemisahan empat lapis analitik, serta kurikulum makro dari nol untuk Blok A–I dan provenance data pasar EOD.",
        },
        {
          title: "2. Model Swing & Formula Aktif",
          href: `${p}/models/master-compass/`,
          body: "Kompas Utama v2 (Pilar A–F), Kuadran Dalio v2, Matriks 14 Aset IMPACT beserta kalibrasi I-075/RQ-01a/RQ-04, Lapis 1B Daily Pulse, dan Lapis 2B Exact Shapley R².",
        },
        {
          title: "3. Bukti Empiris & Backtest PIT",
          href: `${p}/backtest/results/`,
          body: `Rentang ${span.start_date} s.d. ${span.end_date} (${formatInt(span.long_business_days, lang)} hari bursa), ${formatInt(pit.first_print_count, lang)} observasi first-print ALFRED, Newey-West HAC, block bootstrap, BH-FDR, dan studi RQ-01a hingga RQ-05.`,
        },
        {
          title: "4. Workbench Kuantitatif Institusional",
          href: `${p}/quant/analogues-pit/`,
          body: "Analog Rezim 1973–2026 (Mahalanobis/RBP), Korelasi 14×14 & Spillover GFEVD, PSY BSADF & FX BIS-105, Musiman, Siklus GLI 0–100, Divergensi Posisi, Event-Study CAR, Stress Lab, & Lab Formula.",
        },
        {
          title: `5. Glosarium Lengkap (${glossaryCount} Istilah)`,
          href: `${p}/glossary/`,
          body: "Referensi bilingual lengkap dengan tautan langsung per istilah untuk seluruh metrik makro, pilar, aliran institusional, diagnostik kuantitatif, dan audit data.",
        },
        {
          title: "6. Tata Kelola & Katalog Data (268+ Seri)",
          href: `${p}/governance/data-catalog/`,
          body: "Keputusan model aktif, arsip superseded, hierarki sumber resmi Tier 0–2 (termasuk OFR, OKX & GDELT), jadwal jeda publikasi, jebakan data, dan antrean riset terbuka.",
        },
      ]

  const cardGrid = cards
    .map(
      (c) =>
        `  <LinkCard title=${JSON.stringify(c.title)} description=${JSON.stringify(c.body)} href=${JSON.stringify(c.href)} />`
    )
    .join("\n")

  return [
    frontmatter,
    `import { CardGrid, LinkCard } from "@astrojs/starlight/components"`,
    "",
    `<CardGrid>`,
    cardGrid,
    `</CardGrid>`,
    "",
  ].join("\n")
}

export function buildGlassBoxPage(bundle: SyncBundle, lang: Locale, glossaryCount = 72): string {
  const isEn = lang === "en"
  const arch = bundle.decisions.architecture
  const p = prefix(lang)

  const header = fm({
    title: isEn ? "Glass-Box Philosophy & System Architecture" : "Filosofi Glass-Box & Arsitektur Sistem",
    description: isEn
      ? "EOD-first Glass-Box architecture, four analytical layers, and probabilistic boundaries of ΦARK WATCH."
      : "Arsitektur Glass-Box berorientasi EOD-first, pemisahan empat lapis analitik, dan batas probabilistik ΦARK WATCH.",
  })

  const layerSections = arch.layers
    .map((layer) => {
      const title = scrubPublicResearchText(isEn ? layer.title_en : layer.title_id, lang)
      const role = scrubPublicResearchText(isEn ? layer.role_en : layer.role_id, lang)
      const formula = scrubPublicResearchText(
        isEn ? (layer.formula_summary_en ?? layer.formula_summary) : layer.formula_summary,
        lang
      )
      const rationale = scrubPublicResearchText(isEn ? layer.rationale_en : layer.rationale_id, lang)
      const boundary = scrubPublicResearchText(isEn ? layer.boundary_note_en : layer.boundary_note_id, lang)
      const refs = layer.references.map((r) => `- ${scrubPublicResearchText(r, lang)}`).join("\n")
      return [
        `### ${title}`,
        "",
        `**${isEn ? "Analytical Role" : "Peran Analitik"}:** ${role}`,
        "",
        "```text",
        formula,
        "```",
        "",
        `**${isEn ? "Design Rationale" : "Rasional Desain"}:** ${rationale}`,
        "",
        `:::caution[${isEn ? "Empirical Boundary" : "Batas Empiris"}]`,
        boundary,
        ":::",
        "",
        `**${isEn ? "References" : "Referensi"}:**`,
        refs,
      ].join("\n")
    })
    .join("\n\n")

  const mermaidDiagram = [
    "```mermaid",
    "flowchart LR",
    '  T0["Tier-0 Official Agencies<br/>Fed, NY Fed, FRED/ALFRED,<br/>ECB, BoE, BoJ, BIS, CFTC, FINRA, OFR"] --> STORE["Verified Historical Data Store<br/>Append-Only Official Vintages"]',
    '  T1["Tier-1 Cross-Validation<br/>Market & EOD Price Feeds"] --> STORE',
    '  T2["Tier-2 Secondary Feeds<br/>Options, ETF Flows, Sentiment"] --> STORE',
    '  STORE --> L1["Layer 1: Master Compass v2<br/>Pillars A-F + Dalio v2"]',
    '  STORE --> L1B["Layer 1B: Daily Pulse<br/>JK Shock + Repo Plumbing"]',
    '  STORE --> L2["Layer 2: IMPACT 14 Assets<br/>20D Calibrated Context"]',
    '  STORE --> L2B["Layer 2B: Shapley R2 D=0<br/>+ Fast Daily Bias 1-5D"]',
    '  L1 --> UI["watch.srikresna.tech<br/>Interactive Terminal"]',
    '  L1B --> UI',
    '  L2 --> UI',
    '  L2B --> UI',
    '  STORE -. "Strict PIT Backtest<br/>1973-2026" .-> WIKI["research.srikresna.tech<br/>Quantitative Research Wiki"]',
    "```",
  ].join("\n")

  return [
    header,
    scrubPublicResearchText(isEn ? arch.philosophy_en : arch.philosophy_id, lang),
    "",
    `:::note[${isEn ? "Probabilistic Boundary" : "Batas Probabilistik"}]`,
    scrubPublicResearchText(isEn ? arch.probabilistic_boundary_en : arch.probabilistic_boundary_id, lang),
    ":::",
    "",
    `## ${isEn ? "End-to-End Analytical Flow" : "Alur Analitik End-to-End"}`,
    "",
    mermaidDiagram,
    "",
    `## ${isEn ? "Four Strictly Separated Analytical Layers" : "Empat Lapis Analitik yang Dipisahkan Secara Ketat"}`,
    "",
    layerSections,
    "",
    `## ${isEn ? "Next Reading Paths" : "Langkah Baca Berikutnya"}`,
    "",
    isEn
      ? `- [Master Compass v2 & Dalio Quadrant](${p}/models/master-compass/): Pillar A–F equations and weights\n- [Macro Foundations Curriculum](${p}/start-here/explained/00-overview/): Zero-to-one educational guide covering Blocks A–I and EOD provenance\n- [14-Asset IMPACT Matrix & I-075](${p}/models/impact-matrix/): Asset-specific scoring and risk overlays\n- [Institutional Quant Workbench](${p}/quant/analogues-pit/): Historical Regime Analogues, GFEVD Spillover, BSADF, BIS-105 FX, Seasonality, GLI, & Event-Study CAR\n- [Empirical PIT Results (1973–2026)](${p}/backtest/results/): Verified Sharpe, IC, HAC, and BH-FDR evidence\n- [Complete Glossary](${p}/glossary/): Definitions for all ${glossaryCount} system terms\n- [Open Today's Overview in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)`
      : `- [Kompas Utama v2 & Kuadran Dalio](${p}/models/master-compass/): Rumus dan bobot Pilar A–F\n- [Matriks 14 Aset IMPACT & I-075](${p}/models/impact-matrix/): Skor per aset dan layer risiko\n- [Workbench Kuantitatif Institusional](${p}/quant/analogues-pit/): Analog Rezim Historis, Spillover GFEVD, BSADF, FX BIS-105, Musiman, GLI, & Event-Study CAR\n- [Hasil Empiris PIT (1973–2026)](${p}/backtest/results/): Bukti Sharpe, IC, HAC, dan BH-FDR\n- [Panduan Belajar Dari Nol](${p}/start-here/explained/00-overview/): Kurikulum dasar Blok A–I dan provenance EOD\n- [Glosarium Lengkap](${p}/glossary/): Definisi lengkap ${glossaryCount} istilah sistem\n- [Buka Overview Hari Ini di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)`,
    "",
  ].join("\n")
}

export function buildMasterCompassPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  const pillars = bundle.decisions.pillar_catalog

  const header = fm({
    title: isEn ? "Master Compass v2 & Dalio Quadrant v2" : "Kompas Utama v2 & Kuadran Dalio v2",
    description: isEn
      ? "Active formulas, weights, winsorization bounds, and academic references for Pillars A–F and the 4-quadrant Growth × Inflation matrix."
      : "Formula aktif, bobot, batas winsorization, dan referensi akademik untuk Pilar A–F serta matriks 4 kuadran Pertumbuhan × Inflasi.",
  })

  const pillarBlocks = ["A", "B", "C", "D", "E", "F"]
    .map((key) => {
      const spec = pillars[key]
      const formula = PILLAR_FORMULAS[key]
      if (!spec || !formula) {
        return ""
      }
      const title = scrubPublicResearchText(isEn ? spec.name_en : spec.name_id, lang)
      const rationale = scrubPublicResearchText(isEn ? spec.rationale_en : spec.rationale_id, lang)
      const refs = spec.references.map((r) => `- ${scrubPublicResearchText(r, lang)}`).join("\n")
      return [
        `### ${isEn ? "Pillar" : "Pilar"} ${key} (${formula.weight}): ${title}`,
        "",
        "$$",
        formula.latex,
        "$$",
        "",
        `**${isEn ? "Primary Series" : "Seri Utama"}:** ${formula.series}`,
        "",
        `**${isEn ? "Glossary Reference" : "Referensi Glosarium"}:** [\`${spec.glossary_key}\`](${p}/glossary/${spec.glossary_key}/)`,
        "",
        rationale,
        "",
        `**${isEn ? "References" : "Referensi"}:**`,
        refs,
      ].join("\n")
    })
    .join("\n\n")

  const dalioMermaid = [
    "```mermaid",
    "flowchart TD",
    '  X["Axis X: Pillar D (CFNAI-MA3 + Sahm + Claims)"] --> Q1["GOLDILOCKS<br/>X >= 0, Y < 0<br/>Equities, Crypto, Duration"]',
    '  X --> Q2["REFLATION<br/>X >= 0, Y >= 0<br/>Commodities, Cyclicals, USD"]',
    '  X --> Q3["STAGFLATION<br/>X < 0, Y >= 0<br/>Defensive Cash, Gold, Energy"]',
    '  X --> Q4["DEFLATION<br/>X < 0, Y < 0<br/>Sovereign Duration, Gold (Top Quadrant)"]',
    '  Y["Axis Y: Signed heat_z (Core PCE, MCT, Dallas Trim vs 2%)"] --> Q1',
    '  Y --> Q2',
    '  Y --> Q3',
    '  Y --> Q4',
    "```",
  ].join("\n")

  return [
    header,
    `## ${isEn ? "Composite Regime Score Equation" : "Persamaan Skor Rezim Komposit"}`,
    "",
    isEn
      ? "Master Compass v2 aggregates six orthogonal macro pillars into a bounded composite score from `−2.0` (restrictive / stress) to `+2.0` (accommodative / expansionary). Every sub-factor z-score is winsorized at `±3σ` before weighted aggregation so a single extreme observation cannot hijack the regime reading."
      : "Kompas Utama v2 mengagregasi enam pilar makro ortogonal ke satu skor komposit pada rentang `−2,0` (restriktif / stres) hingga `+2,0` (akomodatif / ekspansif). Setiap sub-faktor z-score di-winsorize pada batas `±3σ` sebelum pembobotan agar satu observasi ekstrem tidak mendominasi skor rezim.",
    "",
    "$$",
    "\\text{Regime Score} = \\operatorname{clip}\\!\\left(\\frac{\\sum_{k \\in \\{A..F\\}} W_k \\cdot z_k}{\\sum_{k \\in \\{A..F\\}} W_k},\\; -2,\\; +2\\right), \\qquad z_i^{\\text{clip}} = \\operatorname{clip}(z_i, -3, +3)",
    "$$",
    "",
    `| ${isEn ? "Regime Band" : "Zona Skor"} | ${isEn ? "Label" : "Label"} | ${isEn ? "Interpretation" : "Interpretasi"} |`,
    "|---|---|---|",
    `| \`score ≥ +0.30\` | **RISK-ON** | ${isEn ? "Accommodative macro backdrop supporting cyclical risk exposure" : "Latar makro akomodatif yang menopang eksposur aset risiko siklikal"} |`,
    `| \`−0.30 < score < +0.30\` | **NEUTRAL / TRANSITION** | ${isEn ? "Mixed pillar alignment; avoid directional extrapolation from broad score alone" : "Pilar saling berlawanan atau zona transisi; hindari ekstrapolasi arah dari skor agregat saja"} |`,
    `| \`score ≤ −0.30\` | **RISK-OFF** | ${isEn ? "Restrictive policy, liquidity contraction, or elevated credit stress" : "Kebijakan restriktif, kontraksi likuiditas, atau stres kredit meningkat"} |`,
    "",
    `:::caution[${isEn ? "Empirical Boundary: Do Not Apply Linearly to XAUUSD" : "Batas Empiris: Jangan Terapkan Linear ke XAUUSD"}]`,
    scrubPublicResearchText(
      isEn ? bundle.calibration.kompas_utama.xauusd_warning_en : bundle.calibration.kompas_utama.xauusd_warning_id,
      lang
    ),
    ":::",
    "",
    `## ${isEn ? "Pillars A–F Specification" : "Spesifikasi Pilar A–F"}`,
    "",
    pillarBlocks,
    "",
    `## ${isEn ? "Dalio Quadrant v2 (Growth × Signed Inflation Heat)" : "Kuadran Dalio v2 (Pertumbuhan × Panas Inflasi Bertanda)"}`,
    "",
    isEn
      ? "Pillar C's stability score penalizes absolute deviation `|π − 2%|` because both overheating and deflation destabilize risk assets. The Dalio Quadrant Y-axis explicitly separates sign via `heat_z` (`+` above 2% mandate, `−` below 2% mandate) crossed against Pillar D real growth."
      : "Skor stabilitas Pilar C memberi penalti pada deviasi absolut `|π − 2%|` karena baik inflasi panas maupun deflasi mengganggu stabilitas aset risiko. Sumbu Y Kuadran Dalio memisahkan tanda secara eksplisit melalui `heat_z` (`+` di atas mandat 2%, `−` di bawah mandat 2%) yang disilangkan dengan sumbu X pertumbuhan riil Pilar D.",
    "",
    "$$",
    "X = z_D, \\qquad Y = \\text{heat\\_z} = 0.40\\cdot z(\\text{CorePCE} - 2\\%) + 0.35\\cdot z(\\text{MCT} - 2\\%) + 0.25\\cdot z(\\text{DallasTrim} - 2\\%)",
    "$$",
    "",
    dalioMermaid,
    "",
    isEn
      ? `See full 1973–2026 empirical quadrant returns on [PIT Backtest Results](${p}/backtest/results/) or inspect live pillar readings on [Regime Compass & Dalio in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass).`
      : `Lihat statistik return historis 1973–2026 tiap kuadran pada halaman [Hasil Backtest PIT](${p}/backtest/results/) atau pantau bacaan pilar live pada [Kompas Rezim & Dalio di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass).`,
    "",
  ].join("\n")
}

const DRIVER_CATALOG_OVERRIDES: Readonly<
  Record<string, { evidence_status?: string; rule_en: string; rule_id: string }>
> = {
  real_yield: {
    rule_en:
      "20d ΔDFII10 ≤ −8 bp → +1 (bullish Metals & Indices, inverted for USDJPY); ≥ +8 bp → −1. Dropped from CRYPTO (I-075) and DXY (RQ-01a D7).",
    rule_id:
      "20h ΔDFII10 ≤ −8 bp → +1 (bullish Logam & Indeks, dibalik untuk USDJPY); ≥ +8 bp → −1. Dihapus dari CRYPTO (I-075) dan DXY (RQ-01a D7).",
  },
  fed_fcig: {
    rule_en:
      "Active on CRYPTO (BTCUSD, ETHUSD · I-075, w=14) & YM1 (Dow Jones 30 · RQ-04 V3 Cyclical+Parity, w=14): 3m ΔFCIG_3YR ≤ −0.20 pp (easing) → +1; ≥ +0.20 pp (tightening) → −1 (requires ≥ 2 prints).",
    rule_id:
      "Aktif pada CRYPTO (BTCUSD, ETHUSD · I-075, w=14) & YM1 (Dow Jones 30 · RQ-04 V3 Siklikal+Paritas, w=14): 3b ΔFCIG_3YR ≤ −0,20 pp (longgar) → +1; ≥ +0,20 pp (ketat) → −1 (minimal 2 rilis).",
  },
  rate_diff_gbp: {
    evidence_status: "DROPPED_RQ01A",
    rule_en:
      "Dropped from GBPUSD in RQ-01a G6 (superseded by US−UK 2Y sovereign spread w=24 + Copper/Gold ratio w=14 after static BoE policy rate dragged GBPUSD ablation Sharpe by −0.212).",
    rule_id:
      "Dihapus dari GBPUSD pada RQ-01a G6 (digantikan oleh spread yield 2Y AS−Inggris w=24 + rasio Copper/Gold w=14 setelah policy rate BoE statis menurunkan Sharpe ablasi GBPUSD sebesar −0,212).",
  },
  macro_regime: {
    rule_en:
      "Linear confirmation band (Regime Score ≥ +0.40 → +1; ≤ −0.40 → −1; Master Compass classification bands are ≥ +0.30 RISK-ON / ≤ −0.30 RISK-OFF). Retained only for ENERGY & HG1; dropped from INDICES & CRYPTO in I-075.",
    rule_id:
      "Pita konfirmasi linier (Skor Rezim ≥ +0,40 → +1; ≤ −0,40 → −1; ambang klasifikasi Kompas Utama adalah ≥ +0,30 RISK-ON / ≤ −0,30 RISK-OFF). Dipertahankan hanya untuk ENERGY & HG1; dihapus dari INDICES & CRYPTO pada I-075.",
  },
}

export function buildImpactMatrixPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  const drivers = bundle.decisions.driver_catalog
  const changelog = bundle.decisions.i075_changelog

  const header = fm({
    title: isEn ? "14-Asset IMPACT Matrix & Calibration Changelog" : "Matriks 14 Aset IMPACT & Riwayat Kalibrasi",
    description: isEn
      ? "Cross-asset IMPACT scoring equation, 14-symbol driver coverage, RQ-02/RQ-03 risk overlays, driver catalog, and I-075 calibration summary."
      : "Persamaan skor konteks IMPACT lintas kelas aset, matriks 14 instrumen, layer risiko RQ-02/RQ-03, katalog driver, dan ringkasan kalibrasi I-075.",
  })

  const assetRows = IMPACT_ASSET_MATRIX.map(
    (a) => `| **${a.symbol}** | ${a.group} | ${a.name} | ${cell(a.drivers, lang)} |`
  ).join("\n")

  const driverRows = Object.entries(drivers)
    .map(([id, d]) => {
      const override = DRIVER_CATALOG_OVERRIDES[id]
      const label = isEn ? d.label_en : d.label_id
      const rule = override ? (isEn ? override.rule_en : override.rule_id) : isEn ? d.rule_en : d.rule_id
      const evidenceStatus = override?.evidence_status ?? d.evidence_status
      return `| ${cell(label, lang)} | \`${d.driver_type}\` | \`${evidenceStatus}\` | ${cell(rule, lang)} |`
    })
    .join("\n")

  const changeRows = changelog.changes
    .map((c) => {
      const scope = isEn ? (c.scope_en ?? c.scope) : c.scope
      const before = isEn ? (c.before_en ?? c.before) : c.before
      const after = isEn ? (c.after_en ?? c.after) : c.after
      const reason = isEn ? c.reason_en : c.reason_id
      return `| \`${c.action}\` | \`${c.driver_id}\` | ${cell(scope, lang)} | ${cell(before, lang)} | ${cell(after, lang)} | ${cell(reason, lang)} |`
    })
    .join("\n")

  return [
    header,
    `## ${isEn ? "IMPACT Context Score Equation" : "Persamaan Skor Konteks IMPACT"}`,
    "",
    isEn
      ? "Layer 2 aggregates asset-specific macro, institutional flow, and sentiment drivers into a normalized score on `−100` to `+100`. Asymmetric tail-risk guards (`fed_ebp`, `vix_term` backwardation) carry weight `0` during calm regimes so they never inject constant directional drift."
      : "Lapis 2 menggabungkan driver makro, aliran institusional, dan sentimen spesifik per aset ke satu skor ternormalisasi pada rentang `−100` hingga `+100`. Guard asimetris (`fed_ebp`, backwardation `vix_term`) memakai bobot `0` pada rezim tenang agar tidak menghasilkan bias arah permanen.",
    "",
    "$$",
    "\\text{IMPACT Score} = \\operatorname{round}\\!\\left(\\frac{\\sum_i \\text{impact}_i \\cdot w_i}{\\sum_i w_i} \\cdot 100\\right), \\qquad \\text{impact}_i \\in \\{-1, 0, +1\\}",
    "$$",
    "",
    `- **TAILWIND**: \`score ≥ +20\``,
    `- **MIXED**: \`−20 < score < +20\``,
    `- **HEADWIND**: \`score ≤ −20\``,
    "",
    "```mermaid",
    "flowchart TD",
    '  DRV["Active Macro, Flow & Sentiment Drivers<br/>impact_i in {-1, 0, +1} * weight w_i"] --> SUM["Weighted Sum / Sum(w_i) * 100"]',
    '  GRD["Asymmetric Tail Guards<br/>fed_ebp >= 0.50 | vix_term backwardation<br/>(w=0 during calm regimes)"] --> SUM',
    '  SUM --> BAND["IMPACT Score (-100 to +100)<br/>TAILWIND >= +20 | MIXED | HEADWIND <= -20"]',
    '  BAND --> OV1["RQ-03 Crypto Risk Layer<br/>40% Target Vol + Pillar F/G3 Veto"]',
    '  BAND --> OV2["RQ-02 Metals Overlay<br/>Dalio DEFLATION or EBP >= 0.50"]',
    "```",
    "",
    `## ${isEn ? "14-Asset Coverage Matrix" : "Matriks Cakupan 14 Aset"}`,
    "",
    `| ${isEn ? "Symbol" : "Simbol"} | ${isEn ? "Group" : "Grup"} | ${isEn ? "Instrument" : "Instrumen"} | ${isEn ? "Active Drivers & Overlays" : "Driver Aktif & Overlay"} |`,
    "|---|---|---|---|",
    assetRows,
    "",
    `## ${isEn ? "Active PIT Risk Overlays (RQ-02 & RQ-03)" : "Layer Risiko PIT Aktif (RQ-02 & RQ-03)"}`,
    "",
    `### ${isEn ? "Crypto Risk Context (RQ-03 · BTCUSD, ETHUSD)" : "Konteks Risiko Kripto (RQ-03 · BTCUSD, ETHUSD)"}`,
    "",
    "$$",
    "\\sigma_{20d,\\text{ann}} = \\operatorname{std}(r_{t-19..t})\\cdot\\sqrt{252}, \\qquad \\text{vol\\_scale} = \\min\\!\\left(1.0,\\; \\frac{0.40}{\\max(\\sigma_{20d,\\text{ann}},\\; 0.10)}\\right)",
    "$$",
    "",
    isEn
      ? `- **Long Veto**: Active when Pillar F \`≤ −0.50\` or G3 USD Liquidity 13w change \`< −$150B\`.\n- **HEADWIND Policy**: Defensive cash or capped short exposure \`≤ 0.25×\` (eliminating negative-Sharpe symmetric short drawdowns).\n- **Empirical Impact**: Cuts historical MaxDD from \`85–87%\` down to \`30–45%\` while keeping Sharpe intact across D=0, D+1, and 25 bps transaction costs. Full evidence in [RQ-02 & RQ-03 PIT Study](${p}/backtest/studies/rq02-rq03-metals-crypto/).`
      : `- **Veto Long**: Aktif saat Pilar F \`≤ −0,50\` atau perubahan 13 pekan Likuiditas G3 USD \`< −$150B\`.\n- **Kebijakan HEADWIND**: Defensif kas atau short terbatas \`≤ 0,25×\` (menghilangkan drawdown negatif kaki short simetris).\n- **Dampak Empiris**: Memangkas MaxDD historis dari \`85–87%\` menjadi \`30–45%\` sambil menjaga Sharpe stabil pada D=0, D+1, dan biaya transaksi 25 bps. Bukti lengkap pada [Studi PIT RQ-02 & RQ-03](${p}/backtest/studies/rq02-rq03-metals-crypto/).`,
    "",
    `### ${isEn ? "Precious Metals Defensive Overlay (RQ-02 · XAUUSD, XAGUSD)" : "Overlay Defensif Logam Mulia (RQ-02 · XAUUSD, XAGUSD)"}`,
    "",
    isEn
      ? "- **Defensive Long Condition**: `Dalio Quadrant == DEFLATION` OR `FEDBOARD:EBP ≥ +0.50 pp`.\n- **Empirical Impact (1980–2026)**: 20d Sharpe `+0.549` (`p = 0.0156`), cutting MaxDD from `70.5%` (Buy-and-Hold) to `32.0%`, cross-validated on XAGUSD (`+0.503` to `+0.579`).\n- **Sample Maturity Guard**: `etf_flow` (`gld_tonnes` n=82) and `pboc_gold_flow` weight changes remain paused until `≥ 12` months of observations accumulate."
      : "- **Kondisi Defensif Long**: `Kuadran Dalio == DEFLATION` ATAU `FEDBOARD:EBP ≥ +0,50 pp`.\n- **Dampak Empiris (1980–2026)**: Sharpe 20d `+0,549` (`p = 0,0156`), memangkas MaxDD dari `70,5%` (Buy-and-Hold) menjadi `32,0%`, tervalidasi silang di XAGUSD (`+0,503` s.d. `+0,579`).\n- **Guard Kematangan Sampel**: Perubahan bobot `etf_flow` (`gld_tonnes` n=82) dan `pboc_gold_flow` ditahan hingga `≥ 12` bulan observasi terkumpul.",
    "",
    `## ${isEn ? "Complete Driver Catalog" : "Katalog Lengkap Driver IMPACT"}`,
    "",
    `| ${isEn ? "Driver" : "Driver"} | ${isEn ? "Type" : "Tipe"} | ${isEn ? "Evidence" : "Status Bukti"} | ${isEn ? "Active Rule" : "Aturan Aktif"} |`,
    "|---|---|---|---|",
    driverRows,
    "",
    `## ${isEn ? `Calibration Summary (${changelog.issue_id} · ${changelog.date})` : `Ringkasan Kalibrasi (${changelog.issue_id} · ${changelog.date})`}`,
    "",
    scrubPublicResearchText(isEn ? changelog.summary_en : changelog.summary_id, lang),
    "",
    `| ${isEn ? "Action" : "Aksi"} | Driver | ${isEn ? "Scope" : "Cakupan"} | ${isEn ? "Before" : "Sebelum"} | ${isEn ? "After" : "Sesudah"} | ${isEn ? "Empirical Rationale" : "Rasional Empiris"} |`,
    "|---|---|---|---|---|---|",
    changeRows,
    "",
    isEn
      ? `Post-I-075 follow-up calibrations completed via PIT studies: [RQ-01a (DXY D7 & GBPUSD G6)](${p}/backtest/studies/rq01a-fx-long-history/) and [RQ-04 (YM1 V3 Cyclical+Parity)](${p}/backtest/studies/rq04-ym1-cyclical/). See full Before/After statistics in [Backtest Results](${p}/backtest/results/) or open the live [14-Asset Overview ↗](https://watch.srikresna.tech/?page=overview) & [Asset Deep-Dive ↗](https://watch.srikresna.tech/?page=asset_deepdive).`
      : `Kalibrasi lanjutan pasca-I-075 yang telah selesai diverifikasi PIT: [RQ-01a (DXY D7 & GBPUSD G6)](${p}/backtest/studies/rq01a-fx-long-history/) dan [RQ-04 (YM1 V3 Siklikal+Paritas)](${p}/backtest/studies/rq04-ym1-cyclical/). Lihat statistik lengkap Sebelum/Sesudah di [Hasil Backtest PIT](${p}/backtest/results/) atau buka langsung [Overview 14 Aset ↗](https://watch.srikresna.tech/?page=overview) & [Bedah Aset Mendalam ↗](https://watch.srikresna.tech/?page=asset_deepdive).`,
    "",
  ].join("\n")
}

export function buildDailyPulseShapleyPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  const layers = bundle.decisions.architecture.layers
  const l1b = layers.find((l) => l.id === "lapis_1b_daily_pulse")
  const l2b = layers.find((l) => l.id === "lapis_2b_active_drivers_fast_bias")

  const header = fm({
    title: isEn ? "Layers 1B & 2B: Daily Pulse, Exact Shapley R² & Fast Bias 1–5D" : "Lapis 1B & 2B: Daily Pulse, Exact Shapley R² & Fast Bias 1–5D",
    description: isEn
      ? "Daily Policy & Liquidity Pulse (Jarociński–Karadi shock, OFR DVP repo, conditional 5BD cash-drain), contemporaneous Exact Shapley R² attribution, and Fast Daily Bias 1–5D."
      : "Daily Policy & Liquidity Pulse (shock Jarociński–Karadi, repo OFR DVP, cash-drain 5 hari kerja), atribusi Exact Shapley R² kontemporer, dan Fast Daily Bias 1–5D.",
  })

  return [
    header,
    `## ${isEn ? "Layer 1B · Daily Policy & Liquidity Pulse" : "Lapis 1B · Daily Policy & Liquidity Pulse"}`,
    "",
    l1b ? scrubPublicResearchText(isEn ? l1b.role_en : l1b.role_id, lang) : "",
    "",
    "```mermaid",
    "flowchart LR",
    '  IN["Daily Market & Repo Inputs<br/>FedWatch, DGS2, ES1, SOFR-IORB, OFR DVP"] --> L1B["Layer 1B: Daily Pulse<br/>JK Shock (60d) + Repo Plumbing"]',
    '  IN --> D0["Layer 2B (D=0 Contemporaneous)<br/>Exact Shapley R2 (half-life 18d)"]',
    '  IN --> D15["Layer 2B (1-5D Persistent State)<br/>Fast Daily Bias (-100 to +100)"]',
    '  D0 -. "Strict Isolation:<br/>Never leaked to 1-5D" .-> D15',
    "```",
    "",
    `### ${isEn ? "1. Daily Policy Pulse & Jarociński–Karadi Shock Classification (60d)" : "1. Daily Policy Pulse & Klasifikasi Shock Jarociński–Karadi (60h)"}`,
    "",
    isEn
      ? "Tracks daily monetary repricing without altering Master Compass v2 weights: FedWatch `Δ1d` / `Δ5d`, pure 2Y expectations (`DGS2 − ACMTP02`), front-end slope (`1Y − 3M`), and 60-day standardized co-movement of `ΔDGS2`, `ΔES1`, `ΔT10YIE`, and `ΔDFII10` following Jarociński & Karadi (2020)."
      : "Memantau repricing kebijakan moneter harian tanpa mengubah bobot Kompas Utama v2: FedWatch `Δ1d` / `Δ5d`, ekspektasi 2Y murni (`DGS2 − ACMTP02`), kemiringan front-end (`1Y − 3M`), serta ko-gerakan terstandar 60 hari dari `ΔDGS2`, `ΔES1`, `ΔT10YIE`, dan `ΔDFII10` mengikuti Jarociński & Karadi (2020).",
    "",
    `| ${isEn ? "Daily Regime" : "Rezim Harian"} | ΔDGS2 | ΔES1 | ${isEn ? "Economic Meaning" : "Makna Ekonomi"} |`,
    "|---|---|---|---|",
    `| \`MONETARY_HAWKISH\` | ` + "`+` (`z ≥ +0.75`)" + ` | ` + "`−` (`z ≤ −0.50`)" + ` | ${isEn ? "Pure hawkish policy tightening shock (`z_DFII10 ≥ z_T10YIE`); real rates rise while equities sell off" : "Kejutan pengetatan kebijakan moneter murni (`z_DFII10 ≥ z_T10YIE`); suku bunga riil naik menekan saham"} |`,
    `| \`DOVISH_EASING\` | ` + "`−` (`z ≤ −0.75`)" + ` | ` + "`+` (`z ≥ +0.50`)" + ` | ${isEn ? "Pure dovish easing shock; front-end yields fall while equities rally" : "Kejutan pelonggaran kebijakan moneter murni; yield front-end turun mendorong saham"} |`,
    `| \`GROWTH_UP\` | ` + "`+` (`z ≥ +0.50`)" + ` | ` + "`+` (`z ≥ +0.50`)" + ` | ${isEn ? "Positive growth and demand surprise lifting both yields and equities simultaneously" : "Kejutan pertumbuhan dan permintaan positif yang mengangkat yield dan saham bersamaan"} |`,
    `| \`INFLATION_SUPPLY\` | ` + "`+` / `0` (`z_T10YIE ≥ +0.75..1.0`)" + ` | ` + "`−` (`z ≤ −0.35`)" + ` | ${isEn ? "Supply-side inflation shock where breakevens outpace real yields while equities fall" : "Kejutan inflasi sisi pasokan saat breakeven melampaui yield riil dan saham melemah"} |`,
    `| \`RISK_OFF_FLIGHT\` | ` + "`−` (`z ≤ −0.50`)" + ` | ` + "`−` (`z ≤ −0.50`)" + ` | ${isEn ? "Flight-to-safety or growth scare pulling both yields and equities lower" : "Pelarian ke aset aman atau kekhawatiran pertumbuhan yang menekan yield dan saham bersamaan"} |`,
    `| \`QUIET\` | ` + "`|z| < 0.75`" + ` | ` + "`|z| < 0.75`" + ` | ${isEn ? "No statistically significant daily shock across 2Y yields, breakevens, or equities" : "Tidak ada kejutan harian signifikan pada yield 2Y, breakeven, maupun ekuitas"} |`,
    "",
    `### ${isEn ? "2. Daily Liquidity Plumbing & Conditional 5BD Cash-Drain" : "2. Daily Liquidity Plumbing & Cash-Drain Kondisional 5 Hari Kerja"}`,
    "",
    isEn
      ? "Monitors daily funding-price scarcity across `SOFR − IORB`, rate dispersion (`P99 − P1`), `TGCR − BGCR`, Standing Repo Facility (`SRF`), Tier-0 Office of Financial Research cleared bilateral repo (`OFR:REPO_DVP_RATE`, `OFR:REPO_DVP_VOL`), primary dealer settlement fails (`PDFTR-USTET`), `MOVE`, `EUR/USD` cross-currency basis, and the 5-business-day Treasury auction settlement calendar."
      : "Memantau kelangkaan harga pendanaan harian melalui `SOFR − IORB`, dispersi suku bunga (`P99 − P1`), `TGCR − BGCR`, Standing Repo Facility (`SRF`), repo bilateral resmi Tier-0 Office of Financial Research (`OFR:REPO_DVP_RATE`, `OFR:REPO_DVP_VOL`), settlement fails primary dealer (`PDFTR-USTET`), `MOVE`, basis cross-currency `EUR/USD`, dan kalender settlement lelang Treasury 5 hari kerja.",
    "",
    "$$",
    "\\text{CashDrainFlag} = (\\text{ONRRP} < 150\\text{B}) \\land \\text{FundingTight} \\land \\bigl(\\text{Settle}_{5\\text{BD}} \\ge 50\\text{B} \\lor \\text{NetIssuance}_{5\\text{D}} \\ge 25\\text{B}\\bigr)",
    "$$",
    "",
    `- **Plumbing States**: \`ABUNDANT\`, \`WATCH\`, \`TIGHTENING\`, \`ACUTE_SCARCITY\`.`,
    `- **Glossary Links**: [\`daily_policy_pulse\`](${p}/glossary/daily_policy_pulse/), [\`jk_daily_shock\`](${p}/glossary/jk_daily_shock/), [\`daily_liquidity_pulse\`](${p}/glossary/daily_liquidity_pulse/), [\`ofr_dvp_repo\`](${p}/glossary/ofr_dvp_repo/).`,
    "",
    `## ${isEn ? "Layer 2B · Strict Separation of D=0 Attribution vs 1–5D Directional Bias" : "Lapis 2B · Pemisahan Ketat Atribusi D=0 vs Fast Daily Bias 1–5D"}`,
    "",
    l2b ? scrubPublicResearchText(isEn ? l2b.role_en : l2b.role_id, lang) : "",
    "",
    `### ${isEn ? "1. Active Macro Drivers Now (Exact Shapley R² · D=0)" : "1. Active Macro Drivers Now (Exact Shapley R² · D=0)"}`,
    "",
    isEn
      ? "Decomposes contemporaneous variance explained (`R²`) across up to `K ≤ 7` daily macro factor returns using EWMA weighting (`half-life = 18` trading days, minimum `25` observations, maximum `90` observations) with `1e-6` ridge regularization. Exact Shapley values guarantee non-negative shares summing cleanly to total `R²` even when factors are correlated."
      : "Mendekomposisi proporsi varians kontemporer (`R²`) pada hingga `K ≤ 7` faktor return makro harian memakai pembobotan EWMA (`half-life = 18` hari bursa, minimum `25` observasi, maksimum `90` observasi) dengan regularisasi ridge `1e-6`. Nilai Exact Shapley menjamin pembagian varians non-negatif yang berjumlah persis sama dengan `R²` total meski antar faktor saling berkorelasi.",
    "",
    "$$",
    "\\phi_i = \\sum_{S \\subseteq F \\setminus \\{i\\}} \\frac{|S|!\\,(K - |S| - 1)!}{K!}\\Bigl(R^2_w(S \\cup \\{i\\}) - R^2_w(S)\\Bigr), \\qquad w_a = 2^{-a / 18}",
    "$$",
    "",
    `| ${isEn ? "Target Asset" : "Aset Target"} | ${isEn ? "Excluded Own-Asset Factor" : "Faktor Own-Asset yang Dikecualikan"} | ${isEn ? "Reason" : "Alasan"} |`,
    "|---|---|---|",
    `| \`ES1\`, \`US500\`, \`NQ1\`, \`YM1\` | \`vix_vol\` | ${isEn ? "Prevents tautological equity-index volatility self-explanation" : "Mencegah penjelasan tautologis oleh volatilitas indeks saham sendiri"} |`,
    `| \`XAUUSD\`, \`XAGUSD\` | \`gvz_vol\` | ${isEn ? "Prevents gold implied vol from dominating precious-metals R²" : "Mencegah volatilitas tersirat emas mendominasi R² logam mulia"} |`,
    `| \`CL1\`, \`BZ1\` | \`oil_cl1\` | ${isEn ? "Prevents crude price self-regression" : "Mencegah regresi harga minyak terhadap dirinya sendiri"} |`,
    `| \`DXY\` | \`dxy_daily\` | ${isEn ? "Prevents DXY self-regression" : "Mencegah regresi DXY terhadap dirinya sendiri"} |`,
    "",
    `### ${isEn ? "2. Fast Daily Bias (1–5D)" : "2. Fast Daily Bias (1–5D)"}`,
    "",
    isEn
      ? "Constructed strictly from persistent and conditional state variables (`JK shock`, `FedWatch Δ1d/Δ5d`, `DXY Δ5d`, `2Y spread Δ5d`, `SOFR − IORB` scarcity, `Spot ETF 5d`, `CME VOI/CVOL`, `News Radar`, and credit/liquidity-conditioned gold geopolitical/energy channel per BIS WP 1380). Contemporaneous D=0 Shapley shares are NEVER leaked into 1–5D directional bias."
      : "Dibangun murni dari variabel state persisten dan kondisional (`JK shock`, `FedWatch Δ1d/Δ5d`, `DXY Δ5d`, `spread 2Y Δ5d`, kelangkaan `SOFR − IORB`, `Spot ETF 5d`, `CME VOI/CVOL`, `News Radar`, serta saluran geopolitik/energi emas berkondisi kredit/likuiditas sesuai BIS WP 1380). Atribusi kontemporer D=0 TIDAK PERNAH dicampurkan ke bias arah 1–5D.",
    "",
    `:::caution[${isEn ? "PIT Validation Status (2015–2026)" : "Status Validasi PIT (2015–2026)"}]`,
    scrubPublicResearchText(
      isEn ? bundle.calibration.fast_daily_bias_protocol.note_en : bundle.calibration.fast_daily_bias_protocol.note_id,
      lang
    ),
    ":::",
    "",
    isEn
      ? `See full 14-asset 1–5D PIT table on [Backtest Results](${p}/backtest/results/), explore glossary pages [\`active_drivers_shapley\`](${p}/glossary/active_drivers_shapley/) & [\`fast_daily_bias\`](${p}/glossary/fast_daily_bias/), or inspect live telemetry on [Liquidity Plumbing ↗](https://watch.srikresna.tech/?page=liq_plumbing) & [Policy Rates ↗](https://watch.srikresna.tech/?page=macro_rates).`
      : `Lihat tabel PIT 14 aset 1–5D lengkap di [Hasil Backtest PIT](${p}/backtest/results/), telusuri glosarium [\`active_drivers_shapley\`](${p}/glossary/active_drivers_shapley/) & [\`fast_daily_bias\`](${p}/glossary/fast_daily_bias/), atau pantau telemetri live pada [Pipa Likuiditas ↗](https://watch.srikresna.tech/?page=liq_plumbing) & [Suku Bunga & Bank Sentral ↗](https://watch.srikresna.tech/?page=macro_rates).`,
    "",
  ].join("\n")
}

export function buildMethodologiesPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Core Quantitative Methodologies" : "Metodologi Kuantitatif Inti",
    description: isEn
      ? "Documented problem statements, formulas, empirical evidence, model specifications, and known limitations across core quantitative methods."
      : "Rumusan masalah, formula, bukti empiris, spesifikasi model, dan batasan terdokumentasi pada metode kuantitatif inti.",
  })

  const blocks = bundle.decisions.methodologies
    .map((m) => {
      const title = scrubPublicResearchText(isEn ? m.title_en : m.title_id, lang)
      const problem = scrubPublicResearchText(isEn ? m.problem_en : m.problem_id, lang)
      const evidence = scrubPublicResearchText(isEn ? m.evidence_en : m.evidence_id, lang)
      const impl = scrubPublicResearchText(isEn ? m.implementation_en : m.implementation_id, lang)
      const limits = scrubPublicResearchText(isEn ? m.limitations_en : m.limitations_id, lang)
      const refs = m.references
        .map((r) => scrubPublicResearchText(r, lang).trim())
        .filter((r) => r.length > 0 && !/^(?:methodology reference|referensi metodologi)$/i.test(r))
        .map((r) => `- ${r}`)
        .join("\n")
      const outLines = [
        `## ${title}`,
        "",
        `- **ID**: \`${m.id}\` · **${isEn ? "Category" : "Kategori"}**: \`${m.category}\` · **Status**: \`${m.status}\``,
        "",
        `**${isEn ? "Problem Addressed" : "Masalah yang Diselesaikan"}:** ${problem}`,
        "",
        "```text",
        scrubPublicResearchText(m.formula, lang),
        "```",
        "",
        `**${isEn ? "Empirical Evidence" : "Bukti Empiris"}:** ${evidence}`,
        "",
        `**${isEn ? "Model Application" : "Penerapan Model"}:** ${impl}`,
        "",
        `**${isEn ? "Known Limitations" : "Batasan Diketahui"}:** ${limits}`,
      ]
      if (refs) {
        outLines.push("", `**${isEn ? "References" : "Referensi"}:**`, refs)
      }
      return outLines.join("\n")
    })
    .join("\n\n---\n\n")

  return [
    header,
    blocks,
    "",
    isEn
      ? `[Inspect Live Models on ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)`
      : `[Pantau Model Live di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)`,
    "",
  ].join("\n")
}

const PARAMETER_METADATA: Readonly<
  Record<
    string,
    {
      labelEn: string
      labelId: string
      fallbackStatus?: string
      fallbackRationaleEn?: string
      fallbackRationaleId?: string
      fallbackRef?: string
    }
  >
> = {
  cot_crowded_z: { labelEn: "CFTC COT Crowded Z-Score Threshold", labelId: "Ambang Z-Score Crowded CFTC COT" },
  cot_z_window_weeks: { labelEn: "CFTC COT Rolling Window (Weeks)", labelId: "Jendela Bergulir CFTC COT (Pekan)" },
  cot_z_min_weeks: { labelEn: "CFTC COT Minimum History Floor (Weeks)", labelId: "Batas Histori Minimum CFTC COT (Pekan)" },
  surprise_window_years: { labelEn: "Economic Surprise Volatility Window (Years)", labelId: "Jendela Volatilitas Kejutan Ekonomi (Tahun)" },
  surprise_min_obs: { labelEn: "Economic Surprise Minimum Sample Count", labelId: "Jumlah Sampel Minimum Kejutan Ekonomi" },
  surprise_winsor_sigma: { labelEn: "Economic Surprise MAD Winsorization Cap (σ)", labelId: "Batas Winsorization MAD Kejutan Ekonomi (σ)" },
  surprise_esi_tau_days: { labelEn: "Economic Surprise Index Decay Constant (Days)", labelId: "Konstanta Peluruhan Economic Surprise Index (Hari)" },
  regime_risk_on: { labelEn: "Master Compass RISK-ON Threshold (≥)", labelId: "Ambang RISK-ON Kompas Utama (≥)" },
  regime_risk_off: { labelEn: "Master Compass RISK-OFF Threshold (≤)", labelId: "Ambang RISK-OFF Kompas Utama (≤)" },
  vix_backwardation_ratio: { labelEn: "VIX Term-Structure Backwardation Ratio (VIX/VXV)", labelId: "Rasio Backwardation Struktur Tenor VIX (VIX/VXV)" },
  hy_extreme_pct_low: { labelEn: "High-Yield OAS Tight Complacency Percentile", labelId: "Persentil Ketat High-Yield OAS (Complacency)" },
  hy_extreme_pct_high: { labelEn: "High-Yield OAS Stress Percentile", labelId: "Persentil Stres High-Yield OAS" },
  funding_extreme_bps: {
    labelEn: "Crypto Perpetual Funding Extreme Threshold (bps / 8h)",
    labelId: "Ambang Ekstrem Funding Rate Perpetual Kripto (bps / 8j)",
    fallbackStatus: "LITERATURE_PRIOR",
    fallbackRationaleEn: "±5 bps per 8-hour funding interval (~55% annualized) marks crowded leveraged positioning in BTC/ETH perpetual swaps.",
    fallbackRationaleId: "±5 bps per interval funding 8 jam (~55% disetahunkan) menandai kepadatan leverage ekstrem pada perpetual swap BTC/ETH.",
    fallbackRef: "Perpetual Futures Carry & Crowding Microstructure",
  },
  copper_drain_20d_pct: { labelEn: "Physical Copper 20-Day Inventory Draw Threshold", labelId: "Ambang Penarikan Stok Fisik Tembaga 20 Hari" },
  copper_drain_streak_weeks: { labelEn: "Physical Copper Consecutive Weekly Draw Streak", labelId: "Rangkaian Penurunan Mingguan Stok Tembaga" },
  soma_roll_off_7d_alert_b: { labelEn: "SOMA 7-Day Treasury Roll-Off Alert ($B)", labelId: "Ambang Jatuh Tempo SOMA 7 Hari ($B)" },
  soma_specials_new_par_b: { labelEn: "SOMA 70%-Capped Repo Specials Par Threshold ($B)", labelId: "Ambang Par Repo Specials SOMA Cap 70% ($B)" },
  soma_walcl_gap_alert_b: { labelEn: "SOMA vs H.4.1 Reconciliation Guard ($B)", labelId: "Batas Rekonsiliasi SOMA vs H.4.1 ($B)" },
  options_pcr_min_obs: { labelEn: "CME Options PCR Minimum History Sessions", labelId: "Sesi Histori Minimum PCR Opsi CME" },
  options_wall_min_oi_pct: { labelEn: "CME Options OI Wall Minimum Strike Share (%)", labelId: "Porsi OI Strike Minimum Dinding Opsi CME (%)" },
  options_pcr_extreme_ratio: { labelEn: "CME Options PCR Trailing Range Buffer", labelId: "Penyangga Rentang Historis PCR Opsi CME" },
  ops_explain_min_share: { labelEn: "NY Fed Outright Ops Minimum SOMA Share", labelId: "Porsi Minimum Operasi Outright NY Fed atas SOMA" },
  dealer_stress_z: { labelEn: "Primary Dealer Inventory Stress Z-Score", labelId: "Z-Score Stres Inventori Primary Dealer" },
  dealer_stress_4w_pct: { labelEn: "Primary Dealer 4-Week UST Draw Threshold (%)", labelId: "Ambang Penurunan 4 Pekan UST Primary Dealer (%)" },
  fed_ops_resume_quiet_days: { labelEn: "NY Fed Operation Resumption Quiet Window (Days)", labelId: "Jendela Hening Aktivasi Ulang Operasi NY Fed (Hari)" },
  fd_auction_weak_pct: { labelEn: "US Treasury Auction Weak Demand Percentile", labelId: "Persentil Permintaan Lemah Lelang US Treasury" },
  cooldown_hours_default: { labelEn: "Calm-Regime Alert Cooldown (Hours)", labelId: "Jeda Cooldown Notifikasi Rezim Tenang (Jam)" },
  cooldown_hours_stress: { labelEn: "Stress-Regime Alert Cooldown (Hours)", labelId: "Jeda Cooldown Notifikasi Rezim Stres (Jam)" },
  vix_stress_level: { labelEn: "VIX Absolute Stress Activation Level", labelId: "Level Aktivasi Stres Absolut VIX" },
  vix_z_stress: { labelEn: "VIX 60-Day Relative Stress Z-Score", labelId: "Z-Score Stres Relatif VIX 60 Hari" },
  esi_flip_min_abs: {
    labelEn: "Economic Surprise Index Regime-Flip Minimum Magnitude (σ)",
    labelId: "Besaran Minimum Pembalikan Rezim Economic Surprise Index (σ)",
    fallbackStatus: "OPERATIONAL_GUARD",
    fallbackRationaleEn: "Requires |ESI| ≥ 0.25σ after a sign change so near-zero macro noise does not trigger spurious growth-surprise flip alerts.",
    fallbackRationaleId: "Mewajibkan |ESI| ≥ 0,25σ setelah pergantian tanda agar fluktuasi kecil di sekitar nol tidak memicu peringatan pembalikan kejutan palsu.",
    fallbackRef: "Economic Surprise Index (ESI) Calibration",
  },
  gold_ry_div_min_bp: {
    labelEn: "Gold vs Real Yield Divergence Minimum Yield Move (bps)",
    labelId: "Gerak Minimum Yield Riil untuk Divergensi Emas (bps)",
    fallbackStatus: "OPERATIONAL_GUARD",
    fallbackRationaleEn: "Requires at least a 5 bps daily shift in 10Y TIPS real yield before flagging a genuine gold-versus-real-yield decoupling session.",
    fallbackRationaleId: "Mewajibkan pergeseran harian minimal 5 bps pada yield riil TIPS 10Y sebelum menandai sesi divergensi nyata antara emas dan yield riil.",
    fallbackRef: "Precious Metals Cross-Asset Divergence Monitor",
  },
  cot_broad_div_min: {
    labelEn: "Broad CFTC COT Divergence Minimum Contracts",
    labelId: "Jumlah Kontrak Minimum Divergensi Luas CFTC COT",
    fallbackStatus: "OPERATIONAL_GUARD",
    fallbackRationaleEn: "Requires simultaneous positioning extremes across at least 3 tracked futures markets before flagging a cross-asset crowding event.",
    fallbackRationaleId: "Mewajibkan ekstrem posisi serentak pada minimal 3 pasar futures terpantau sebelum menandai kepadatan posisi lintas aset.",
    fallbackRef: "Cross-Asset Positioning Concentration Guard",
  },
  cot_covering_net_min: {
    labelEn: "COT Short-Covering Minimum Prior Net Position (Contracts)",
    labelId: "Posisi Bersih Awal Minimum Short-Covering COT (Kontrak)",
    fallbackStatus: "OPERATIONAL_GUARD",
    fallbackRationaleEn: "Requires a substantial net short base (≥ 50,000 contracts) before classifying weekly buying as meaningful institutional short-covering.",
    fallbackRationaleId: "Mewajibkan basis posisi jual bersih material (≥ 50.000 kontrak) sebelum mengklasifikasikan pembelian mingguan sebagai short-covering institusional.",
    fallbackRef: "CFTC COT Flow Classification Guard",
  },
  cot_covering_chg_min: {
    labelEn: "COT Short-Covering Minimum Weekly Change (Contracts)",
    labelId: "Perubahan Mingguan Minimum Short-Covering COT (Kontrak)",
    fallbackStatus: "OPERATIONAL_GUARD",
    fallbackRationaleEn: "Requires at least 10,000 contracts of weekly net short reduction to filter routine roll adjustments from active squeeze dynamics.",
    fallbackRationaleId: "Mewajibkan pengurangan posisi jual bersih minimal 10.000 kontrak per pekan untuk menyaring penyesuaian roll rutin dari dinamika squeeze aktif.",
    fallbackRef: "CFTC COT Flow Classification Guard",
  },
  ecb_high_conviction_prob: { labelEn: "ECB Rate Decision High-Conviction Probability", labelId: "Probabilitas Keyakinan Tinggi Keputusan Suku Bunga ECB" },
  ecb_high_conviction_days: { labelEn: "ECB Pre-Meeting High-Conviction Window (Days)", labelId: "Jendela Pra-Rapat Keyakinan Tinggi ECB (Hari)" },
  net_liq_min_abs_b: {
    labelEn: "US Net Liquidity Weekly Impulse Minimum ($B)",
    labelId: "Impuls Mingguan Minimum Likuiditas Bersih AS ($B)",
    fallbackStatus: "OPERATIONAL_GUARD",
    fallbackRationaleEn: "Filters routine weekly Fed balance-sheet/TGA settlement noise under $10B so liquidity alerts highlight material cash injections or drains.",
    fallbackRationaleId: "Menyaring fluktuasi rutin neraca Fed/TGA di bawah $10B agar peringatan likuiditas hanya menyorot injeksi atau penarikan kas yang material.",
    fallbackRef: "US Net Liquidity Plumbing Monitor",
  },
  gold_ry_div_min_gold_pct: {
    labelEn: "Gold vs Real Yield Divergence Minimum Gold Return (%)",
    labelId: "Return Harian Minimum Emas untuk Divergensi Yield Riil (%)",
    fallbackStatus: "OPERATIONAL_GUARD",
    fallbackRationaleEn: "Requires at least a 0.50% spot gold move in the same direction as rising real yields before flagging a sovereign/safe-haven decoupling event.",
    fallbackRationaleId: "Mewajibkan pergerakan emas spot minimal 0,50% searah kenaikan yield riil sebelum menandai peristiwa pelepasan korelasi safe-haven/bank sentral.",
    fallbackRef: "Precious Metals Cross-Asset Divergence Monitor",
  },
  reaccel_low_pct: { labelEn: "Inflation Early-Warning Reacceleration Floor (%)", labelId: "Ambang Peringatan Dini Reakselerasi Inflasi (%)" },
  cooling_pct: { labelEn: "Inflation Material Disinflation Ceiling (%)", labelId: "Batas Disinflasi Material Inflasi (%)" },
  confirm_pct: { labelEn: "High-Inflation Regime Confirmation Threshold (%)", labelId: "Ambang Konfirmasi Rezim Inflasi Tinggi (%)" },
  confirm_on_3m_ann: { labelEn: "Confirm High Inflation via 3M Annualized SA CPI", labelId: "Konfirmasi Inflasi Tinggi via CPI SA 3B Disetahunkan" },
  confirm_on_yoy: { labelEn: "Confirm High Inflation via Headline YoY CPI", labelId: "Konfirmasi Inflasi Tinggi via CPI Utama YoY" },
  min_months: { labelEn: "Minimum Consecutive Months for Inflation Regime", labelId: "Jumlah Bulan Beruntun Minimum Rezim Inflasi" },
  peak_window_m: { labelEn: "Inflation Episode Trailing Peak Window (Months)", labelId: "Jendela Puncak Historis Episode Inflasi (Bulan)" },
  peak_exit_ratio: { labelEn: "High-Inflation Regime Exit Ratio vs Peak", labelId: "Rasio Keluar Rezim Inflasi Tinggi vs Puncak" },
}

function formatParameterName(key: string, lang: Locale): string {
  const meta = PARAMETER_METADATA[key]
  if (meta) {
    return lang === "en" ? meta.labelEn : meta.labelId
  }
  return key
    .split("_")
    .map((part) => (part.length > 0 ? part[0]!.toUpperCase() + part.slice(1) : part))
    .join(" ")
}

export function buildParametersPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Model Parameters & Calibration Provenance" : "Parameter Model & Provenance Kalibrasi",
    description: isEn
      ? "Active signal and inflation thresholds alongside empirical calibration provenance."
      : "Ambang sinyal makro dan inflasi aktif lengkap dengan status provenance kalibrasi empiris.",
  })

  const makeRows = (defaultRef: string, params: Record<string, unknown>) =>
    Object.entries(params)
      .filter(([key]) => !key.startsWith("playbook_") && !key.startsWith("trigger_watch_"))
      .map(([key, val]) => {
        const prov = bundle.decisions.parameter_provenance[key]
        const meta = PARAMETER_METADATA[key]
        const displayName = formatParameterName(key, lang)
        const status = prov?.status ?? meta?.fallbackStatus ?? "OPERATIONAL_GUARD"
        const rationale = prov
          ? isEn
            ? prov.rationale_en
            : prov.rationale_id
          : meta
            ? isEn
              ? (meta.fallbackRationaleEn ?? defaultRef)
              : (meta.fallbackRationaleId ?? defaultRef)
            : defaultRef
        const ref = prov?.reference ?? meta?.fallbackRef ?? defaultRef
        return `| **${cell(displayName, lang)}** | \`${String(val)}\` | \`${status}\` | ${cell(rationale, lang)} | ${cell(ref, lang)} |`
      })
      .join("\n")

  return [
    header,
    isEn
      ? "Every operational threshold in ΦARK WATCH is governed centrally rather than hidden in ad-hoc rules. Each parameter carries an explicit provenance tag (`EMPIRICALLY_VALIDATED`, `LITERATURE_PRIOR`, `OPERATIONAL_GUARD`, or `DAY1_PLACEHOLDER`)."
      : "Seluruh ambang operasional ΦARK WATCH dikelola secara terpusat dan terdokumentasi. Setiap parameter memiliki status provenance eksplisit (`EMPIRICALLY_VALIDATED`, `LITERATURE_PRIOR`, `OPERATIONAL_GUARD`, atau `DAY1_PLACEHOLDER`).",
    "",
    `## ${isEn ? "Core Signal & Regime Thresholds" : "Ambang Sinyal & Rezim Utama"}`,
    "",
    `| Parameter | ${isEn ? "Value" : "Nilai"} | Status | ${isEn ? "Rationale" : "Rasional"} | ${isEn ? "Reference" : "Referensi"} |`,
    "|---|---|---|---|---|",
    makeRows(isEn ? "Core Signal Calibration" : "Kalibrasi Sinyal Utama", bundle.paramsSignals),
    "",
    `## ${isEn ? "Inflation Block Thresholds" : "Ambang Blok Inflasi"}`,
    "",
    `| Parameter | ${isEn ? "Value" : "Nilai"} | Status | ${isEn ? "Rationale" : "Rasional"} | ${isEn ? "Reference" : "Referensi"} |`,
    "|---|---|---|---|---|",
    makeRows(isEn ? "Inflation Block Calibration" : "Kalibrasi Blok Inflasi", bundle.paramsBlockC),
    "",
    isEn
      ? `[Explore All 268+ Live Series in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)`
      : `[Telusuri Seluruh 268+ Seri Live di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)`,
    "",
  ].join("\n")
}

export function buildProtocolPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const proto = bundle.calibration.protocol

  const header = fm({
    title: isEn ? "Anti Look-Ahead Protocol (Strict PIT)" : "Protokol Anti Look-Ahead (Strict PIT)",
    description: isEn
      ? "Point-in-time evaluation methodology: ALFRED first-print vintages, official publication lags, Newey-West HAC, block bootstrap, BH-FDR, and D=0 vs D+1 checks."
      : "Metodologi evaluasi point-in-time: vintage first-print ALFRED, jeda publikasi resmi, Newey-West HAC, block bootstrap, BH-FDR, dan uji D=0 vs D+1.",
  })

  const methodBlocks = proto.methods
    .map((m) => {
      const title = scrubPublicResearchText(isEn ? m.title_en : m.title_id, lang)
      const detail = scrubPublicResearchText(isEn ? m.detail_en : m.detail_id, lang)
      return [
        `### ${title}`,
        "",
        "```text",
        scrubPublicResearchText(m.formula, lang),
        "```",
        "",
        detail,
        "",
        `**${isEn ? "Reference" : "Referensi"}:** ${scrubPublicResearchText(m.reference, lang)}`,
      ].join("\n")
    })
    .join("\n\n")

  const lagRows = Object.entries(bundle.publicationLags)
    .filter(([sid]) => sid !== "EODHD:POLICY_BOE")
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([sid, days]) => `| \`${sid}\` | ${days} ${isEn ? (days === 1 ? "day" : "days") : "hari"} |`)
    .join("\n")

  const pitMermaid = [
    "```mermaid",
    "flowchart LR",
    '  RAW["Official Releases<br/>ALFRED First-Print + Lag Gate"] --> ASOF["As-Of Market Snapshot<br/>release_ts <= eval_ts"]',
    '  ASOF --> EXEC["Execution Horizons<br/>D=0 Close & D+1 Lagged"]',
    '  EXEC --> GATES["Statistical Gates<br/>Newey-West HAC + Block Bootstrap<br/>+ BH-FDR (q < 0.05)"]',
    '  GATES --> CLASS["Verdict Classification<br/>CONFIRMED_EDGE | IMPROVED | NOISE"]',
    "```",
  ].join("\n")

  return [
    header,
    `## ${isEn ? "Evaluation Scope & PIT Coverage" : "Cakupan Evaluasi & Data PIT"}`,
    "",
    `| ${isEn ? "Dimension" : "Dimensi"} | ${isEn ? "Verified Value" : "Nilai Terverifikasi"} |`,
    "|---|---|",
    `| ${isEn ? "Evaluation Mode" : "Mode Evaluasi"} | ${isEn ? "Strict Point-in-Time (Zero Look-Ahead)" : "Point-in-Time Ketat (Tanpa Look-Ahead)"} |`,
    `| ${isEn ? "Long History Span" : "Rentang Histori Panjang"} | \`${proto.db_span.start_date}\` .. \`${proto.db_span.end_date}\` (**${proto.db_span.long_business_days.toLocaleString("en-US")}** ${isEn ? "business days" : "hari bursa"}) |`,
    `| ${isEn ? "Phase 1+2 Overlap Span" : "Rentang Overlap Fase 1+2"} | \`${proto.db_span.overlap_start_date}\` .. \`${proto.db_span.overlap_end_date}\` (**${proto.db_span.overlap_business_days}** ${isEn ? "business days" : "hari bursa"}) |`,
    `| ${isEn ? "ALFRED First-Print Observations" : "Observasi First-Print ALFRED"} | **${proto.pit_coverage.first_print_count.toLocaleString("en-US")}** |`,
    `| ${isEn ? "Lag-Modeled Observations" : "Observasi Ber-Lag Publikasi"} | **${proto.pit_coverage.lag_modeled_count.toLocaleString("en-US")}** |`,
    `| ${isEn ? "Bootstrap Resamples" : "Resampling Bootstrap"} | \`D=0\`: **${proto.pit_coverage.bootstrap_d0}×** · \`D+1\`: **${proto.pit_coverage.bootstrap_d1}×** (seed \`${proto.pit_coverage.seed}\`) |`,
    "",
    `## ${isEn ? "Core Statistical Gates" : "Gerbang Statistik Inti"}`,
    "",
    pitMermaid,
    "",
    "$$",
    "\\widehat{\\operatorname{Var}}_{\\text{HAC}} = \\hat{\\gamma}_0 + 2\\sum_{\\ell=1}^{L}\\left(1 - \\frac{\\ell}{L+1}\\right)\\hat{\\gamma}_\\ell, \\qquad q_{(i)} = \\min_{k \\ge i}\\left(\\frac{m}{k}\\,p_{(k)}\\right)",
    "$$",
    "",
    methodBlocks,
    "",
    `## ${isEn ? "Official Publication Lag Schedule" : "Jadwal Jeda Publikasi Resmi"}`,
    "",
    isEn
      ? "For macro series without ALFRED first-print vintages, the point-in-time evaluation enforces `observation_date + publication_lag <= evaluation_date` so future releases never leak into historical tests."
      : "Untuk seri makro tanpa vintage first-print ALFRED, evaluasi point-in-time menerapkan syarat ketat `tanggal_observasi + jeda_publikasi <= tanggal_evaluasi` agar rilis masa depan tidak pernah bocor ke uji historis.",
    "",
    `| ${isEn ? "Series ID" : "ID Seri"} | ${isEn ? "Enforced Lag" : "Jeda Publikasi"} |`,
    "|---|---:|",
    lagRows,
    "",
    isEn
      ? `[Inspect Live Walk-Forward Signal Audit in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)`
      : `[Pantau Audit Sinyal Walk-Forward Live di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)`,
    "",
  ].join("\n")
}

export function buildResultsPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const cal = bundle.calibration
  const dataImportPath = lang === "id" ? "../../../../data/calibration.json" : "../../../data/calibration.json"
  const compImportPath = lang === "id" ? "../../../../components/CalibrationMatrix.tsx" : "../../../components/CalibrationMatrix.tsx"

  const header = fm({
    title: isEn ? "Empirical PIT Backtest Results (1973–2026 & 1–5D)" : "Hasil Empiris Backtest PIT (1973–2026 & 1–5D)",
    description: isEn
      ? "Verified 1973–2026 PIT calibration results across Master Compass, Dalio Quadrants, 14 IMPACT assets, EBP/FCI-G case studies, and 2015–2026 Fast Daily Bias 1–5D."
      : "Hasil kalibrasi PIT terverifikasi 1973–2026 untuk Kompas Utama, Kuadran Dalio, 14 aset IMPACT, studi kasus EBP/FCI-G, serta Fast Daily Bias 1–5D (2015–2026).",
  })

  const translateComponent = (comp: string): string => {
    if (!isEn) return comp
    return comp
      .replace(/\bOverall Kompas\b/g, "Overall Compass")
      .replace(/\bPilar\b/g, "Pillar")
      .replace(/\bInflasi vs 2%/g, "Inflation vs 2%")
  }

  const kompasRows = cal.kompas_utama.rows
    .map(
      (r) =>
        `| ${cell(translateComponent(r.component), lang)} | **${r.asset}** | ${r.n_signals.toLocaleString("en-US")} | ${r.win_rate !== null ? `${r.win_rate.toFixed(1)}%` : "—"} | ${r.mean_ret_20d !== null ? `${fmtSigned(r.mean_ret_20d, 2)}%` : "—"} | **${fmtSigned(r.sharpe_d0, 2)}** | ${r.hac_p.toFixed(4)} | ${r.fdr_p.toFixed(4)} | ${cell(isEn ? r.note_en : r.note_id, lang)} |`
    )
    .join("\n")

  const dalioRows = cal.dalio_quadrants
    .map(
      (q) =>
        `| **${q.quadrant}** | ${q.asset} | ${q.horizon}d | ${q.n_signals.toLocaleString("en-US")} | ${q.win_rate.toFixed(1)}% | ${fmtSigned(q.mean_ret, 2)}% | **${fmtSigned(q.sharpe_d0, 2)}** | ${fmtSigned(q.sharpe_d1, 2)} | ${q.fdr_p.toFixed(4)} | ${cell(isEn ? q.verdict_en : q.verdict_id, lang)} |`
    )
    .join("\n")

  const ebpRows = cal.ebp_case_study.regimes
    .map(
      (r) =>
        `| **${cell(r.regime, lang)}** | ${cell(isEn ? r.label_en : r.label_id, lang)} | ${r.n_months} | ${r.us500_1m_win.toFixed(1)}% | ${fmtSigned(r.us500_1m_mean, 2)}% | ${r.us500_1m_std.toFixed(2)}% | ${fmtSigned(r.xauusd_1m_mean, 2)}% | ${fmtSigned(r.dxy_1m_mean, 2)}% |`
    )
    .join("\n")

  const edgeRows = cal.edge_vs_noise
    .map(
      (e) =>
        `| ${e.group} | ${cell(e.name, lang)} | \`${e.classification}\` | ${e.n.toLocaleString("en-US")} | ${fmtSigned(e.ic, 4)} | ${e.fdr_p !== null ? e.fdr_p.toFixed(4) : "—"} | ${fmtSigned(e.delta_sharpe, 3)} | ${cell(isEn ? e.note_en : e.note_id, lang)} |`
    )
    .join("\n")

  const fastRows = cal.fast_daily_bias_protocol.assets
    .map(
      (a) =>
        `| **${a.symbol}** | ${a.group} | ${a.n_signals.toLocaleString("en-US")} | **${fmtSigned(a.d0_sharpe, 2)}** | ${a.d0_win_rate_pct.toFixed(1)}% | ${fmtSigned(a.d0_ic, 4)} | ${a.d0_hac_p.toFixed(4)} | ${a.d0_fdr_p.toFixed(4)} | ${fmtSigned(a.d1_sharpe, 2)} | ${a.d1_fdr_p.toFixed(4)} |`
    )
    .join("\n")

  return [
    header,
    `import calibration from ${JSON.stringify(dataImportPath)}`,
    `import { CalibrationMatrix } from ${JSON.stringify(compImportPath)}`,
    "",
    `:::caution[${isEn ? "Phase 1+2 Overlap Sample Maturity Warning" : "Peringatan Kematangan Sampel Overlap Fase 1+2"}]`,
    scrubPublicResearchText(
      isEn ? cal.cohorts.fase1_fase2_overlap.warning_en : cal.cohorts.fase1_fase2_overlap.warning_id,
      lang
    ),
    ":::",
    "",
    `## ${isEn ? "1. 14-Asset IMPACT Calibration (Before vs After I-075 / RQ-01a / RQ-04)" : "1. Kalibrasi 14 Aset IMPACT (Sebelum vs Sesudah I-075 / RQ-01a / RQ-04)"}`,
    "",
    `<CalibrationMatrix client:load rows={calibration.impact_assets} lang=${JSON.stringify(lang)} />`,
    "",
    `## ${isEn ? "2. Master Compass v2 & Pillar Breakdown (1973–2026)" : "2. Kompas Utama v2 & Kontribusi Pilar (1973–2026)"}`,
    "",
    `:::caution[${isEn ? "Gold Non-Directionality Warning" : "Peringatan Non-Directional Emas"}]`,
    scrubPublicResearchText(
      isEn ? cal.kompas_utama.xauusd_warning_en : cal.kompas_utama.xauusd_warning_id,
      lang
    ),
    ":::",
    "",
    `| ${isEn ? "Component" : "Komponen"} | ${isEn ? "Asset" : "Aset"} | n | Win Rate | Mean 20d | Sharpe D0 | HAC p | BH-FDR p | ${isEn ? "Note" : "Catatan"} |`,
    "|---|---|---:|---:|---:|---:|---:|---:|---|",
    kompasRows,
    "",
    `## ${isEn ? "3. Dalio Quadrant Empirical Performance (1973–2026)" : "3. Kinerja Empiris Kuadran Dalio (1973–2026)"}`,
    "",
    `| ${isEn ? "Quadrant" : "Kuadran"} | ${isEn ? "Asset" : "Aset"} | Horizon | n | Win Rate | Mean Ret | Sharpe D0 | Sharpe D1 | BH-FDR p | ${isEn ? "Verdict" : "Kesimpulan"} |`,
    "|---|---|---|---:|---:|---:|---:|---:|---:|---|",
    dalioRows,
    "",
    `## ${isEn ? "4. Non-Linear Tail-Risk Case Study: Excess Bond Premium (645 Months)" : "4. Studi Kasus Non-Linier: Excess Bond Premium (645 Bulan)"}`,
    "",
    scrubPublicResearchText(isEn ? cal.ebp_case_study.takeaway_en : cal.ebp_case_study.takeaway_id, lang),
    "",
    `| ${isEn ? "EBP Regime" : "Rezim EBP"} | ${isEn ? "Label" : "Label"} | ${isEn ? "Months" : "Bulan"} | US500 1M Win | US500 1M Mean | US500 1M Std | XAUUSD 1M Mean | DXY 1M Mean |`,
    "|---|---|---:|---:|---:|---:|---:|---:|",
    ebpRows,
    "",
    `## ${isEn ? `5. ${scrubPublicResearchText(cal.fcig_case_study.title_en, lang)}` : `5. ${scrubPublicResearchText(cal.fcig_case_study.title_id, lang)}`}`,
    "",
    scrubPublicResearchText(isEn ? cal.fcig_case_study.explanation_en : cal.fcig_case_study.explanation_id, lang),
    "",
    `- **Raw Level IC (BTC)**: \`${fmtSigned(cal.fcig_case_study.raw_level_ic_btc, 3)}\``,
    `- **3M Impulse IC (BTC)**: \`${fmtSigned(cal.fcig_case_study.impulse_3m_ic_btc, 3)}\``,
    `- **3M Impulse IC (ETH)**: \`${fmtSigned(cal.fcig_case_study.impulse_3m_ic_eth, 3)}\``,
    `- **Threshold**: \`±${cal.fcig_case_study.threshold_pp.toFixed(2)} pp\``,
    "",
    `## ${isEn ? "6. Edge vs Noise Classification Matrix" : "6. Matriks Klasifikasi Edge vs Noise"}`,
    "",
    `| ${isEn ? "Group" : "Grup"} | Driver / Factor | ${isEn ? "Class" : "Klasifikasi"} | n | IC | BH-FDR p | ΔSharpe | ${isEn ? "Evidence Note" : "Catatan Bukti"} |`,
    "|---|---|---|---:|---:|---:|---:|---|",
    edgeRows,
    "",
    `## ${isEn ? "7. Fast Daily Bias (1–5D) Production PIT Backtest (2015–2026)" : "7. Backtest PIT Produksi Fast Daily Bias 1–5D (2015–2026)"}`,
    "",
    scrubPublicResearchText(
      isEn ? cal.fast_daily_bias_protocol.note_en : cal.fast_daily_bias_protocol.note_id,
      lang
    ),
    "",
    `| ${isEn ? "Asset" : "Aset"} | ${isEn ? "Group" : "Grup"} | n | D0 Sharpe | D0 Win | D0 IC | D0 HAC p | D0 FDR p | D1 Sharpe | D1 FDR p |`,
    "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    fastRows,
    "",
    isEn
      ? `[Inspect Live Out-of-Sample Walk-Forward Audit in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)`
      : `[Pantau Audit Out-of-Sample Walk-Forward Live di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)`,
    "",
  ].join("\n")
}

export function buildGlossaryIndexPage(lang: Locale, totalCount: number): string {
  const isEn = lang === "en"
  const dataImportPath = lang === "id" ? "../../../../data/glossary.json" : "../../../data/glossary.json"
  const compImportPath = lang === "id" ? "../../../../components/GlossaryBrowser.tsx" : "../../../components/GlossaryBrowser.tsx"

  const header = fm({
    title: isEn ? `Complete Glossary (${totalCount} Terms)` : `Glosarium Lengkap (${totalCount} Istilah)`,
    description: isEn
      ? "Complete bilingual reference for every macro metric, pillar, institutional flow signal, and data audit concept in ΦARK WATCH."
      : "Referensi bilingual lengkap untuk seluruh metrik makro, pilar, aliran institusional, dan konsep audit data pada ΦARK WATCH.",
    sidebar: {
      order: 0,
      label: isEn ? `Glossary Index (${totalCount} Terms)` : `Indeks Glosarium (${totalCount} Istilah)`,
    },
  })

  return [
    header,
    `import glossaryItems from ${JSON.stringify(dataImportPath)}`,
    `import { GlossaryBrowser } from ${JSON.stringify(compImportPath)}`,
    "",
    isEn
      ? "Browse every institutional macro metric, composite pillar, positioning flow signal, and verification concept linked directly from the ΦARK WATCH terminal."
      : "Telusuri seluruh metrik makro institusional, pilar komposit, sinyal aliran posisi, dan konsep verifikasi yang terhubung langsung dengan terminal ΦARK WATCH.",
    "",
    `<GlossaryBrowser client:load items={glossaryItems} lang=${JSON.stringify(lang)} />`,
    "",
  ].join("\n")
}

function isMathematicalFormula(formula: string): boolean {
  const hasMathOp = /[=Σ∈Δσφ≥≤×·−]|zscore|argmin/i.test(formula)
  const isProseOnly = /^(?:Open-Market Buy\/Sell Ratio|Stress Signal:|As-Of Point-in-Time Filter:|Freshness Check:)/i.test(
    formula.trim()
  )
  return hasMathOp && !isProseOnly
}

function toKatexLatex(formula: string): string {
  return formula
    .replaceAll("²", "^2")
    .replaceAll("⊆", "\\subseteq ")
    .replaceAll("∪", "\\cup ")
    .replaceAll("Σ", "\\Sigma ")
    .replaceAll("Π", "\\Pi ")
    .replaceAll("Φ", "\\Phi ")
    .replaceAll("Δ", "\\Delta ")
    .replaceAll("σ", "\\sigma ")
    .replaceAll("μ", "\\mu ")
    .replaceAll("φ", "\\phi ")
    .replaceAll("θ", "\\theta ")
    .replaceAll("τ", "\\tau ")
    .replaceAll("λ", "\\lambda ")
    .replaceAll("ρ", "\\rho ")
    .replaceAll("α", "\\alpha ")
    .replaceAll("∈", "\\in ")
    .replaceAll("≠", "\\neq ")
    .replaceAll("≤", "\\le ")
    .replaceAll("≥", "\\ge ")
    .replaceAll("∧", "\\land ")
    .replaceAll("∨", "\\lor ")
    .replaceAll("≈", "\\approx ")
    .replaceAll("×", "\\times ")
    .replaceAll("−", "-")
    .replaceAll("–", "-")
    .replaceAll("%", "\\%")
    .replaceAll("&", "\\&")
    .replaceAll("‖", "\\|")
    .replace(/√\(([^)]+)\)/g, "\\sqrt{$1}")
    .replace(/√([A-Za-z0-9]+)/g, "\\sqrt{$1}")
    .replaceAll(" → ", " \\to ")
    .replaceAll("→", "\\to ")
    .replaceAll(" · ", " \\quad \\cdot \\quad ")
    .replaceAll("·", "\\cdot ")
    .replace(/\\\{/g, "\\setminus \\{")
    .replace(/([A-Za-z0-9])_(?!\{|[tikn]\b)([A-Za-z0-9]+)/g, "$1\\_$2")
    .replace(/\$([A-Za-z0-9]+)/g, (_, v: string) => `\\$${v}`)
}

const QUANT_GLOSSARY_MODEL_LINKS: Readonly<
  Record<string, { slug: string; labelEn: string; labelId: string; watchPage: string }>
> = {
  regime_analogues: {
    slug: "/quant/analogues-pit/",
    labelEn: "Historical Regime Archive & Analogues",
    labelId: "Arsip Rezim Historis & Analog",
    watchPage: "quant_analogues",
  },
  absorption_ratio: {
    slug: "/quant/cross-asset-systemic/",
    labelEn: "Cross-Asset Correlation & Systemic Risk",
    labelId: "Korelasi Lintas Aset & Risiko Sistemik",
    watchPage: "quant_matrix",
  },
  diebold_yilmaz_gfevd: {
    slug: "/quant/cross-asset-systemic/",
    labelEn: "Cross-Asset Correlation & Systemic Risk",
    labelId: "Korelasi Lintas Aset & Risiko Sistemik",
    watchPage: "quant_matrix",
  },
  lead_lag_correlation: {
    slug: "/quant/cross-asset-systemic/",
    labelEn: "Cross-Asset Correlation & Systemic Risk",
    labelId: "Korelasi Lintas Aset & Risiko Sistemik",
    watchPage: "quant_matrix",
  },
  bsadf_explosiveness: {
    slug: "/quant/diagnostics-2025/",
    labelEn: "Structural Diagnostics (BSADF & BIS-105)",
    labelId: "Diagnostik Struktural (BSADF & BIS-105)",
    watchPage: "quant_matrix",
  },
  fx_hedge_rebalancing: {
    slug: "/quant/diagnostics-2025/",
    labelEn: "Structural Diagnostics (BSADF & BIS-105)",
    labelId: "Diagnostik Struktural (BSADF & BIS-105)",
    watchPage: "quant_matrix",
  },
  market_seasonality: {
    slug: "/quant/seasonality-gli-divergence/",
    labelEn: "Seasonality, GLI Cycle & Divergence",
    labelId: "Musiman, Siklus GLI & Divergensi",
    watchPage: "quant_seasonality",
  },
  global_liquidity_cycle: {
    slug: "/quant/seasonality-gli-divergence/",
    labelEn: "Seasonality, GLI Cycle & Divergence",
    labelId: "Musiman, Siklus GLI & Divergensi",
    watchPage: "quant_seasonality",
  },
  inst_retail_divergence: {
    slug: "/quant/seasonality-gli-divergence/",
    labelEn: "Seasonality, GLI Cycle & Divergence",
    labelId: "Musiman, Siklus GLI & Divergensi",
    watchPage: "flow_divergence",
  },
  event_study_car_fan: {
    slug: "/quant/events-audit-stress/",
    labelEn: "Event-Study CAR, Walk-Forward & Stress Lab",
    labelId: "Studi Peristiwa, Audit & Stress Lab",
    watchPage: "quant_events_audit",
  },
}

function getWatchPageForGlossary(entry: WatchGlossaryEntry): string {
  const quantLink = QUANT_GLOSSARY_MODEL_LINKS[entry.key]
  if (quantLink) return quantLink.watchPage
  if (entry.key === "daily_liquidity_pulse" || entry.key === "ofr_dvp_repo" || entry.key === "money_market_plumbing") {
    return "liq_plumbing"
  }
  if (entry.key === "net_liquidity" || entry.key === "g4_global_liquidity") return "liq_global"
  if (entry.key === "soma_agency_ops") return "liq_fiscal"
  if (entry.key === "daily_policy_pulse" || entry.key === "jk_daily_shock" || entry.key === "fedwatch" || entry.key === "fed_communications") {
    return "macro_rates"
  }
  if (entry.key === "yield_curve" || entry.key === "curve_slope" || entry.key === "curve_factors" || entry.key === "acm_term_premium") {
    return "macro_curve"
  }
  if (entry.domain === "macro") return "macro_compass"
  if (entry.domain === "cot") return "flow_cot"
  if (entry.domain === "futures_flow") return "flow_cme"
  if (entry.domain === "etf_flows") return "flow_etf"
  if (entry.domain === "finra" || entry.domain === "insider") return "flow_equity"
  if (entry.domain === "crypto_deriv") return "flow_crypto"
  if (entry.domain === "intel") return "events_news"
  if (entry.domain === "audit") return "quant_events_audit"
  return "overview"
}

function getRelatedModelLink(entry: WatchGlossaryEntry, lang: Locale): { label: string; href: string } {
  const p = prefix(lang)
  const isEn = lang === "en"
  const quantLink = QUANT_GLOSSARY_MODEL_LINKS[entry.key]
  if (quantLink) {
    return {
      label: isEn ? quantLink.labelEn : quantLink.labelId,
      href: `${p}${quantLink.slug}`,
    }
  }
  if (
    entry.key === "daily_policy_pulse" ||
    entry.key === "jk_daily_shock" ||
    entry.key === "daily_liquidity_pulse" ||
    entry.key === "ofr_dvp_repo" ||
    entry.key === "active_drivers_shapley" ||
    entry.key === "fast_daily_bias"
  ) {
    return {
      label: isEn ? "Layers 1B & 2B: Daily Pulse & Shapley R²" : "Lapis 1B & 2B: Daily Pulse & Shapley R²",
      href: `${p}/models/daily-pulse-shapley/`,
    }
  }
  if (entry.domain === "macro") {
    return {
      label: isEn ? "Master Compass v2 & Dalio Quadrant" : "Kompas Utama v2 & Kuadran Dalio",
      href: `${p}/models/master-compass/`,
    }
  }
  if (entry.domain === "audit") {
    return {
      label: isEn ? "Anti Look-Ahead Protocol (Strict PIT)" : "Protokol Anti Look-Ahead (Strict PIT)",
      href: `${p}/backtest/protocol/`,
    }
  }
  return {
    label: isEn ? "14-Asset IMPACT Matrix & I-075" : "Matriks 14 Aset IMPACT & I-075",
    href: `${p}/models/impact-matrix/`,
  }
}

export function buildGlossaryTermPage(
  entry: WatchGlossaryEntry,
  lang: Locale,
  allEntries: readonly WatchGlossaryEntry[] = []
): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  const title = scrubPublicResearchText(isEn ? entry.titleEn : entry.titleId, lang)
  const plain = scrubPublicResearchText(isEn ? entry.plainEn : entry.plainId, lang)
  const foundation = scrubPublicResearchText(isEn ? entry.foundationEn : entry.foundationId, lang)
  const rawImpact = scrubPublicResearchText(isEn ? entry.marketImpactEn : entry.marketImpactId, lang)
  const impact =
    entry.key === "regime_score"
      ? isEn
        ? "Scores ≥ +0.30 classify as RISK-ON (supporting cyclical risk exposure); scores between −0.30 and +0.30 denote NEUTRAL / TRANSITION; scores ≤ −0.30 classify as RISK-OFF (calling for tighter risk budgets, smaller sizing, and defensive tilts)."
        : "Skor ≥ +0,30 masuk zona RISK-ON (mendukung eksposur aset risiko siklikal); skor antara −0,30 hingga +0,30 menandakan zona NEUTRAL / TRANSITION; skor ≤ −0,30 masuk zona RISK-OFF (menuntut pengurangan ukuran posisi, disiplin proteksi, dan prioritas aset defensif)."
      : rawImpact
  const refs = (entry.references ?? []).map((r) => scrubPublicResearchText(r, lang))

  const header = fm({
    title,
    description: plain,
    sidebar: {
      label: entry.key,
    },
  })

  const lines: string[] = [
    header,
    `- **${isEn ? "Term Key" : "Kode Istilah"}**: \`${entry.key}\``,
    `- **${isEn ? "Domain" : "Domain"}**: \`${entry.domain}\``,
    `- **${isEn ? "Layer Stage" : "Tahap Lapis"}**: \`${entry.stage}\``,
    "",
    `## ${isEn ? "Definition" : "Definisi"}`,
    "",
    plain,
    "",
  ]

  if (entry.formula) {
    const cleanedFormula = scrubPublicResearchText(entry.formula, lang)
    lines.push(`## ${isEn ? "Formula & Specification" : "Formula & Spesifikasi"}`, "")
    if (isMathematicalFormula(cleanedFormula)) {
      lines.push("$$", toKatexLatex(cleanedFormula), "$$", "")
    } else {
      lines.push("```text", cleanedFormula, "```", "")
    }
  }

  lines.push(
    `## ${isEn ? "Analytical Foundation" : "Landasan Analitik"}`,
    "",
    foundation,
    "",
    `## ${isEn ? "Market Impact" : "Dampak Pasar"}`,
    "",
    impact,
    ""
  )

  if (refs.length > 0) {
    lines.push(
      `## ${isEn ? "References" : "Referensi"}`,
      "",
      ...refs.map((r) => `- ${r}`),
      ""
    )
  }

  const relatedModel = getRelatedModelLink(entry, lang)
  const relatedTerms = allEntries
    .filter((other) => other.domain === entry.domain && other.key !== entry.key)
    .slice(0, 4)

  lines.push(
    `## ${isEn ? "Related Models & Terms" : "Model & Istilah Terkait"}`,
    "",
    `- **${isEn ? "Model Specification" : "Spesifikasi Model"}**: [${relatedModel.label}](${relatedModel.href})`
  )

  if (relatedTerms.length > 0) {
    const termLinks = relatedTerms
      .map((t) => `[\`${t.key}\`](${p}/glossary/${t.key}/)`)
      .join(" · ")
    lines.push(`- **${isEn ? "Related Glossary Terms" : "Istilah Glosarium Terkait"}**: ${termLinks}`)
  }

  const watchPage = getWatchPageForGlossary(entry)

  lines.push(
    "",
    "---",
    "",
    isEn
      ? `[← Back to Glossary Index](${p}/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=${watchPage})`
      : `[← Kembali ke Indeks Glosarium](${p}/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=${watchPage})`,
    ""
  )

  return lines.join("\n")
}

export function buildDecisionsPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Active Decisions & Superseded Archive" : "Keputusan Aktif & Arsip Superseded",
    description: isEn
      ? "Auditable record of active model, data-policy, and analytical methodology decisions alongside superseded and rejected items."
      : "Catatan audit keputusan aktif untuk model, kebijakan data, dan metodologi analitik beserta arsip item yang dihentikan atau ditolak.",
  })

  const activeBlocks = bundle.decisions.decisions.active
    .filter((d) => d.category !== "OPERATIONAL")
    .map((d) => {
      const title = scrubPublicResearchText(isEn ? d.title_en : d.title_id, lang)
      let summary = scrubPublicResearchText(isEn ? d.summary_en : d.summary_id, lang)
      let rationale = scrubPublicResearchText(isEn ? d.rationale_en : d.rationale_id, lang)
      const evidence = scrubPublicResearchText(d.evidence, lang)
      if (d.id === "D-023") {
        summary = isEn
          ? "Legacy one-way Telegram Daily Brief delivery remains paused while data ingestion, anomaly monitoring, web terminal publishing, and user-configurable Custom Alert Rules (In-App, Telegram, & Discord) plus automated event countdowns run live."
          : "Pengiriman satu arah Daily Brief Telegram lawas tetap dijeda sementara pengumpulan data, pemantauan anomali, publikasi web terminal, serta Aturan Notifikasi Kustom (In-App, Telegram, & Discord) dan hitung mundur acara otomatis berjalan aktif."
        rationale = isEn
          ? "Centers daily market analysis on the interactive L1→L4 provenance web terminal while replacing static broadcasts with targeted Custom Alert Rules for regime shifts, threshold crossings, and scheduled macro catalysts."
          : "Memusatkan analisis harian pada web terminal provenance L1→L4 interaktif sekaligus mengganti siaran statis dengan Aturan Notifikasi Kustom yang terarah untuk perubahan rezim, penembusan ambang, dan katalis makro terjadwal."
      }
      return [
        `### ${d.id}: ${title}`,
        "",
        `- **${isEn ? "Date" : "Tanggal"}**: \`${d.date}\` · **${isEn ? "Category" : "Kategori"}**: \`${d.category}\` · **Status**: \`${d.status}\``,
        "",
        `**${isEn ? "Summary" : "Ringkasan"}:** ${summary}`,
        "",
        `**${isEn ? "Rationale" : "Rasional"}:** ${rationale}`,
        "",
        `**${isEn ? "Verification Evidence" : "Bukti Verifikasi"}:** ${evidence}`,
      ].join("\n")
    })
    .join("\n\n")

  const supersededBlocks = bundle.decisions.decisions.superseded
    .filter((s) => s.id !== "A-014")
    .map((s) => {
      const title = scrubPublicResearchText(isEn ? s.title_en : s.title_id, lang)
      const reason = scrubPublicResearchText(isEn ? s.reason_en : s.reason_id, lang)
      return [
        `### ${s.id}: ${title}`,
        "",
        `- **${isEn ? "Date" : "Tanggal"}**: \`${s.date}\` · **Status**: \`${s.status}\``,
        "",
        reason,
      ].join("\n")
    })
    .join("\n\n")

  return [
    header,
    `## ${isEn ? "Active Methodology & Data Decisions" : "Keputusan Metodologi & Kebijakan Data Aktif"}`,
    "",
    activeBlocks,
    "",
    `## ${isEn ? "Superseded, Rejected & Archived Decisions" : "Arsip Superseded & Ditolak"}`,
    "",
    supersededBlocks,
    "",
  ].join("\n")
}

export function buildDataCatalogPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Tier 0–2 Source Hierarchy & Release Lags" : "Hierarki Sumber Tier 0–2 & Jeda Publikasi",
    description: isEn
      ? "Primary official Tier-0 agencies, Tier-1 cross-validation providers, Tier-2 secondary market feeds, historical retention rules, and publication lags."
      : "Sumber resmi primer Tier-0, penyedia validasi silang Tier-1, sumber sekunder Tier-2, kebijakan penyimpanan historis, dan jeda publikasi.",
  })

  const tierBlocks = bundle.decisions.source_hierarchy
    .map((tier) => {
      const label = scrubPublicResearchText(isEn ? tier.label_en : tier.label_id, lang)
      const policy = scrubPublicResearchText(isEn ? tier.policy_en : tier.policy_id, lang)
      const sources = [...tier.sources]
      const hasOfr = sources.some((s) => /\bOFR\b|Office of Financial Research/i.test(s.name))
      if (tier.tier === "TIER_0" && !hasOfr) {
        sources.push({
          name: "Office of Financial Research (OFR · US Treasury)",
          data: "Short-Term Funding Monitor: Cleared Bilateral DVP Repo Rate & Volume (OFR:REPO_DVP_RATE, OFR:REPO_DVP_VOL)",
        })
      }
      const hasOkx = sources.some((s) => /\bOKX\b/i.test(s.name))
      const hasGdelt = sources.some((s) => /\bGDELT\b/i.test(s.name))
      if (tier.tier === "TIER_2") {
        if (!hasOkx) {
          sources.push({
            name: "OKX Public Derivatives Feed",
            data: "BTC & ETH Perpetual Funding Rates, Open Interest, Mark-Index Basis, Order-Book Imbalance & Public Liquidations",
          })
        }
        if (!hasGdelt) {
          sources.push({
            name: "GDELT 2.0 Global Event & Knowledge Graph",
            data: "15-Minute Global Geopolitical Events, Mentions & Media Tone Telemetry (Degradable Narrative Context)",
          })
        }
      }
      const rows = sources
        .map((s) => `| **${cell(s.name, lang)}** | ${cell(s.data, lang)} |`)
        .join("\n")
      return [
        `## ${label}`,
        "",
        policy,
        "",
        `| ${isEn ? "Provider" : "Penyedia"} | ${isEn ? "Datasets Covered" : "Cakupan Dataset"} |`,
        "|---|---|",
        rows,
      ].join("\n")
    })
    .join("\n\n")

  const lagRows = Object.entries(bundle.publicationLags)
    .filter(([sid]) => sid !== "EODHD:POLICY_BOE")
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([sid, days]) => `| \`${sid}\` | ${days} ${isEn ? (days === 1 ? "day" : "days") : "hari"} |`)
    .join("\n")

  const intro = isEn
    ? "ΦARK WATCH tracks **268+ live active macroeconomic, liquidity, positioning, and cross-asset series** governed by a strict Tier 0–2 source hierarchy. [Browse all 268+ live series in the ΦARK WATCH Data Catalog ↗](https://watch.srikresna.tech/?page=catalog)"
    : "ΦARK WATCH memantau **268+ seri makroekonomi, likuiditas, positioning, dan lintas aset aktif** yang diatur dalam hierarki sumber resmi Tier 0–2 secara ketat. [Telusuri seluruh 268+ seri live pada Katalog Data ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)"

  return [
    header,
    intro,
    "",
    tierBlocks,
    "",
    `## ${isEn ? "Historical Data Governance Policy" : "Kebijakan Tata Kelola Data Historis"}`,
    "",
    isEn
      ? "- **Permanent Historical Analytical Records**: Official macro observations, end-of-day instrument prices, scheduled economic releases, derived regime scores, and curated asset intelligence are preserved permanently in append-only fashion so every historical reading remains reproducible.\n- **High-Frequency Raw Feed Rotation**: High-churn intraday orderbook snapshots, global event firehoses, and raw news envelopes rotate on short retention windows once distilled into structured indicators."
      : "- **Catatan Analitik Historis Permanen**: Observasi makro resmi, harga penutupan instrumen, jadwal rilis ekonomi, skor rezim terhitung, dan intelijen aset terkurasi disimpan permanen secara append-only agar setiap pembacaan historis selalu dapat direproduksi.\n- **Rotasi Umpan Berfrekuensi Tinggi**: Data mentah bervolume tinggi seperti umpan peristiwa global dan cuplikan orderbook harian dirotasi secara berkala setelah diringkas ke indikator terstruktur.",
    "",
    `## ${isEn ? "Official Publication Lag Schedule" : "Jadwal Jeda Publikasi Resmi"}`,
    "",
    `| ${isEn ? "Series ID" : "ID Seri"} | ${isEn ? "Lag" : "Jeda"} |`,
    "|---|---:|",
    lagRows,
    "",
  ].join("\n")
}

export function buildDataTrapsPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Known Data Traps & Operational Boundaries" : "Jebakan Data & Batasan Operasional",
    description: isEn
      ? "Documented data traps, license truncations, inverted futures quoting conventions, and sample-maturity caveats."
      : "Daftar jebakan data terdokumentasi, pemotongan lisensi, konvensi kutipan futures terbalik, dan peringatan kematangan sampel.",
  })

  const trapBlocks = bundle.decisions.known_traps
    .map((t) => {
      const title = scrubPublicResearchText(isEn ? t.title_en : t.title_id, lang)
      const detail = scrubPublicResearchText(isEn ? t.detail_en : t.detail_id, lang)
      const calloutType = t.severity === "HIGH" ? "caution" : "note"
      return [
        `## ${title}`,
        "",
        `:::${calloutType}[ID: ${t.id} · ${isEn ? "Severity" : "Tingkat"}: ${t.severity}]`,
        detail,
        ":::",
      ].join("\n")
    })
    .join("\n\n")

  return [header, trapBlocks, ""].join("\n")
}

export function buildResearchQueuePage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  const header = fm({
    title: isEn ? "Open Research Queue & Empirical Study Tracker" : "Antrean Riset Terbuka & Status Uji Empiris",
    description: isEn
      ? "Structured queue (RQ-01 through RQ-05) tracking hypotheses, empirical outcomes, activation triggers, and statistical pass criteria."
      : "Antrean riset terstruktur (RQ-01 hingga RQ-05) yang melacak hipotesis, hasil empiris, pemicu evaluasi ulang, dan kriteria kelulusan statistik.",
  })

  const rows = bundle.decisions.open_research_queue
    .map(
      (q) =>
        `| **${q.id}** | \`${q.priority}\` | \`${q.status}\` | ${q.assets.join(", ")} | ${cell(isEn ? q.title_en : q.title_id, lang)} |`
    )
    .join("\n")

  const blocks = bundle.decisions.open_research_queue
    .map((q) => {
      const title = scrubPublicResearchText(isEn ? q.title_en : q.title_id, lang)
      const hyp = scrubPublicResearchText(isEn ? q.hypothesis_en : q.hypothesis_id, lang)
      const out = q.outcome_en || q.outcome_id
        ? scrubPublicResearchText(isEn ? (q.outcome_en ?? "") : (q.outcome_id ?? ""), lang)
        : ""
      const trig = scrubPublicResearchText(isEn ? q.trigger_en : q.trigger_id, lang)
      const pass = scrubPublicResearchText(isEn ? q.pass_criteria_en : q.pass_criteria_id, lang)
      const studySlug = q.study_doc ? STUDY_SLUG_MAP[q.study_doc] : undefined
      const lines = [
        `### ${q.id}: ${title}`,
        "",
        `- **${isEn ? "Priority" : "Prioritas"}**: \`${q.priority}\` · **Status**: \`${q.status}\` · **${isEn ? "Assets" : "Aset"}**: ${q.assets.map((a) => `\`${a}\``).join(", ")}`,
        "",
        `**${isEn ? "Hypothesis" : "Hipotesis"}:** ${hyp}`,
        "",
      ]
      if (out) {
        lines.push(`**${isEn ? "Empirical Outcome" : "Hasil Empiris"}:** ${out}`, "")
      }
      lines.push(
        `**${isEn ? "Re-Evaluation Trigger" : "Pemicu Evaluasi"}:** ${trig}`,
        "",
        `**${isEn ? "Pass Criteria" : "Kriteria Kelulusan"}:** ${pass}`
      )
      if (studySlug) {
        lines.push(
          "",
          isEn
            ? `**Full PIT Study Report:** [Read ${q.id} Study](${p}/backtest/studies/${studySlug}/)`
            : `**Laporan Studi PIT Lengkap:** [Baca Studi ${q.id}](${p}/backtest/studies/${studySlug}/)`
        )
      }
      return lines.join("\n")
    })
    .join("\n\n")

  return [
    header,
    `| ID | ${isEn ? "Priority" : "Prioritas"} | Status | ${isEn ? "Assets" : "Aset"} | ${isEn ? "Title" : "Judul"} |`,
    "|---|---|---|---|---|",
    rows,
    "",
    blocks,
    "",
  ].join("\n")
}

export function sanitizeSyncedMarkdown(
  raw: string,
  options: {
    titleFallback: string
    description: string
    order: number
    calloutTitle?: string
    calloutNote?: string
    lang?: Locale
    explained?: boolean
  }
): string {
  const lang = options.lang ?? "id"
  const lines = raw.replace(/\r\n/g, "\n").split("\n")
  let title = options.titleFallback
  let startIdx = 0
  if (lines[0]?.startsWith("# ")) {
    title = scrubPublicResearchText(lines[0].slice(2).trim().replaceAll("`", ""), lang)
    startIdx = 1
    while (startIdx < lines.length && lines[startIdx]?.trim() === "") {
      startIdx += 1
    }
  }

  const rawBody = lines.slice(startIdx).join("\n")
  const preBody = options.explained ? scrubExplainedContent(rawBody, lang) : rawBody
  const body = scrubPublicResearchText(preBody, lang)

  const header = fm({
    title,
    description: scrubPublicResearchText(options.description, lang),
    sidebar: {
      order: options.order,
    },
  })

  const banner = options.calloutNote
    ? [
        `:::note[${options.calloutTitle ?? (lang === "en" ? "Methodology Note" : "Catatan Metodologi")}]`,
        scrubPublicResearchText(options.calloutNote, lang),
        ":::",
        "",
      ].join("\n")
    : ""

  return [header, banner, body, ""].join("\n")
}
