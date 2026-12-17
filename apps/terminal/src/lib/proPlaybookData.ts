import type { PageId } from "./navigation"
import type { ProTrackId } from "./pageStoryGuide"

export interface ProPlaybookStep {
  readonly id: string
  readonly pageId: PageId
  readonly titleId: string
  readonly titleEn: string
  readonly whyHereId: string
  readonly whyHereEn: string
  readonly lookForId: string
  readonly lookForEn: string
  readonly decisionRuleId: string
  readonly decisionRuleEn: string
}

export interface ProPlaybookTrack {
  readonly id: ProTrackId
  readonly order: number
  readonly dayHintId: string
  readonly dayHintEn: string
  readonly durationId: string
  readonly durationEn: string
  readonly cadenceId: string
  readonly cadenceEn: string
  readonly titleId: string
  readonly titleEn: string
  readonly summaryId: string
  readonly summaryEn: string
  readonly steps: readonly ProPlaybookStep[]
}

export const PRO_TOUR_PROGRESS_KEY = "phark_watch_pro_playbook_done_v1"
export const PRO_TOUR_OPEN_EVENT = "phark:pro-tour-open"
export const PRO_TOUR_PROGRESS_EVENT = "phark:pro-tour-progress"

export interface ProTourOpenDetail {
  readonly trackId?: ProTrackId
  readonly autoStart?: boolean
}

export function requestOpenProPlaybook(detail: ProTourOpenDetail = {}): void {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent<ProTourOpenDetail>(PRO_TOUR_OPEN_EVENT, { detail }))
}

export const PRO_PLAYBOOK_TRACKS: readonly ProPlaybookTrack[] = [
  {
    id: "daily_routine",
    order: 1,
    dayHintId: "Hari 1 · Wajib Pertama",
    dayHintEn: "Day 1 · Start Here",
    durationId: "4 mnt",
    durationEn: "4 min",
    cadenceId: "Setiap Pagi",
    cadenceEn: "Every Morning",
    titleId: "Rutinitas Pagi 5 Menit (Pre-Market)",
    titleEn: "5-Minute Morning Routine (Pre-Market)",
    summaryId: "Alur inti harian dari baca cuaca makro, cek jadwal WIB, lacak transmisi ke data mentah, hingga validasi aset dan eksekusi di Hub.",
    summaryEn: "Core daily loop from macro weather, WIB schedule, raw transmission trace, asset validation, to Hub execution.",
    steps: [
      {
        id: "daily_1_overview",
        pageId: "overview",
        titleId: "1. Peta Cuaca Makro & Peta Transmisi v3",
        titleEn: "1. Macro Weather & Transmission Map v3",
        whyHereId: "Selalu buka sesi di Overview agar kamu tahu bias besar sebelum terjebak noise timeframe kecil.",
        whyHereEn: "Always open your session on Overview so you anchor the macro regime before lower-timeframe noise.",
        lookForId: "Live Verdict, Risk Veto banners, dan Peta Transmisi v3 (coba klik mode '2 · Lacak Bertahap' untuk mengaudit XAUUSD/ES1 sampai ke PG17).",
        lookForEn: "Live Verdict, Risk Veto banners, and Transmission Map v3 (try '2 · Step Trace' to trace XAUUSD/ES1 down to raw PG17 rows).",
        decisionRuleId: "Jika Risk Veto aktif pada aset fokusmu, turunkan risiko atau hindari posisi melawan veto.",
        decisionRuleEn: "Whenever a Risk Veto fires on your focus asset, cut sizing or skip counter-veto entries."
      },
      {
        id: "daily_2_calendar",
        pageId: "events_calendar",
        titleId: "2. Kunci Jam Rilis WIB & Kejutan ESI",
        titleEn: "2. Lock WIB Release Windows & ESI",
        whyHereId: "Setup makro paling bagus tetap bisa kena whipsaw jika kamu lupa jam rilis CPI, NFP, FOMC, atau lelang Treasury.",
        whyHereEn: "Even strong macro setups get whipsawed if you overlook CPI, NFP, FOMC, or Treasury auction windows.",
        lookForId: "Daftar event High-Impact hari ini dalam WIB dan tren Economic Surprise Index (ESI) negara utama.",
        lookForEn: "Today's High-Impact WIB events and major-economy Economic Surprise Index (ESI) trends.",
        decisionRuleId: "Tahan entry penuh 30–60 menit sebelum rilis tier-1; cek Straddle IV/RV untuk mengukur rentang lonjakan.",
        decisionRuleEn: "Avoid full-size entries 30–60 min before tier-1 prints; check Straddle IV/RV for implied move bands."
      },
      {
        id: "daily_3_news",
        pageId: "events_news",
        titleId: "3. Saring Katalis Breaking & Nada The Fed",
        titleEn: "3. Filter Breaking Catalysts & Fed Tone",
        whyHereId: "Memisahkan headline acak dari katalis yang secara statistik menggerakkan harga lintas aset.",
        whyHereEn: "Separates random headlines from statistically significant cross-asset catalysts.",
        lookForId: "Kartu Breaking Catalyst (kecepatan berita >= 1.8x) dan pergeseran nada pidato pejabat bank sentral.",
        lookForEn: "Breaking Catalyst cards (>= 1.8x news velocity) and central bank tone shifts.",
        decisionRuleId: "Jika muncul katalis baru yang berlawanan dengan bias 20D, tunggu konfirmasi penutupan harian atau kurangi eksposur.",
        decisionRuleEn: "If a fresh catalyst contradicts your 20D bias, wait for daily close confirmation or trim risk."
      },
      {
        id: "daily_4_deepdive",
        pageId: "asset_deepdive",
        titleId: "4. Validasi Aset Spesifik & Jembatan ΦARK Hub",
        titleEn: "4. Validate Target Asset & ΦARK Hub Bridge",
        whyHereId: "Tempat akhir validasi sebelum klik beli/jual: gabungkan driver makro, flow, intel, dan harga EOD satu instrumen.",
        whyHereEn: "Final pre-trade validation screen: combines macro, flow, intel drivers, and EOD price for one symbol.",
        lookForId: "Impact Causal Path Strip di atas, keselarasan 20D vs 1–5D, dan tombol kirim Plan/Journal ke ΦARK Hub.",
        lookForEn: "Impact Causal Path Strip at top, 20D vs 1–5D alignment, and the Plan/Journal bridge to ΦARK Hub.",
        decisionRuleId: "Catat rencana trade ke ΦARK Hub sebelum eksekusi agar aturan stop, target, dan disiplin jurnal terjaga.",
        decisionRuleEn: "Log the plan to ΦARK Hub before executing so stop-loss, target, and journal discipline stay intact."
      },
      {
        id: "daily_5_intraday",
        pageId: "overview",
        titleId: "5. Beralih ke Mode Daily / Intraday (30s)",
        titleEn: "5. Switch to Daily / Intraday Mode (30s)",
        whyHereId: "Setelah bias swing 20D terkunci, gunakan tab 'Mode Daily / Intraday (30s)' di paling atas Overview untuk timing sesi.",
        whyHereEn: "Once 20D swing bias is locked, toggle 'Daily / Intraday Mode (30s)' at the top of Overview for session timing.",
        lookForId: "Sparkline 1-menit live, posisi terhadap PDH/PDL/Open, dan indikator Abdi-Ranaldo Spread Breaker.",
        lookForEn: "Live 1-minute sparklines, PDH/PDL/Open context, and Abdi-Ranaldo Spread Breaker badges.",
        decisionRuleId: "Hindari entry agresif saat Spread Breaker menandai LIQUIDITY_VACUUM atau volatilitas spread melebar.",
        decisionRuleEn: "Avoid aggressive market entries whenever Spread Breaker flags LIQUIDITY_VACUUM."
      }
    ]
  },
  {
    id: "macro_plumbing",
    order: 2,
    dayHintId: "Hari 2 · Fondasi Makro",
    dayHintEn: "Day 2 · Macro Core",
    durationId: "5 mnt",
    durationEn: "5 min",
    cadenceId: "1× Seminggu",
    cadenceEn: "Weekly",
    titleId: "Audit Makro, Kurva & Pipa Likuiditas",
    titleEn: "Macro, Yield Curve & Liquidity Plumbing",
    summaryId: "Memahami mesin di balik skor rezim: 6 Pilar A–F, kebijakan bank sentral, 10Y TIPS, neraca The Fed, repo SOFR, dan kredit.",
    summaryEn: "Master the engine behind the regime score: 6 Pillars A–F, CB rates, 10Y TIPS, Fed liquidity, SOFR plumbing, and credit.",
    steps: [
      {
        id: "macro_1_compass",
        pageId: "macro_compass",
        titleId: "1. Bedah 6 Pilar A–F & Kuadran Dalio",
        titleEn: "1. Dissect All 6 Pillars A–F & Dalio Quadrant",
        whyHereId: "Menjawab 'kenapa rezim sedang Goldilocks/Reflation/Stagflation' secara transparan tanpa kotak hitam.",
        whyHereEn: "Answers 'why the regime is Goldilocks/Reflation/Stagflation' transparently without black-box scores.",
        lookForId: "Skor Z tiap pilar (A Policy, B Real Yield, C Inflasi, D Growth, E Likuiditas, F Stres) dan tombol Provenance.",
        lookForEn: "Z-scores across all 6 pillars (A Policy, B Real Yield, C Inflation, D Growth, E Liquidity, F Stress) & Provenance.",
        decisionRuleId: "Perhatikan pilar yang berbalik arah cepat (delta 20D terbesar) — biasanya menjadi awal pergantian kuadran.",
        decisionRuleEn: "Focus on whichever pillar shows the sharpest 20D inflection — it usually leads quadrant transitions."
      },
      {
        id: "macro_2_rates",
        pageId: "macro_rates",
        titleId: "2. Suku Bunga Kebijakan & JK Shock (Pilar A)",
        titleEn: "2. Policy Rates & JK Shock (Pillar A)",
        whyHereId: "Yield 2Y adalah barometer ekspektasi bank sentral yang paling cepat menggerakkan USD dan obligasi.",
        whyHereEn: "The 2Y yield is the fastest barometer of central bank expectations driving USD and fixed income.",
        lookForId: "Probabilitas CME FedWatch, Dot Plot, spread 2Y G4, dan klasifikasi JK Shock (Pure Hawkish vs Growth Info).",
        lookForEn: "CME FedWatch odds, Dot Plot, G4 2Y spreads, and JK Shock split (Pure Hawkish vs Growth Info).",
        decisionRuleId: "Kenaikan 2Y akibat Growth Info ramah bagi saham; kenaikan akibat Pure Hawkish menekan saham & emas.",
        decisionRuleEn: "Growth-driven 2Y rises can support equities; Pure Hawkish repricing pressures both equities and gold."
      },
      {
        id: "macro_3_curve",
        pageId: "macro_curve",
        titleId: "3. Real Yield 10Y TIPS & ACM Term Premium (Pilar B)",
        titleEn: "3. 10Y TIPS Real Yield & ACM Term Premium (Pillar B)",
        whyHereId: "10Y TIPS adalah tingkat diskonto global yang paling kuat mengendalikan Emas (XAUUSD) dan Nasdaq (NQ1).",
        whyHereEn: "10Y TIPS is the global discount rate governing valuation gravity for Gold (XAUUSD) and Nasdaq (NQ1).",
        lookForId: "Arah 20D FRED:DFII10, komponen NYFED:ACMTP10, dan kurva 2s10s / 3m10s.",
        lookForEn: "20D trend in FRED:DFII10, NYFED:ACMTP10 term premium, and 2s10s / 3m10s slope.",
        decisionRuleId: "TIPS turun + ACM stabil adalah kondisi paling bersih untuk long Emas dan aset durasi panjang.",
        decisionRuleEn: "Falling TIPS with stable ACM term premium is the cleanest tailwind for Gold and long-duration assets."
      },
      {
        id: "macro_4_liq",
        pageId: "liq_global",
        titleId: "4. Bahan Bakar Neraca: Fed Net Liquidity & G4 (Pilar E)",
        titleEn: "4. Balance Sheet Fuel: Fed Net Liquidity & G4 (Pillar E)",
        whyHereId: "Kripto dan indeks berisiko sangat sensitif terhadap ekspansi atau kontraksi likuiditas bersih bank sentral.",
        whyHereEn: "Crypto and high-beta indices respond strongly to net central bank liquidity expansions or drains.",
        lookForId: "Tren 4W/13W WALCL − TGA − RRP serta perbandingan dengan neraca gabungan Fed + ECB + BoJ.",
        lookForEn: "4W/13W WALCL − TGA − RRP trajectory alongside combined Fed + ECB + BoJ USD balance sheets.",
        decisionRuleId: "Jangan agresif long kripto ketika likuiditas G3/Fed sama-sama menyusut kuat.",
        decisionRuleEn: "Avoid aggressive crypto longs when both Fed and G3 liquidity are contracting sharply."
      },
      {
        id: "macro_5_plumbing",
        pageId: "liq_plumbing",
        titleId: "5. Radar Krisis Dolar: SOFR−IORB & XCCY Basis",
        titleEn: "5. Dollar Stress Radar: SOFR−IORB & XCCY Basis",
        whyHereId: "Krisis likuiditas selalu muncul pertama di pasar repo (pipa plumbing) sebelum terlihat di harga saham.",
        whyHereEn: "Liquidity crunches surface first in repo plumbing before showing up in headline equity prices.",
        lookForId: "Spread SOFR−IORB (bp), dispersi P1–P99, penggunaan SRF, dan basis offshore EUR/JPY XCCY.",
        lookForEn: "SOFR−IORB spread (bp), P1–P99 dispersion, SRF usage, and offshore EUR/JPY XCCY basis.",
        decisionRuleId: "SOFR−IORB >= +10 bp atau Cash-Drain aktif menandakan Reserve Scarcity — kurangi leverage lintas aset.",
        decisionRuleEn: "SOFR−IORB >= +10 bp or active Cash-Drain marks Reserve Scarcity — de-lever cross-asset risk."
      },
      {
        id: "macro_6_credit",
        pageId: "risk_credit",
        titleId: "6. Deteksi Stres Kredit: HY OAS, EBP & CMDI (Pilar F)",
        titleEn: "6. Credit Stress Detection: HY OAS, EBP & CMDI (Pillar F)",
        whyHereId: "Pasar kredit lebih jujur daripada saham saat risiko resesi atau gagal bayar mulai meningkat.",
        whyHereEn: "Credit spreads usually price recession or default stress earlier and more honestly than equities.",
        lookForId: "High-Yield OAS (FRED:BAMLH0A0HYM2), Fed Excess Bond Premium (EBP), dan NY Fed CMDI.",
        lookForEn: "High-Yield OAS (FRED:BAMLH0A0HYM2), Fed Excess Bond Premium (EBP), and NY Fed CMDI.",
        decisionRuleId: "Ketika EBP menembus +0.50 pp atau HY OAS melebar tajam, prioritaskan posisi defensif dan jaga cash.",
        decisionRuleEn: "When EBP crosses +0.50 pp or HY OAS widens rapidly, shift defensive and preserve cash."
      }
    ]
  },
  {
    id: "inst_flows",
    order: 3,
    dayHintId: "Hari 3 · Arus Institusi",
    dayHintEn: "Day 3 · Smart Money",
    durationId: "4 mnt",
    durationEn: "4 min",
    cadenceId: "2× Seminggu",
    cadenceEn: "2× Weekly",
    titleId: "Konfirmasi Arus Uang Institusi & Crowding",
    titleEn: "Institutional Flows & Crowding Confirmation",
    summaryId: "Makro bisa bilang beli, tapi apakah Smart Money ikut beli atau pasar sudah terlalu sesak? Pelajari 5 layar arus uang.",
    summaryEn: "Macro may lean bullish, but is Smart Money buying or is the trade overcrowded? Master all 5 flow screens.",
    steps: [
      {
        id: "flow_1_div",
        pageId: "flow_divergence",
        titleId: "1. Mulai dari Peta Divergensi Institusi vs Ritel",
        titleEn: "1. Start at Institutional vs Retail Divergence",
        whyHereId: "Halaman paling cepat untuk menyaring aset mana yang positioning-nya sehat vs sudah ekstrem crowded.",
        whyHereEn: "Fastest filter to separate healthy institutional trends from overcrowded retail traps.",
        lookForId: "Selisih skor Institusi vs Ritel terbesar dan tanda peringatan crowding ekstrem.",
        lookForEn: "Largest Institutional vs Retail gaps and extreme crowding alerts.",
        decisionRuleId: "Setup terbaik muncul saat makro searah dengan posisi institusi sementara ritel berada di sisi berlawanan.",
        decisionRuleEn: "Highest-conviction setups occur when macro aligns with institutions while retail leans the opposite way."
      },
      {
        id: "flow_2_cot",
        pageId: "flow_cot",
        titleId: "2. Verifikasi Laporan Mingguan CFTC COT",
        titleEn: "2. Verify Weekly CFTC COT Positioning",
        whyHereId: "Melihat komposisi riil Leveraged Funds, Asset Manager, dan Commercials (hedger fisik) selama 52 minggu.",
        whyHereEn: "Inspects real Leveraged Funds, Asset Manager, and Commercial hedger positioning over 52 weeks.",
        lookForId: "Z-score 52W (ekstrem di luar ±2.0) dan perubahan kontrak bersih mingguan.",
        lookForEn: "52W Z-score (extremes beyond ±2.0) and weekly net contract changes.",
        decisionRuleId: "Hindari mengejar tren baru di zona Z > +2.2; tunggu pullback atau konfirmasi arus segar.",
        decisionRuleEn: "Avoid chasing fresh breakouts above Z > +2.2; wait for mean-reversion pullbacks."
      },
      {
        id: "flow_3_cme",
        pageId: "flow_cme",
        titleId: "3. Baca 4-Kuadran Harga×OI, Dinding Opsi & CVOL",
        titleEn: "3. Read Price×OI Quadrants, OI Walls & CVOL",
        whyHereId: "COT terbit mingguan; CME Futures & Options memberi update harian tentang aliran kontrak baru & dinding strike.",
        whyHereEn: "COT is weekly; CME Futures & Options give daily confirmation of fresh OI and option strike walls.",
        lookForId: "Kuadran Harga×OI, level Call/Put OI Wall terbesar, MaxPain, dan kemiringan CVOL Skew.",
        lookForEn: "Price×OI quadrant, largest Call/Put OI walls, MaxPain pin, and CVOL Skew.",
        decisionRuleId: "Gunakan dinding Call/Put OI sebagai area realistis untuk take-profit parsial atau waspada pembalikan.",
        decisionRuleEn: "Use dominant Call/Put OI walls as realistic zones for partial take-profits or reaction points."
      },
      {
        id: "flow_4_etf",
        pageId: "flow_etf",
        titleId: "4. Cek Arus Spot ETF & Cadangan Fisik Sovereign",
        titleEn: "4. Check Spot ETF Flows & Sovereign Reserves",
        whyHereId: "Arus dana Spot ETF (GLD/SLV/IBIT/ETHA) dan pembelian bank sentral (PBoC) adalah permintaan tunai tanpa leverage.",
        whyHereEn: "Spot ETF flows (GLD/SLV/IBIT/ETHA) and central bank gold buying represent unlevered cash demand.",
        lookForId: "Net inflow/outflow 5 hari terakhir dan akumulasi cadangan bulanan PBoC/TIC.",
        lookForEn: "5-day net inflows/outflows and monthly PBoC/TIC physical reserve trends.",
        decisionRuleId: "Harga naik disertai outflow ETF terus-menerus menandakan reli rapuh yang rawan koreksi.",
        decisionRuleEn: "Rising prices accompanied by persistent ETF outflows signal fragile rallies prone to fade."
      },
      {
        id: "flow_5_equity",
        pageId: "flow_equity",
        titleId: "5. Kesehatan Internal Saham: Breadth, FINRA & Insider",
        titleEn: "5. Equity Internals: Breadth, FINRA & Insiders",
        whyHereId: "Khusus trader ES1/NQ1/YM1: memastikan tren indeks didukung partisipasi luas, bukan sekadar 3 saham mega-cap.",
        whyHereEn: "Essential for ES1/NQ1/YM1 traders: confirms index rallies have broad participation, not narrow leadership.",
        lookForId: "Breadth pasar, FINRA dark pool short ratio, Sector Rotation Clock, dan SEC Form 4 cluster buying.",
        lookForEn: "Market breadth, FINRA dark pool short ratio, Sector Rotation Clock, and SEC Form 4 cluster buying.",
        decisionRuleId: "Jika indeks cetak high baru tapi breadth melemah + rotasi ke sektor defensif (XLU), perketat trailing stop.",
        decisionRuleEn: "When indices hit highs on weakening breadth and defensive (XLU) rotation, tighten trailing stops."
      }
    ]
  },
  {
    id: "specialist_desks",
    order: 4,
    dayHintId: "Hari 4 · Meja Spesialis",
    dayHintEn: "Day 4 · Asset Desks",
    durationId: "4 mnt",
    durationEn: "4 min",
    cadenceId: "Sesuai Fokus Aset",
    cadenceEn: "By Asset Focus",
    titleId: "4 Meja Institusi Spesialis Lintas Aset",
    titleEn: "4 Specialist Institutional Desks",
    summaryId: "Kamu tidak perlu membuka keempat meja setiap hari — pilih meja sesuai instrumen yang sedang kamu perdagangkan.",
    summaryEn: "You do not need all four desks daily — open the specialist desk matching the asset class you trade.",
    steps: [
      {
        id: "desk_1_plumbing",
        pageId: "desk_plumbing",
        titleId: "1. Meja Treasury & Basis-Trade",
        titleEn: "1. Treasury & Basis-Trade Desk",
        whyHereId: "Khusus memantau kesehatan pipa obligasi AS, lelang, dan potensi guncangan hedge fund basis-trade.",
        whyHereEn: "Dedicated to US Treasury plumbing health, auctions, and hedge-fund basis-trade unwind risk.",
        lookForId: "OFR Repo trio, inventori dealer FR 2004, dan lonjakan VVIX/COR1M.",
        lookForEn: "OFR Repo trio, FR 2004 primary dealer inventory, and VVIX/COR1M stress.",
        decisionRuleId: "Buka meja ini ketika volatilitas obligasi (MOVE) naik atau saat hari lelang Treasury 10Y/30Y.",
        decisionRuleEn: "Prioritize this desk when bond vol (MOVE) spikes or on 10Y/30Y Treasury auction days."
      },
      {
        id: "desk_2_fx",
        pageId: "desk_global_fx",
        titleId: "2. Meja G8 FX, Bank Sentral & BoJ/BoE Watch",
        titleEn: "2. G8 FX, Central Banks & BoJ/BoE Watch",
        whyHereId: "Pusat 28 pasangan FX G8 — melampaui DXY untuk menemukan divergensi antar 8 bank sentral utama.",
        whyHereEn: "Command center for 28 G8 FX pairs — goes beyond DXY to exploit divergence across 8 major central banks.",
        lookForId: "Skor 8 CB, BoJ/BoE Deep Watch (Wave C), Heatmap 8×8, dan tab Intervensi SNB/MoF.",
        lookForEn: "8-CB Scorecard, BoJ/BoE Deep Watch (Wave C), 8×8 Heatmap, and SNB/MoF Intervention tab.",
        decisionRuleId: "Pasangkan mata uang CB paling hawkish melawan paling dovish, dan hindari lawan intervensi MoF saat BoJ ELEVATED.",
        decisionRuleEn: "Pair the most hawkish CB against the most dovish, and respect MoF risk when BoJ watch is ELEVATED."
      },
      {
        id: "desk_3_comm",
        pageId: "desk_commodities",
        titleId: "3. Meja Komoditas Fisik: Oil Physical & COMEX",
        titleEn: "3. Physical Commodities: Oil Balance & COMEX",
        whyHereId: "Harga komoditas pada akhirnya tunduk pada keseimbangan stok fisik, bukan cuma spekulasi futures.",
        whyHereEn: "Commodity trends ultimately obey physical inventory tightness, not futures positioning alone.",
        lookForId: "Kartu Oil Physical Balance (TIGHT vs LOOSE), stok EIA vs rata-rata 5Y, dan stok Registered COMEX.",
        lookForEn: "Oil Physical Balance card (TIGHT vs LOOSE), EIA stocks vs 5Y seasonal band, and COMEX Registered vaults.",
        decisionRuleId: "Sinyal long CL1/BZ1 paling kuat ketika Oil Physical = TIGHT_PHYSICAL disertai kurva backwardation.",
        decisionRuleEn: "Strongest CL1/BZ1 longs align TIGHT_PHYSICAL oil balance with backwardated curves."
      },
      {
        id: "desk_4_crypto",
        pageId: "desk_crypto_inst",
        titleId: "4. Meja Institusi Kripto: DVOL, Stablecoin & On-Chain",
        titleEn: "4. Crypto Institutional: DVOL, Stablecoins & On-Chain",
        whyHereId: "Mengukur arus modal institusi BTC/ETH melampaui chart teknikal: stablecoin, opsi Deribit, dan valuasi MVRV.",
        whyHereEn: "Measures institutional BTC/ETH capital beyond chart patterns: stablecoins, Deribit vol, and MVRV.",
        lookForId: "Pertumbuhan suplai Fiat Stablecoin vs USDe, DVOL/VRP, MVRV on-chain, dan COT BTC/ETH.",
        lookForEn: "Fiat Stablecoin vs USDe supply growth, DVOL/VRP, on-chain MVRV, and BTC/ETH COT.",
        decisionRuleId: "Reli kripto paling berkelanjutan saat likuiditas Fed ekspansif + suplai stablecoin fiat naik + MVRV belum overheated.",
        decisionRuleEn: "Sustained crypto rallies combine expanding Fed liquidity, rising fiat stablecoin supply, and moderate MVRV."
      }
    ]
  },
  {
    id: "quant_lab",
    order: 5,
    dayHintId: "Hari 5 · Quant & Sizing",
    dayHintEn: "Day 5 · Quant & Sizing",
    durationId: "5 mnt",
    durationEn: "5 min",
    cadenceId: "Sizing & Pra-Event",
    cadenceEn: "Sizing & Pre-Event",
    titleId: "Lab Quant, Tail-Risk, Event & Audit Model",
    titleEn: "Quant Lab, Tail-Risk, Events & Model Audit",
    summaryId: "Mengubah bias arah menjadi ukuran posisi presisi, mengukur risiko lonjakan mendadak (jump risk), dan menguji hipotesis sendiri.",
    summaryEn: "Turn directional bias into precise position sizing, quantify jump risk, and test custom hypotheses.",
    steps: [
      {
        id: "quant_1_matrix",
        pageId: "quant_matrix",
        titleId: "1. CRO Portofolio, HAR-RSV/CJM & 0DTE Charm/Vanna",
        titleEn: "1. CRO Portfolio, HAR-RSV/CJM & 0DTE Charm/Vanna",
        whyHereId: "Menjawab 'berapa besar ukuran posisi yang aman & apakah pasar rawan lonjakan ekstrem hari ini?'",
        whyHereEn: "Answers 'how much size is safe & is today's tape prone to jump-risk overshoot?'",
        lookForId: "Tab CRO Portofolio (risiko posisi aktif Hub), Korelasi 14×14 + GFEVD, HAR-RSV/CJM Jump Risk, dan kurva 0DTE Charm/Vanna.",
        lookForEn: "CRO Portfolio tab (live Hub book risk), 14×14 Corr + GFEVD, HAR-RSV/CJM Jump Risk, and 0DTE Charm/Vanna curve.",
        decisionRuleId: "Saat CJM Jump Probability tinggi atau korelasi portofolio terkonsentrasi, pangkas ukuran posisi & lebarkan ruang napas.",
        decisionRuleEn: "When CJM Jump Probability spikes or portfolio correlation clusters, cut size and avoid tight stops."
      },
      {
        id: "quant_2_events",
        pageId: "quant_events_audit",
        titleId: "2. Pre-Event Straddle IV/RV, Nowcast & Walk-Forward Audit",
        titleEn: "2. Pre-Event Straddle IV/RV, Nowcast & Walk-Forward Audit",
        whyHereId: "Mengukur seberapa besar gerakan yang sudah di-price in pasar opsi menjelang CPI/NFP/FOMC dan mengaudit akurasi model.",
        whyHereEn: "Quantifies options-implied event moves ahead of CPI/NFP/FOMC and audits live model accuracy.",
        lookForId: "Kartu Straddle IV/RV + Residual Nowcast (Wave C), tabel Event Studies D0–D+5, dan kartu Walk-Forward IC/Sharpe.",
        lookForEn: "Straddle IV/RV + Residual Nowcast card (Wave C), D0–D+5 Event Studies, and Walk-Forward IC/Sharpe audit.",
        decisionRuleId: "Jika rasio IV/RV > 1.3x jelang rilis, pasar sudah mematok lonjakan mahal — hindari mengejar breakout pertama setelah rilis.",
        decisionRuleEn: "When IV/RV > 1.3x pre-event, options already price a rich shock — avoid chasing the first post-release spike."
      },
      {
        id: "quant_3_analogues",
        pageId: "quant_analogues",
        titleId: "3. Uji Kewarasan Sejarah: Analog Rezim 1973–2026",
        titleEn: "3. Historical Sanity Check: 1973–2026 Analogues",
        whyHereId: "Melihat apa yang terjadi di 5 periode sejarah dengan profil 6 Pilar paling mirip kondisi hari ini.",
        whyHereEn: "Reveals what happened in the 5 historical macro episodes most similar to today's 6-Pillar vector.",
        lookForId: "Daftar 5 analog terdekat, distribusi return 20D/60D setelahnya, dan grafik Rolling Shapley R².",
        lookForEn: "Top 5 historical analogues, 20D/60D forward return distributions, and Rolling Shapley R².",
        decisionRuleId: "Gunakan analog untuk mengatur ekspektasi drawdown dan durasi tren, bukan untuk menebak harga eksak.",
        decisionRuleEn: "Use analogues to calibrate drawdown expectations and trend duration, not exact price targets."
      },
      {
        id: "quant_4_seasonality",
        pageId: "quant_seasonality",
        titleId: "4. Timing Tie-Breaker: Musiman 10–30 Tahun",
        titleEn: "4. Timing Tie-Breaker: 10–30Y Seasonality",
        whyHereId: "Membantu memilih instrumen terbaik ketika dua aset punya skor makro setara.",
        whyHereEn: "Helps pick the cleaner instrument when two assets carry similar macro scores.",
        lookForId: "Heatmap bulanan (win-rate & median return) serta jalur YTD vs rata-rata musiman.",
        lookForEn: "Monthly heatmap (win-rate & median return) and YTD path vs seasonal composite.",
        decisionRuleId: "Musiman hanya berfungsi sebagai tie-breaker — jangan pernah melawan makro + flow hanya karena faktor bulan.",
        decisionRuleEn: "Treat seasonality strictly as a tie-breaker — never fight macro + flow on calendar patterns alone."
      },
      {
        id: "quant_5_formula",
        pageId: "quant_formula_api",
        titleId: "5. Riset Mandiri: Formula DSL, Revisi ALFRED & Parquet API",
        titleEn: "5. Self-Serve Lab: Formula DSL, ALFRED & Parquet API",
        whyHereId: "Untuk trader/quant yang ingin menguji spread makro sendiri, cek revisi data, atau menarik dataset ke Python.",
        whyHereEn: "For traders/quants building custom macro spreads, auditing data revisions, or exporting datasets to Python.",
        lookForId: "Formula Builder (uji spread + korelasi ke aset), tab ALFRED (first vs realtime), dan tombol Quant API / Parquet.",
        lookForEn: "Formula Builder (custom spread + target correlation), ALFRED tab (first vs realtime), and Quant API / Parquet.",
        decisionRuleId: "Simpan formula spread andalanmu di preset agar bisa dipantau ulang setiap minggu tanpa hitung manual.",
        decisionRuleEn: "Save your go-to custom spread formulas to re-check weekly without manual spreadsheet work."
      }
    ]
  }
]

export const TOTAL_PRO_PLAYBOOK_STEPS = PRO_PLAYBOOK_TRACKS.reduce(
  (sum, track) => sum + track.steps.length,
  0
)

export function findProTrack(trackId: ProTrackId): ProPlaybookTrack {
  return PRO_PLAYBOOK_TRACKS.find((t) => t.id === trackId) ?? PRO_PLAYBOOK_TRACKS[0]!
}

export function readProTourDoneSet(): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const raw = window.localStorage.getItem(PRO_TOUR_PROGRESS_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((x): x is string => typeof x === "string"))
  } catch {
    return new Set()
  }
}

export function writeProTourDoneSet(doneSet: ReadonlySet<string>): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(PRO_TOUR_PROGRESS_KEY, JSON.stringify(Array.from(doneSet)))
    window.dispatchEvent(new CustomEvent(PRO_TOUR_PROGRESS_EVENT, { detail: { count: doneSet.size } }))
  } catch {
    return
  }
}

export function computeTrackProgress(track: ProPlaybookTrack, doneSet: ReadonlySet<string>) {
  const completed = track.steps.filter((s) => doneSet.has(s.id)).length
  const total = track.steps.length
  return {
    completed,
    total,
    pct: total > 0 ? Math.round((completed / total) * 100) : 0,
    isDone: total > 0 && completed >= total
  }
}
