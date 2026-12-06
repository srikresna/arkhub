import type { WatchGlossaryEntry } from "../../../../packages/shared/src/watchGlossary.ts"
import { fm, prefix, type Locale } from "./constants.ts"
import { GLOSSARY_I095, GLOSSARY_I095_LINKS } from "./glossaryI095.ts"
import { isMathematicalFormula, toKatexLatex } from "./katex.ts"
import { scrubPublicResearchText } from "./sanitize.ts"

export { GLOSSARY_I095 }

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
    watchPage: "liq_global",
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
  dealer_gex_zero_gamma: {
    slug: "/quant/decision-derivatives-cro/",
    labelEn: "Decision Architecture, GEX/CTA, Fair-Value & CRO Risk",
    labelId: "Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO",
    watchPage: "flow_cme",
  },
  cta_trend_pivots: {
    slug: "/quant/decision-derivatives-cro/",
    labelEn: "Decision Architecture, GEX/CTA, Fair-Value & CRO Risk",
    labelId: "Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO",
    watchPage: "flow_cme",
  },
  vol_control_deleveraging: {
    slug: "/quant/decision-derivatives-cro/",
    labelEn: "Decision Architecture, GEX/CTA, Fair-Value & CRO Risk",
    labelId: "Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO",
    watchPage: "flow_cme",
  },
  meucci_pca_neff: {
    slug: "/quant/decision-derivatives-cro/",
    labelEn: "Decision Architecture, GEX/CTA, Fair-Value & CRO Risk",
    labelId: "Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO",
    watchPage: "quant_matrix",
  },
  macro_fair_value_z: {
    slug: "/quant/decision-derivatives-cro/",
    labelEn: "Decision Architecture, GEX/CTA, Fair-Value & CRO Risk",
    labelId: "Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO",
    watchPage: "desk_global_fx",
  },
  g7_cb_pricing_matrix: {
    slug: "/quant/decision-derivatives-cro/",
    labelEn: "Decision Architecture, GEX/CTA, Fair-Value & CRO Risk",
    labelId: "Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO",
    watchPage: "macro_rates",
  },
  biggs_credit_impulse: {
    slug: "/quant/decision-derivatives-cro/",
    labelEn: "Decision Architecture, GEX/CTA, Fair-Value & CRO Risk",
    labelId: "Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO",
    watchPage: "macro_growth",
  },
  ici_weekly_flows: {
    slug: "/quant/decision-derivatives-cro/",
    labelEn: "Decision Architecture, GEX/CTA, Fair-Value & CRO Risk",
    labelId: "Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO",
    watchPage: "flow_etf",
  },
  relative_esi_spread: {
    slug: "/quant/decision-derivatives-cro/",
    labelEn: "Decision Architecture, GEX/CTA, Fair-Value & CRO Risk",
    labelId: "Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO",
    watchPage: "events_calendar",
  },
  rv_pair_matrix: {
    slug: "/quant/decision-derivatives-cro/",
    labelEn: "Decision Architecture, GEX/CTA, Fair-Value & CRO Risk",
    labelId: "Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO",
    watchPage: "flow_cme",
  },
  global_39_cb_matrix: {
    slug: "/desks/g8-fx-central-banks/",
    labelEn: "G8 FX & Central Banks Desk (I-102)",
    labelId: "Meja FX G8 & Bank Sentral (I-102)",
    watchPage: "macro_rates",
  },
  corra_canada: {
    slug: "/desks/g8-fx-central-banks/",
    labelEn: "G8 FX & Central Banks Desk (I-102)",
    labelId: "Meja FX G8 & Bank Sentral (I-102)",
    watchPage: "desk_global_fx",
  },
  saron_switzerland: {
    slug: "/desks/g8-fx-central-banks/",
    labelEn: "G8 FX & Central Banks Desk (I-102)",
    labelId: "Meja FX G8 & Bank Sentral (I-102)",
    watchPage: "desk_global_fx",
  },
  aonia_rba: {
    slug: "/desks/g8-fx-central-banks/",
    labelEn: "G8 FX & Central Banks Desk (I-102)",
    labelId: "Meja FX G8 & Bank Sentral (I-102)",
    watchPage: "desk_global_fx",
  },
  snb_sight_deposits: {
    slug: "/desks/g8-fx-central-banks/",
    labelEn: "G8 FX & Central Banks Desk (I-102)",
    labelId: "Meja FX G8 & Bank Sentral (I-102)",
    watchPage: "desk_global_fx",
  },
  fx_terms_of_trade_icp_bcpi: {
    slug: "/desks/g8-fx-central-banks/",
    labelEn: "G8 FX & Central Banks Desk (I-102)",
    labelId: "Meja FX G8 & Bank Sentral (I-102)",
    watchPage: "desk_global_fx",
  },
  nelson_siegel_fx_curve: {
    slug: "/desks/g8-fx-central-banks/",
    labelEn: "G8 FX & Central Banks Desk (I-102)",
    labelId: "Meja FX G8 & Bank Sentral (I-102)",
    watchPage: "desk_global_fx",
  },
  lustig_verdelhan_dol_carry: {
    slug: "/desks/g8-fx-central-banks/",
    labelEn: "G8 FX & Central Banks Desk (I-102)",
    labelId: "Meja FX G8 & Bank Sentral (I-102)",
    watchPage: "desk_global_fx",
  },
  fx_carry_crash_gate: {
    slug: "/desks/g8-fx-central-banks/",
    labelEn: "G8 FX & Central Banks Desk (I-102)",
    labelId: "Meja FX G8 & Bank Sentral (I-102)",
    watchPage: "desk_global_fx",
  },
  boj_tankan_di: {
    slug: "/desks/g8-fx-central-banks/",
    labelEn: "G8 FX & Central Banks Desk (I-102)",
    labelId: "Meja FX G8 & Bank Sentral (I-102)",
    watchPage: "desk_global_fx",
  },
  fx_cross_asset_regime_shift: {
    slug: "/desks/g8-fx-central-banks/",
    labelEn: "G8 FX & Central Banks Desk (I-102)",
    labelId: "Meja FX G8 & Bank Sentral (I-102)",
    watchPage: "desk_global_fx",
  },
}

function getWatchPageForGlossary(entry: WatchGlossaryEntry): string {
  const quantLink = QUANT_GLOSSARY_MODEL_LINKS[entry.key]
  if (quantLink) return quantLink.watchPage
  const i095Link = GLOSSARY_I095_LINKS[entry.key]
  if (i095Link) return i095Link.watchPage
  if (entry.key === "daily_liquidity_pulse" || entry.key === "ofr_dvp_repo" || entry.key === "money_market_plumbing") {
    return "liq_plumbing"
  }
  if (entry.key === "net_liquidity" || entry.key === "g4_global_liquidity") return "liq_global"
  if (entry.key === "soma_agency_ops") return "liq_fiscal"
  if (entry.key === "daily_policy_pulse" || entry.key === "jk_daily_shock" || entry.key === "fedwatch" || entry.key === "fed_communications" || entry.key === "global_sovereign_yields" || entry.key === "btp_bund_spread") {
    return "macro_rates"
  }
  if (
    entry.key === "hqm_credit_curve" ||
    entry.key === "cftc_cds_aggregates" ||
    entry.key === "etf_total_return_ratios"
  ) {
    return "risk_credit"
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
  const i095Link = GLOSSARY_I095_LINKS[entry.key]
  if (i095Link) {
    return {
      label: isEn ? i095Link.labelEn : i095Link.labelId,
      href: `${p}${i095Link.slug}`,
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
    label: isEn ? "39-Asset IMPACT Matrix & I-075" : "Matriks 39 Aset IMPACT & I-075",
    href: `${p}/models/impact-matrix/`,
  }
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
