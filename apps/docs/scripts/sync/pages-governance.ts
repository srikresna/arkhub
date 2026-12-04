import type { SyncBundle } from "../sync-types.ts"
import { fm, fmtSigned, prefix, STUDY_SLUG_MAP, type Locale } from "./constants.ts"
import { cell, scrubPublicResearchText } from "./sanitize.ts"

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
