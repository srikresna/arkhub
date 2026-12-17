import type { PageId } from "./navigation"

export type ProTrackId = "daily_routine" | "macro_plumbing" | "inst_flows" | "specialist_desks" | "quant_lab"

export interface PageStoryNextStep {
  readonly pageId: PageId
  readonly labelId: string
  readonly labelEn: string
}

export interface PageStoryEntry {
  readonly pageId: PageId
  readonly trackId: ProTrackId
  readonly cadenceId: string
  readonly cadenceEn: string
  readonly roleId: string
  readonly roleEn: string
  readonly readOrderId: readonly [string, string, string]
  readonly readOrderEn: readonly [string, string, string]
  readonly nextSteps: readonly PageStoryNextStep[]
}

export type CoreStoryPageId =
  | "overview"
  | "macro_compass"
  | "catalog"
  | "macro_rates"
  | "macro_curve"
  | "macro_inflation"
  | "macro_growth"
  | "liq_global"
  | "liq_plumbing"
  | "liq_fiscal"
  | "risk_credit"
  | "risk_vol"
  | "events_calendar"
  | "events_news"
  | "asset_deepdive"

export const CORE_PAGE_STORIES: Readonly<Record<CoreStoryPageId, PageStoryEntry>> = {
  overview: {
    pageId: "overview",
    trackId: "daily_routine",
    cadenceId: "Harian · 3 mnt",
    cadenceEn: "Daily · 3 min",
    roleId: "Kokpit pembuka sesi: baca arah rezim makro, veto risiko aktif, peta transmisi 39 aset, dan beralih ke Daily Desk 30s.",
    roleEn: "Session command cockpit: read macro regime direction, active risk vetoes, 39-asset transmission, and switch to 30s Daily Desk.",
    readOrderId: [
      "Cek Live Verdict & banner Veto Risiko di paling atas sebelum lihat peluang.",
      "Gunakan Peta Transmisi v3 (Peta Kausal → Lacak Bertahap) untuk melacak aset ke data mentah.",
      "Pindah ke Mode Daily / Intraday saat sesi aktif untuk cek sparkline 1m & struktur level."
    ],
    readOrderEn: [
      "Check Live Verdict & Risk Veto banners at the top before hunting setups.",
      "Use Transmission Map v3 (Causal Map → Step Trace) to trace any asset down to raw data.",
      "Switch to Daily / Intraday Mode during active sessions for 1m sparklines & intraday levels."
    ],
    nextSteps: [
      { pageId: "events_calendar", labelId: "Cek Jadwal WIB", labelEn: "Check WIB Calendar" },
      { pageId: "asset_deepdive", labelId: "Bedah 39 Aset", labelEn: "39-Asset Deep Dive" }
    ]
  },
  macro_compass: {
    pageId: "macro_compass",
    trackId: "macro_plumbing",
    cadenceId: "Mingguan · 3 mnt",
    cadenceEn: "Weekly · 3 min",
    roleId: "Menjawab 'mengapa skor rezim di angka ini' lewat bedah 6 Pilar A–F, Kuadran Dalio, dan audit identitas matematis.",
    roleEn: "Answers 'why the regime score sits here' via all 6 Pillars A–F, Dalio Quadrant, and mathematical identity checks.",
    readOrderId: [
      "Lihat posisi Kuadran Dalio & skor komposit 6 Pilar (A–F) untuk bias multi-minggu.",
      "Cari pilar paling ekstrem (positif atau negatif) sebagai mesin penggerak utama pasar.",
      "Klik baris pilar atau Provenance untuk melihat rumus Z-score & seri mentah pembentuknya."
    ],
    readOrderEn: [
      "Read the Dalio Quadrant & 6-Pillar (A–F) composite for multi-week directional bias.",
      "Spot the most extreme pillar (positive or negative) driving current cross-asset pricing.",
      "Open Pillar Provenance to verify exact Z-score formulas and raw contributing series."
    ],
    nextSteps: [
      { pageId: "macro_rates", labelId: "Detail Suku Bunga", labelEn: "Policy Rates" },
      { pageId: "liq_global", labelId: "Cek Likuiditas Global", labelEn: "Global Liquidity" }
    ]
  },
  catalog: {
    pageId: "catalog",
    trackId: "quant_lab",
    cadenceId: "Sesuai Kebutuhan",
    cadenceEn: "On-Demand Audit",
    roleId: "Gudang mentah seluruh 1.379 seri makro & aset — pakai untuk memverifikasi grafik historis panjang dan kesegaran data.",
    roleEn: "Raw warehouse of all 1,379 macro & asset series — use to audit long historical charts and feed freshness.",
    readOrderId: [
      "Filter berdasarkan blok (A–I) atau ketik simbol/kode FRED di kolom pencarian.",
      "Pilih seri untuk inspeksi grafik penuh, statistik observasi, dan tanggal update terakhir.",
      "Catat ID seri jika ingin membandingkannya dalam Formula Builder atau Lead-Lag."
    ],
    readOrderEn: [
      "Filter by block (A–I) or type a symbol/FRED code into the search input.",
      "Select a series to inspect full history, observation counts, and latest update timestamp.",
      "Copy the series ID to build custom spreads in Formula Builder or Lead-Lag."
    ],
    nextSteps: [
      { pageId: "quant_formula_api", labelId: "Buka Formula Builder", labelEn: "Open Formula Builder" },
      { pageId: "overview", labelId: "Kembali ke Overview", labelEn: "Back to Overview" }
    ]
  },
  macro_rates: {
    pageId: "macro_rates",
    trackId: "macro_plumbing",
    cadenceId: "Mingguan / Pra-FOMC",
    cadenceEn: "Weekly / Pre-FOMC",
    roleId: "Memetakan arah kebijakan bank sentral (Pilar A): probabilitas FedWatch, Dot Plot, dan selisih yield 2Y global.",
    roleEn: "Maps central bank policy path (Pillar A): FedWatch pricing, Dot Plot, and global 2Y yield spreads.",
    readOrderId: [
      "Bandingkan pricing pasar (FedWatch / US 2Y) vs Dot Plot untuk mencari mispricing rate.",
      "Cek status JK Shock: apakah kenaikan yield dipicu hawkish murni atau optimisme pertumbuhan.",
      "Gunakan selisih yield 2Y G4 sebagai dasar bias DXY, EURUSD, dan USDJPY."
    ],
    readOrderEn: [
      "Compare market pricing (FedWatch / US 2Y) against Dot Plot to spot rate mispricing.",
      "Check JK Shock: is rising 2Y yield pure hawkish tightening or growth optimism?",
      "Use G4 2Y yield spreads as the baseline driver for DXY, EURUSD, and USDJPY."
    ],
    nextSteps: [
      { pageId: "macro_curve", labelId: "Lanjut ke Kurva TIPS", labelEn: "Yield Curve & TIPS" },
      { pageId: "desk_global_fx", labelId: "Meja G8 FX & CB", labelEn: "G8 FX & CB Desk" }
    ]
  },
  macro_curve: {
    pageId: "macro_curve",
    trackId: "macro_plumbing",
    cadenceId: "Mingguan · 2 mnt",
    cadenceEn: "Weekly · 2 min",
    roleId: "Mengukur biaya modal riil global (Pilar B): 10Y TIPS Real Yield, ACM Term Premium, dan kemiringan kurva 2s10s.",
    roleEn: "Measures global real discount rates (Pillar B): 10Y TIPS Real Yield, ACM Term Premium, and 2s10s curve slope.",
    readOrderId: [
      "Fokus pada arah 20D dari 10Y TIPS — musuh terbesar Emas dan saham pertumbuhan (NQ1).",
      "Pisahkan penyebab kenaikan yield 10Y: apakah Real Yield naik atau Term Premium (ACM) melebar.",
      "Cek apakah kurva 2s10s / 3m10s sedang bull-steepening atau bear-steepening."
    ],
    readOrderEn: [
      "Track the 20D trend of 10Y TIPS — the primary valuation gravity for Gold and Nasdaq (NQ1).",
      "Decompose 10Y yield moves: rising Real Yield vs widening ACM Term Premium.",
      "Identify whether 2s10s / 3m10s is bull-steepening or bear-steepening."
    ],
    nextSteps: [
      { pageId: "liq_fiscal", labelId: "Cek Supply Lelang", labelEn: "Fiscal & Auctions" },
      { pageId: "asset_deepdive", labelId: "Dampak ke XAU & NQ1", labelEn: "Impact on XAU & NQ1" }
    ]
  },
  macro_inflation: {
    pageId: "macro_inflation",
    trackId: "macro_plumbing",
    cadenceId: "Pra-CPI / PCE",
    cadenceEn: "Pre-CPI / PCE",
    roleId: "Melacak tekanan harga (Pilar C): Core PCE, Sticky vs Flexible CPI, Breakeven 5Y5Y, dan sinyal komoditas.",
    roleEn: "Tracks price pressure (Pillar C): Core PCE, Sticky vs Flexible CPI, 5Y5Y Breakevens, and commodity feeds.",
    readOrderId: [
      "Bandingkan Sticky CPI & Core PCE terhadap target 2% untuk tahu ruang pemangkasan suku bunga.",
      "Pantau Breakeven 5Y5Y & Cleveland Fed Nowcast sebagai radar dini kejutan CPI berikutnya.",
      "Cek rasio Copper/Gold & energi untuk konfirmasi apakah pasar pricing reflasi atau disinflasi."
    ],
    readOrderEn: [
      "Compare Sticky CPI & Core PCE against the 2% target to gauge central bank cut room.",
      "Watch 5Y5Y Breakeven & Cleveland Fed Nowcast as early radar for the next CPI surprise.",
      "Check Copper/Gold & energy to confirm reflation vs disinflation market pricing."
    ],
    nextSteps: [
      { pageId: "desk_commodities", labelId: "Meja Komoditas Fisik", labelEn: "Commodities Desk" },
      { pageId: "quant_events_audit", labelId: "Nowcast & Straddle CPI", labelEn: "Nowcast & CPI Straddle" }
    ]
  },
  macro_growth: {
    pageId: "macro_growth",
    trackId: "macro_plumbing",
    cadenceId: "Pra-NFP / Mingguan",
    cadenceEn: "Pre-NFP / Weekly",
    roleId: "Memverifikasi kesehatan ekonomi riil (Pilar D): CFNAI, Sahm Rule, klaim pengangguran ICSA/CCSA, dan triangulasi resesi.",
    roleEn: "Verifies real-economy momentum (Pillar D): CFNAI, Sahm Rule, ICSA/CCSA claims, and recession triangulation.",
    readOrderId: [
      "Cek CFNAI & GDPNow untuk menentukan apakah pertumbuhan akselerasi atau melambat.",
      "Pantau klaim ICSA/CCSA mingguan dan Sahm Rule sebagai alarm dini pelemahan tenaga kerja.",
      "Cocokkan arah Growth dengan Inflasi untuk memvalidasi Kuadran Dalio saat ini."
    ],
    readOrderEn: [
      "Check CFNAI & GDPNow to confirm whether real growth is accelerating or slowing.",
      "Monitor weekly ICSA/CCSA claims and Sahm Rule as early labor cracking alarms.",
      "Cross-check Growth against Inflation to validate the active Dalio Quadrant."
    ],
    nextSteps: [
      { pageId: "macro_compass", labelId: "Validasi Kuadran Dalio", labelEn: "Validate Dalio Quadrant" },
      { pageId: "risk_credit", labelId: "Cek Konfirmasi Kredit", labelEn: "Check Credit Stress" }
    ]
  },
  liq_global: {
    pageId: "liq_global",
    trackId: "macro_plumbing",
    cadenceId: "Mingguan (Jumat WIB)",
    cadenceEn: "Weekly (Fri WIB)",
    roleId: "Mengukur bahan bakar aset berisiko (Pilar E): Fed Net Liquidity (WALCL−TGA−RRP), neraca G3/G4, dan portofolio SOMA.",
    roleEn: "Measures risk-asset fuel (Pillar E): Fed Net Liquidity (WALCL−TGA−RRP), G3/G4 balance sheets, and SOMA ops.",
    readOrderId: [
      "Lihat tren 4W & 13W Fed Net Liquidity — penggerak utama BTC, ETH, dan ekuitas AS.",
      "Periksa apakah penarikan TGA atau habisnya ON RRP sedang menyedot likuiditas bank.",
      "Bandingkan dengan likuiditas global G4 (Fed+ECB+BoJ) agar tidak terjebak sinyal AS saja."
    ],
    readOrderEn: [
      "Read 4W & 13W Fed Net Liquidity trends — core tailwind/headwind for BTC, ETH, and US equities.",
      "Check whether TGA rebuilds or ON RRP drainage are siphoning bank reserves.",
      "Compare against G4 Global Liquidity (Fed+ECB+BoJ) to avoid US-only blind spots."
    ],
    nextSteps: [
      { pageId: "liq_plumbing", labelId: "Cek Pipa Repo SOFR", labelEn: "Repo Plumbing" },
      { pageId: "desk_crypto_inst", labelId: "Dampak ke Kripto", labelEn: "Crypto Institutional" }
    ]
  },
  liq_plumbing: {
    pageId: "liq_plumbing",
    trackId: "macro_plumbing",
    cadenceId: "Harian saat Stres",
    cadenceEn: "Daily Under Stress",
    roleId: "Radar dini krisis pendanaan dolar: spread repo SOFR−IORB, dispersi P1–P99, SRF, dan basis XCCY offshore.",
    roleEn: "Early alarm for USD funding stress: SOFR−IORB repo spread, P1–P99 dispersion, SRF usage, and offshore XCCY basis.",
    readOrderId: [
      "Periksa SOFR−IORB: di atas +5 bp mulai ketat (WATCH), di atas +10 bp = kelangkaan cadangan (BREAK).",
      "Cek penggunaan SRF dan dispersi repo P99 untuk melihat tekanan akhir kuartal/pajak.",
      "Pantau EUR/JPY XCCY basis untuk mendeteksi kelangkaan dolar di luar AS."
    ],
    readOrderEn: [
      "Check SOFR−IORB: above +5 bp signals tightening (WATCH), above +10 bp signals reserve scarcity (BREAK).",
      "Inspect SRF usage and P99 repo dispersion for quarter-end or tax-date funding pressure.",
      "Watch EUR/JPY XCCY basis to detect offshore USD dollar shortage."
    ],
    nextSteps: [
      { pageId: "desk_plumbing", labelId: "Meja Treasury & Basis", labelEn: "Treasury Plumbing Desk" },
      { pageId: "risk_credit", labelId: "Cek Spread Kredit", labelEn: "Credit Stress" }
    ]
  },
  liq_fiscal: {
    pageId: "liq_fiscal",
    trackId: "macro_plumbing",
    cadenceId: "Hari Lelang Treasury",
    cadenceEn: "Treasury Auction Days",
    roleId: "Melacak tekanan pasokan utang pemerintah: hasil lelang Treasury (tail & dealer take-down) dan beban bunga fiskal.",
    roleEn: "Tracks sovereign debt supply pressure: Treasury auction tails, primary dealer absorption, and fiscal interest burden.",
    readOrderId: [
      "Cek jadwal lelang 10Y/30Y mendatang dan persentase serapan Primary Dealer.",
      "Dealer take-down tinggi atau auction tail lebar menandakan permintaan lemah → yield naik.",
      "Pantau tren defisit fiskal AS sebagai pendorong struktural Term Premium dan Emas."
    ],
    readOrderEn: [
      "Check upcoming 10Y/30Y auctions and Primary Dealer take-down share.",
      "High dealer absorption or wide auction tails signal weak demand → upward yield pressure.",
      "Track US fiscal deficits as a structural driver of Term Premium and Gold."
    ],
    nextSteps: [
      { pageId: "macro_curve", labelId: "Efek ke Term Premium", labelEn: "Term Premium Curve" },
      { pageId: "desk_plumbing", labelId: "Primary Dealer FR2004", labelEn: "Primary Dealer Desk" }
    ]
  },
  risk_credit: {
    pageId: "risk_credit",
    trackId: "macro_plumbing",
    cadenceId: "Harian / Risk-Off",
    cadenceEn: "Daily / Risk-Off",
    roleId: "Barometer stres sistemik (Pilar F): HY/IG OAS, Fed EBP, NY Fed CMDI, dan sinyal veto defensif.",
    roleEn: "Systemic stress barometer (Pillar F): HY/IG OAS, Fed EBP, NY Fed CMDI, and defensive veto triggers.",
    readOrderId: [
      "Pantau HY OAS dan Fed EBP (> +0.50 pp adalah ambang bahaya kredit korporasi).",
      "Cek NY Fed CMDI dan kondisi perbankan untuk tahu apakah stres menyebar dari pasar ke ekonomi.",
      "Saat Pilar F jatuh ekstrem, aktifkan mode proteksi modal dan hormati Veto Kripto/Carry."
    ],
    readOrderEn: [
      "Watch HY OAS and Fed EBP (> +0.50 pp flags corporate credit stress).",
      "Check NY Fed CMDI and banking credit to see if market stress is spilling into credit supply.",
      "When Pillar F drops sharply, prioritize defense and respect Crypto/Carry vetoes."
    ],
    nextSteps: [
      { pageId: "risk_vol", labelId: "Cek Struktur Volatilitas", labelEn: "Volatility & Geopolitics" },
      { pageId: "quant_matrix", labelId: "Uji Stres Portofolio", labelEn: "CRO Portfolio Stress" }
    ]
  },
  risk_vol: {
    pageId: "risk_vol",
    trackId: "macro_plumbing",
    cadenceId: "Harian · 1 mnt",
    cadenceEn: "Daily · 1 min",
    roleId: "Membaca struktur ketakutan lintas pasar: VIX/VIX3M (contango vs backwardation), MOVE obligasi, Dollar Smile, dan GPR.",
    roleEn: "Reads cross-market fear structure: VIX/VIX3M term structure, bond MOVE, Dollar Smile, and geopolitical risk.",
    readOrderId: [
      "Cek rasio VIX/VIX3M: > 1.0 (backwardation) menandakan panik jangka pendek aktif.",
      "Pantau MOVE (volatilitas obligasi): lonjakan MOVE cepat menular ke ekuitas & FX carry.",
      "Lihat posisi Dollar Smile untuk tahu apakah USD menguat karena pertumbuhan atau panik."
    ],
    readOrderEn: [
      "Check VIX/VIX3M ratio: > 1.0 (backwardation) signals active near-term panic.",
      "Watch bond MOVE: spikes in Treasury volatility rapidly spill into equities & FX carry.",
      "Read Dollar Smile to distinguish growth-led USD strength from panic safe-haven bids."
    ],
    nextSteps: [
      { pageId: "quant_matrix", labelId: "HAR-RSV & Jump Model", labelEn: "HAR-RSV & Jump Risk" },
      { pageId: "flow_divergence", labelId: "Cek Crowding Pasar", labelEn: "Flow Divergence" }
    ]
  },
  events_calendar: {
    pageId: "events_calendar",
    trackId: "daily_routine",
    cadenceId: "Harian · 1 mnt",
    cadenceEn: "Daily · 1 min",
    roleId: "Mengunci jam rawan volatilitas dalam waktu WIB: jadwal rilis ekonomi, kejutan aktual vs konsensus (ESI), dan earnings.",
    roleEn: "Locks high-volatility event windows in WIB: economic releases, actual vs consensus surprises (ESI), and earnings.",
    readOrderId: [
      "Tandai jam rilis High-Impact hari ini (CPI/NFP/FOMC/lelang) sebelum menentukan ukuran lot.",
      "Cek arah Economic Surprise Index (ESI) untuk melihat negara mana yang terus mengejutkan naik.",
      "Jika ada rilis tier-1 dalam 24–48 jam, cek Pre-Event Straddle IV/RV sebelum entry."
    ],
    readOrderEn: [
      "Mark today's High-Impact WIB windows (CPI/NFP/FOMC/auctions) before sizing positions.",
      "Check Economic Surprise Index (ESI) trends to spot regions beating consensus.",
      "For tier-1 releases within 24–48h, inspect Pre-Event Straddle IV/RV before entering."
    ],
    nextSteps: [
      { pageId: "quant_events_audit", labelId: "Straddle IV/RV & Event", labelEn: "Straddle & Event Studies" },
      { pageId: "events_news", labelId: "Cek Arus Berita & Fed", labelEn: "News & Fed Comms" }
    ]
  },
  events_news: {
    pageId: "events_news",
    trackId: "daily_routine",
    cadenceId: "Harian · 2 mnt",
    cadenceEn: "Daily · 2 min",
    roleId: "Menangkap katalis berita real-time tanpa noise: kartu Breaking Catalyst terukur, sentimen per aset, dan nada pidato The Fed.",
    roleEn: "Captures real-time catalysts without noise: quantified Breaking Catalyst cards, per-asset sentiment, and Fed speech tone.",
    readOrderId: [
      "Periksa kartu Breaking Catalyst di atas: fokus pada katalis dengan kecepatan berita > 1.8x.",
      "Baca perubahan nada komunikasi The Fed (hawkish vs dovish) yang bisa memicu re-pricing 2Y.",
      "Filter headline per simbol fokusmu lalu cocokkan dengan konteks makro di Deep Dive."
    ],
    readOrderEn: [
      "Check Breaking Catalyst cards first: focus on catalysts with > 1.8x news velocity.",
      "Read Fed communication tone shifts (hawkish vs dovish) that re-price the 2Y yield.",
      "Filter headlines for your watchlist symbol and cross-check against Deep Dive context."
    ],
    nextSteps: [
      { pageId: "asset_deepdive", labelId: "Bedah Aset Terdampak", labelEn: "Deep Dive Asset" },
      { pageId: "overview", labelId: "Kembali ke Peta Transmisi", labelEn: "Back to Transmission Map" }
    ]
  },
  asset_deepdive: {
    pageId: "asset_deepdive",
    trackId: "daily_routine",
    cadenceId: "Sebelum Entry Trade",
    cadenceEn: "Pre-Trade Validation",
    roleId: "Halaman keputusan per instrumen (39 aset): menggabungkan Jalur Kausal, Shapley R², bias 1–5D vs 20D, dan kirim ke ΦARK Hub.",
    roleEn: "Per-instrument decision sheet (39 assets): combines Causal Path, Shapley R², 1–5D vs 20D bias, and ΦARK Hub handoff.",
    readOrderId: [
      "Baca Impact Causal Path Strip & status Veto untuk memastikan makro mendukung arah trademu.",
      "Cek daftar driver (MACRO / FLOW / INTEL) dan grafik harga EOD + overlay seri penggerak utama.",
      "Jika selaras, klik tombol kirim ke ΦARK Hub untuk mencatat Weekly/Daily Plan atau Journal."
    ],
    readOrderEn: [
      "Read the Impact Causal Path Strip & Veto status to confirm macro supports your trade direction.",
      "Review drivers (MACRO / FLOW / INTEL) and EOD price overlaid with top macro drivers.",
      "When aligned, click the ΦARK Hub bridge to log your Plan or Journal with full macro context."
    ],
    nextSteps: [
      { pageId: "quant_matrix", labelId: "Simulasi Risiko CRO", labelEn: "CRO Risk Check" },
      { pageId: "overview", labelId: "Lacak Mentah di Peta v3", labelEn: "Raw Trace on Map v3" }
    ]
  }
}
