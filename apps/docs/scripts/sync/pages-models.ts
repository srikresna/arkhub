import type { SyncBundle } from "../sync-types.ts"
import {
  DRIVER_CATALOG_OVERRIDES,
  fm,
  formatParameterName,
  IMPACT_ASSET_MATRIX,
  PARAMETER_METADATA,
  prefix,
  type Locale,
} from "./constants.ts"
import { cell, scrubPublicResearchText } from "./sanitize.ts"

export function buildImpactMatrixPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  const drivers = bundle.decisions.driver_catalog
  const changelog = bundle.decisions.i075_changelog

  const header = fm({
    title: isEn ? "39-Asset IMPACT Matrix & Calibration Changelog" : "Matriks 39 Aset IMPACT & Riwayat Kalibrasi",
    description: isEn
      ? "Cross-asset IMPACT scoring equation covering 39 instruments (14 core PIT-calibrated assets + 25 G8 FX pairs), RQ-02/RQ-03 risk overlays, driver catalog, and I-075 calibration summary."
      : "Persamaan skor konteks IMPACT lintas kelas aset untuk 39 instrumen (14 aset inti terkalibrasi PIT + 25 pasangan FX G8), layer risiko RQ-02/RQ-03, katalog driver, dan ringkasan kalibrasi I-075.",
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
    `## ${isEn ? "39-Asset Coverage Matrix (14 Core Calibrated + 25 G8 FX Pairs)" : "Matriks Cakupan 39 Aset (14 Inti Terkalibrasi + 25 Pasangan FX G8)"}`,
    "",
    isEn
      ? `The production IMPACT matrix covers **39 live instruments**: the **14 core PIT-calibrated macro assets** tabulated below plus **25 additional G8 FX majors and crosses** (\`AUDUSD\`, \`USDCAD\`, \`USDCHF\`, \`NZDUSD\`, and all 21 G8 crosses) scored via the [G8 FX & Central Banks Desk](${p}/desks/g8-fx-central-banks/) (\`DISPLAY_ONLY_RQ09_V2\`: the 27-year strict-PIT \`RQ-09v2\` audit completed with 0/25 meeting \`DSR > 0.95 & q < 0.05\`).`
      : `Matriks IMPACT produksi mencakup **39 instrumen aktif**: **14 aset makro inti terkalibrasi PIT** pada tabel di bawah ditambah **25 pasangan FX G8 tambahan** (\`AUDUSD\`, \`USDCAD\`, \`USDCHF\`, \`NZDUSD\`, serta 21 pasangan silang G8) yang dinilai melalui [Meja FX G8 & Bank Sentral](${p}/desks/g8-fx-central-banks/) (\`DISPLAY_ONLY_RQ09_V2\`: audit strict-PIT 27 tahun \`RQ-09v2\` selesai dengan 0/25 memenuhi \`DSR > 0.95 & q < 0.05\`).`,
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
      ? `Post-I-075 follow-up calibrations completed via PIT studies: [RQ-01a (DXY D7 & GBPUSD G6)](${p}/backtest/studies/rq01a-fx-long-history/) and [RQ-04 (YM1 V3 Cyclical+Parity)](${p}/backtest/studies/rq04-ym1-cyclical/). See full Before/After statistics in [Backtest Results](${p}/backtest/results/) or open the live [39-Asset Overview ↗](https://watch.srikresna.tech/?page=overview) & [Asset Deep-Dive ↗](https://watch.srikresna.tech/?page=asset_deepdive).`
      : `Kalibrasi lanjutan pasca-I-075 yang telah selesai diverifikasi PIT: [RQ-01a (DXY D7 & GBPUSD G6)](${p}/backtest/studies/rq01a-fx-long-history/) dan [RQ-04 (YM1 V3 Siklikal+Paritas)](${p}/backtest/studies/rq04-ym1-cyclical/). Lihat statistik lengkap Sebelum/Sesudah di [Hasil Backtest PIT](${p}/backtest/results/) atau buka langsung [Overview 39 Aset ↗](https://watch.srikresna.tech/?page=overview) & [Bedah Aset Mendalam ↗](https://watch.srikresna.tech/?page=asset_deepdive).`,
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
      ? `[Explore All 1,271 Live Series (1,200+) in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)`
      : `[Telusuri Seluruh 1.271 Seri Live (1.200+) di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)`,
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
