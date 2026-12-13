export type Locale = "id" | "en"

export const STUDY_SLUG_MAP: Record<string, string> = {
  "docs/research/rq01a_fx_long_history_pit_study_2026-12-03.md": "rq01a-fx-long-history",
  "docs/research/rq02_rq03_pit_study_2026-12-02.md": "rq02-rq03-metals-crypto",
  "docs/research/rq04_ym1_pit_study_2026-12-03.md": "rq04-ym1-cyclical",
  "docs/research/rq05_hmm_pit_study_2026-12-02.md": "rq05-hmm-regime",
}

export const PILLAR_FORMULAS: Record<string, { weight: string; latex: string; series: string }> = {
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

export const IMPACT_ASSET_MATRIX = [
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
  { label: "server home path", regex: /\/home\/[a-z0-9_.-]+\//i },
  { label: "local windows path", regex: /[a-z]:\\(?:remote|users)\\/i },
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

export const DRIVER_CATALOG_OVERRIDES: Readonly<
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

export const PARAMETER_METADATA: Readonly<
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

export function fm(fields: Record<string, unknown>): string {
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
            const pfx = idx === 0 ? "  - " : "    "
            lines.push(`${pfx}${k}: ${JSON.stringify(v)}`)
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

export function fmtSigned(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—"
  }
  const fixed = value.toFixed(digits)
  return value >= 0 ? `+${fixed}` : fixed
}

export function formatInt(value: number, lang: Locale): string {
  const rounded = Math.round(value)
  if (lang === "id") {
    return rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  }
  return rounded.toLocaleString("en-US")
}

export function prefix(lang: Locale): string {
  return lang === "id" ? "/id" : ""
}

export function formatParameterName(key: string, lang: Locale): string {
  const meta = PARAMETER_METADATA[key]
  if (meta) {
    return lang === "en" ? meta.labelEn : meta.labelId
  }
  return key
    .split("_")
    .map((part) => (part.length > 0 ? part[0]!.toUpperCase() + part.slice(1) : part))
    .join(" ")
}
