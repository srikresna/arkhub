import type { PageStoryEntry } from "./pageStoryGuideCore"

export type ProStoryPageId =
  | "flow_divergence"
  | "flow_cot"
  | "flow_cme"
  | "flow_etf"
  | "flow_equity"
  | "flow_crypto"
  | "desk_plumbing"
  | "desk_global_fx"
  | "desk_commodities"
  | "desk_crypto_inst"
  | "quant_matrix"
  | "quant_events_audit"
  | "quant_analogues"
  | "quant_seasonality"
  | "quant_formula_api"

export const PRO_PAGE_STORIES: Readonly<Record<ProStoryPageId, PageStoryEntry>> = {
  flow_divergence: {
    pageId: "flow_divergence",
    trackId: "inst_flows",
    cadenceId: "2× Seminggu · 2 mnt",
    cadenceEn: "2× Weekly · 2 min",
    roleId: "Pintu masuk utama grup Flow: membandingkan posisi institusi (Smart Money) vs spekulan ritel untuk mendeteksi crowding.",
    roleEn: "Primary entry point for Institutional Flows: compares Smart Money positioning vs retail crowding to spot contrarian traps.",
    readOrderId: [
      "Cari aset dengan jarak skor Institusi vs Ritel paling lebar (divergensi ekstrem).",
      "Gunakan sinyal ini sebagai filter konfirmasi: hindari mengejar breakout saat ritel sudah penuh.",
      "Klik aset paling divergen untuk mengecek detail kontrak COT dan opsi CME."
    ],
    readOrderEn: [
      "Scan for assets with the widest Institutional vs Retail positioning gap (extreme divergence).",
      "Use as a confirmation filter: avoid chasing breakouts when retail is maximally crowded.",
      "Click the most divergent asset to inspect detailed COT contracts and CME options."
    ],
    nextSteps: [
      { pageId: "flow_cot", labelId: "Rincian CFTC COT", labelEn: "CFTC COT Breakdown" },
      { pageId: "flow_cme", labelId: "Cek Dinding OI CME", labelEn: "CME Futures & OI" }
    ]
  },
  flow_cot: {
    pageId: "flow_cot",
    trackId: "inst_flows",
    cadenceId: "Mingguan (Sabtu WIB)",
    cadenceEn: "Weekly (Sat WIB)",
    roleId: "Membedah laporan CFTC COT (Leveraged Funds, Asset Manager, Commercials) dengan normalisasi Z-score 52 minggu.",
    roleEn: "Dissects CFTC COT positioning (Leveraged Funds, Asset Managers, Commercials) with 52-week Z-score normalization.",
    readOrderId: [
      "Pilih kontrak aset lalu bandingkan posisi bersih Asset Manager vs Leveraged Funds.",
      "Perhatikan Z-52W di atas +2.0 atau di bawah -2.0 sebagai zona rawan pembalikan / squeeze.",
      "Cek apakah perubahan mingguan (ΔNet) searah dengan bias makro 20D."
    ],
    readOrderEn: [
      "Select an asset contract and compare Asset Manager vs Leveraged Funds net positioning.",
      "Flag 52W Z-scores beyond +2.0 or -2.0 as crowded squeeze / reversal risk zones.",
      "Verify whether weekly net flow (ΔNet) confirms or contradicts the 20D macro bias."
    ],
    nextSteps: [
      { pageId: "flow_cme", labelId: "Konfirmasi OI Harian CME", labelEn: "Daily CME OI Flow" },
      { pageId: "asset_deepdive", labelId: "Kembali ke Deep Dive", labelEn: "Asset Deep Dive" }
    ]
  },
  flow_cme: {
    pageId: "flow_cme",
    trackId: "inst_flows",
    cadenceId: "Harian · 2 mnt",
    cadenceEn: "Daily · 2 min",
    roleId: "Membaca struktur harian pasar berjangka & opsi CME: 4-kuadran Harga×OI, dinding Call/Put, MaxPain, dan CVOL Skew.",
    roleEn: "Reads daily futures & options structure: Price×OI 4-quadrant flow, Call/Put OI walls, MaxPain, and CVOL Skew.",
    readOrderId: [
      "Cek kuadran Harga×OI: Harga naik + OI naik = akumulasi long baru; Harga naik + OI turun = short covering.",
      "Perhatikan level dinding Call/Put OI & MaxPain sebagai magnet/penahan harga mingguan.",
      "Baca CVOL Skew & GEX untuk tahu apakah dealer menahan harga (pos gamma) atau mempercepat tren."
    ],
    readOrderEn: [
      "Read Price×OI quadrant: Price up + OI up = fresh longs; Price up + OI down = short covering.",
      "Note Call/Put OI walls & MaxPain as weekly price magnets or resistance/support pins.",
      "Check CVOL Skew & GEX to see if dealers dampen swings (pos gamma) or accelerate moves."
    ],
    nextSteps: [
      { pageId: "quant_matrix", labelId: "0DTE Charm/Vanna", labelEn: "0DTE Charm/Vanna" },
      { pageId: "flow_etf", labelId: "Cek Arus Spot ETF", labelEn: "Spot ETF Flows" }
    ]
  },
  flow_etf: {
    pageId: "flow_etf",
    trackId: "inst_flows",
    cadenceId: "Harian · 2 mnt",
    cadenceEn: "Daily · 2 min",
    roleId: "Melacak arus dana riil Spot ETF (BTC/ETH/GLD/SLV) dan cadangan fisik bank sentral (PBoC/TIC/LBMA/LME).",
    roleEn: "Tracks real capital flows in Spot ETFs (BTC/ETH/GLD/SLV) and sovereign physical reserves (PBoC/TIC/LBMA/LME).",
    readOrderId: [
      "Cek arus bersih 5D Spot ETF (inflow vs outflow) untuk validasi permintaan institusi riil.",
      "Pantau akumulasi emas PBoC & cadangan fisik sebagai lantai struktural logam mulia.",
      "Bandingkan tren arus ETF vs pergerakan harga untuk mendeteksi distribusi diam-diam."
    ],
    readOrderEn: [
      "Check 5D net Spot ETF inflows vs outflows to validate real institutional demand.",
      "Track PBoC gold buying & physical vaults as a structural floor for precious metals.",
      "Compare ETF flow trends against price to detect stealth distribution or accumulation."
    ],
    nextSteps: [
      { pageId: "desk_commodities", labelId: "Gudang COMEX & Energi", labelEn: "COMEX & Energy Desk" },
      { pageId: "desk_crypto_inst", labelId: "Meja Kripto Institusi", labelEn: "Crypto Inst Desk" }
    ]
  },
  flow_equity: {
    pageId: "flow_equity",
    trackId: "inst_flows",
    cadenceId: "Harian · 2 mnt",
    cadenceEn: "Daily · 2 min",
    roleId: "Mengukur kesehatan internal saham AS (ES1/NQ1): breadth pasar, FINRA dark pool short ratio, rotasi sektor, dan SEC Form 4.",
    roleEn: "Measures US equity internals (ES1/NQ1): market breadth, FINRA dark pool short volume, sector rotation, and SEC Form 4.",
    readOrderId: [
      "Cek breadth & rotasi sektor untuk memastikan reli ES1/NQ1 sehat dan bukan ditopang segelintir saham.",
      "Pantau FINRA dark pool short ratio ekstrem sebagai indikasi lindung nilai atau akumulasi institusi.",
      "Lihat SEC Form 4 cluster buying sebagai konfirmasi keyakinan manajemen korporasi."
    ],
    readOrderEn: [
      "Check breadth & sector clock to verify ES1/NQ1 rallies are broad rather than narrow.",
      "Watch extreme FINRA dark pool short ratios for institutional hedging or accumulation.",
      "Check SEC Form 4 cluster buying for corporate insider conviction."
    ],
    nextSteps: [
      { pageId: "asset_deepdive", labelId: "Bedah ES1 / NQ1", labelEn: "ES1 / NQ1 Deep Dive" },
      { pageId: "quant_matrix", labelId: "CRO & GEX Ekuitas", labelEn: "Equity CRO & GEX" }
    ]
  },
  flow_crypto: {
    pageId: "flow_crypto",
    trackId: "inst_flows",
    cadenceId: "Harian (Trader Kripto)",
    cadenceEn: "Daily (Crypto Focus)",
    roleId: "Memantau leverage pasar derivatif kripto: perpetual funding rate, basis, open interest, likuidasi paksa, dan CVD.",
    roleEn: "Monitors crypto derivatives leverage: perpetual funding rates, basis, open interest, forced liquidations, and CVD.",
    readOrderId: [
      "Cek funding rate & basis untuk mendeteksi leverage long/short yang terlalu panas.",
      "Pantau lonjakan likuidasi paksa + CVD sebagai tanda kapitulasi atau squeeze jangka pendek.",
      "Selalu cocokkan dengan Veto Likuiditas Kripto sebelum masuk posisi melawan rezim."
    ],
    readOrderEn: [
      "Check funding rates & basis to spot overheated long/short leverage.",
      "Watch forced liquidation spikes + CVD for short-term capitulation or squeezes.",
      "Always verify the Crypto Liquidity Veto before taking counter-regime exposure."
    ],
    nextSteps: [
      { pageId: "desk_crypto_inst", labelId: "Meja Kripto Institusi", labelEn: "Crypto Inst Desk" },
      { pageId: "liq_global", labelId: "Cek Fed Net Liquidity", labelEn: "Fed Net Liquidity" }
    ]
  },
  desk_plumbing: {
    pageId: "desk_plumbing",
    trackId: "specialist_desks",
    cadenceId: "Mingguan / Stres Repo",
    cadenceEn: "Weekly / Repo Stress",
    roleId: "Meja spesialis obligasi & basis-trade: OFR Repo trio, inventori Primary Dealer FR 2004, VVIX/COR1M, dan COT Rates.",
    roleEn: "Specialist rates & basis-trade desk: OFR Repo trio, Primary Dealer FR 2004 inventory, VVIX/COR1M, and Rates COT.",
    readOrderId: [
      "Cek OFR Repo trio & posisi inventory dealer FR 2004 untuk membaca kapasitas neraca Wall Street.",
      "Pantau VVIX & COR1M guna mendeteksi risiko unwind basis-trade yang bisa memicu volatilitas mendadak.",
      "Gunakan saat spread SOFR−IORB melebar atau menjelang lelang Treasury besar."
    ],
    readOrderEn: [
      "Check OFR Repo trio & FR 2004 dealer inventory to gauge Wall Street balance-sheet capacity.",
      "Watch VVIX & COR1M to spot basis-trade unwind risks that trigger sudden vol spikes.",
      "Prioritize this desk whenever SOFR−IORB widens or ahead of major Treasury supply."
    ],
    nextSteps: [
      { pageId: "desk_global_fx", labelId: "Meja G8 FX & CB", labelEn: "G8 FX & CB Desk" },
      { pageId: "macro_curve", labelId: "Kurva Obligasi", labelEn: "Yield Curve" }
    ]
  },
  desk_global_fx: {
    pageId: "desk_global_fx",
    trackId: "specialist_desks",
    cadenceId: "Harian (Trader FX G8)",
    cadenceEn: "Daily (G8 FX Focus)",
    roleId: "Meja spesialis 28 pasangan FX G8: skor 8 bank sentral, BoJ/BoE Deep Watch, heatmap 8×8, XCCY basis, dan risiko intervensi.",
    roleEn: "Specialist 28-pair G8 FX desk: 8-CB scorecard, BoJ/BoE Deep Watch, 8×8 heatmap, XCCY basis, and intervention radar.",
    readOrderId: [
      "Mulai di tab 'Skor CB & Jalur Rate' + kartu BoJ/BoE Deep Watch untuk menemukan mata uang paling hawkish vs dovish.",
      "Buka tab 'Heatmap 8×8' untuk langsung memilih pasangan cross terbaik (Strong vs Weak CB).",
      "Cek tab 'Intervensi SNB / MoF' sebelum trading USDJPY atau USDCHF di level ekstrem."
    ],
    readOrderEn: [
      "Start on 'CB Scorecard' + BoJ/BoE Deep Watch to pair the most hawkish vs most dovish currencies.",
      "Open '8×8 Heatmap' to pick the cleanest cross-currency expression (Strong vs Weak CB).",
      "Check 'SNB / MoF Intervention' before trading USDJPY or USDCHF near extreme levels."
    ],
    nextSteps: [
      { pageId: "asset_deepdive", labelId: "Bedah Pair FX Pilihan", labelEn: "Deep Dive FX Pair" },
      { pageId: "desk_commodities", labelId: "Meja Komoditas Fisik", labelEn: "Commodities Desk" }
    ]
  },
  desk_commodities: {
    pageId: "desk_commodities",
    trackId: "specialist_desks",
    cadenceId: "Mingguan (Rabu EIA)",
    cadenceEn: "Weekly (Wed EIA)",
    roleId: "Meja spesialis Emas, Perak, Tembaga & Minyak: Oil Physical Balance, stok EIA 5Y musiman, gudang COMEX, dan kurva basis.",
    roleEn: "Specialist Metals & Energy desk: Oil Physical Balance, EIA 5Y seasonal stocks, COMEX vaults, and basis-momentum curves.",
    readOrderId: [
      "Cek kartu Oil Physical Balance (ketat vs surplus fisik) dan stok mingguan EIA vs rata-rata 5 tahun.",
      "Untuk Emas/Perak/Tembaga, pantau rasio COMEX Registered vs Eligible dan pengiriman fisik.",
      "Konfirmasi dengan kurva backwardation/contango (RNSK & Basis-Mom) sebelum entry swing."
    ],
    readOrderEn: [
      "Read Oil Physical Balance (tight vs loose physical) and weekly EIA stocks vs 5-year seasonal norms.",
      "For Gold/Silver/Copper, monitor COMEX Registered vs Eligible ratios and physical deliveries.",
      "Confirm with curve backwardation/contango (RNSK & Basis-Mom) before entering swings."
    ],
    nextSteps: [
      { pageId: "asset_deepdive", labelId: "Bedah XAU / CL1 / HG1", labelEn: "Deep Dive Metals/Oil" },
      { pageId: "flow_etf", labelId: "Arus ETF & PBoC", labelEn: "ETF & PBoC Flows" }
    ]
  },
  desk_crypto_inst: {
    pageId: "desk_crypto_inst",
    trackId: "specialist_desks",
    cadenceId: "Harian (Trader Kripto)",
    cadenceEn: "Daily (Crypto Focus)",
    roleId: "Meja spesialis BTC & ETH institusional: Deribit DVOL/VRP/RR25, pertumbuhan stablecoin (Fiat vs USDe), MVRV on-chain, dan COT.",
    roleEn: "Institutional BTC & ETH desk: Deribit DVOL/VRP/RR25, Fiat vs USDe stablecoin liquidity, on-chain MVRV, and COT.",
    readOrderId: [
      "Cek pertumbuhan suplai Stablecoin & Spot ETF flow sebagai pengukur arus modal segar ke kripto.",
      "Pantau DVOL, VRP, dan skew RR25 untuk tahu apakah opsi sedang mahal atau murah untuk hedging.",
      "Gunakan MVRV & Puell on-chain sebagai kompas valuasi siklus menengah BTC."
    ],
    readOrderEn: [
      "Check Stablecoin supply growth & Spot ETF flows to measure fresh institutional capital entering crypto.",
      "Monitor DVOL, VRP, and RR25 skew to see whether options are rich or cheap for hedging.",
      "Use on-chain MVRV & Puell multiples as medium-cycle valuation anchors for BTC."
    ],
    nextSteps: [
      { pageId: "liq_global", labelId: "Cek Fed Net Liquidity", labelEn: "Fed Net Liquidity" },
      { pageId: "asset_deepdive", labelId: "Bedah BTC / ETH", labelEn: "Deep Dive BTC / ETH" }
    ]
  },
  quant_matrix: {
    pageId: "quant_matrix",
    trackId: "quant_lab",
    cadenceId: "Harian / Sizing Portofolio",
    cadenceEn: "Daily / Portfolio Sizing",
    roleId: "Pusat kuantitatif risiko & volatilitas: CRO Portfolio Stress, Korelasi 14×14, GFEVD Spillover, HAR-RSV/CJM, dan 0DTE Charm/Vanna.",
    roleEn: "Quantitative risk & vol hub: CRO Portfolio Stress, 14×14 Correlation, GFEVD Spillover, HAR-RSV/CJM, and 0DTE Charm/Vanna.",
    readOrderId: [
      "Jika punya posisi aktif di Hub, buka tab 'CRO Portofolio' dulu untuk cek konsentrasi & VaR.",
      "Di tab 'Korelasi & Lead-Lag', cek pergeseran korelasi (Regime Breaks) & peta penularan GFEVD.",
      "Di tab 'Sistemik', pantau HAR-RSV/CJM Jump Risk & 0DTE Charm/Vanna untuk atur stop & sizing intraday."
    ],
    readOrderEn: [
      "With open trades in Hub, open 'CRO Portfolio' first to check concentration & VaR.",
      "On 'Correlation & Lead-Lag', check correlation regime breaks & GFEVD spillover.",
      "On 'Systemic', review HAR-RSV/CJM Jump Risk & 0DTE Charm/Vanna to calibrate stops & sizing."
    ],
    nextSteps: [
      { pageId: "quant_events_audit", labelId: "Straddle IV/RV & Audit", labelEn: "Straddle & Signal Audit" },
      { pageId: "overview", labelId: "Kembali ke Peta Transmisi", labelEn: "Back to Transmission Map" }
    ]
  },
  quant_events_audit: {
    pageId: "quant_events_audit",
    trackId: "quant_lab",
    cadenceId: "Pra-Rilis Besar / Bulanan",
    cadenceEn: "Pre-Event / Monthly Audit",
    roleId: "Mengukur ekspektasi pasar sebelum rilis besar & memverifikasi akurasi model: Straddle IV/RV, Residual Nowcast, Event Studies, dan Walk-Forward IC.",
    roleEn: "Measures pre-event market pricing & verifies model accuracy: Straddle IV/RV, Residual Nowcast, Event Studies, and Walk-Forward IC.",
    readOrderId: [
      "Sebelum CPI/NFP/FOMC, cek Pre-Event Straddle IV/RV & Residual Nowcast untuk tahu apakah opsi terlalu mahal/murah.",
      "Gunakan Event Studies untuk melihat reaksi historis D0/D+1/D+5 saat data aktual meleset dari konsensus.",
      "Tinjau Walk-Forward Audit (IC & Sharpe live) secara berkala untuk memvalidasi edge model."
    ],
    readOrderEn: [
      "Before CPI/NFP/FOMC, read Pre-Event Straddle IV/RV & Residual Nowcast to spot rich vs cheap event vol.",
      "Use Event Studies to inspect historical D0/D+1/D+5 reactions to macro surprises.",
      "Review Walk-Forward Audit (live IC & Sharpe) periodically to verify ongoing model edge."
    ],
    nextSteps: [
      { pageId: "events_calendar", labelId: "Cek Jam Rilis WIB", labelEn: "WIB Event Schedule" },
      { pageId: "quant_analogues", labelId: "Cek Analog Historis", labelEn: "Historical Analogues" }
    ]
  },
  quant_analogues: {
    pageId: "quant_analogues",
    trackId: "quant_lab",
    cadenceId: "Mingguan / Transisi Rezim",
    cadenceEn: "Weekly / Regime Shifts",
    roleId: "Mencari kembaran sejarah makro 1973–2026 berdasarkan vektor 6 Pilar saat ini dan memantau tren Shapley R² historis.",
    roleEn: "Finds closest historical macro regimes (1973–2026) matching today's 6-Pillar vector plus rolling Shapley R² history.",
    readOrderId: [
      "Jalankan pencarian analog default (vektor 6 Pilar live) untuk melihat 5 periode sejarah paling mirip.",
      "Bandingkan return aset 20D/60D setelah periode analog tersebut sebagai cek kewarasan ekspektasi.",
      "Cek grafik Rolling Shapley R² untuk tahu apakah faktor penggerak aset sedang berganti."
    ],
    readOrderEn: [
      "Run the live 6-Pillar vector analogue search to surface the 5 closest historical macro periods.",
      "Compare 20D/60D forward asset returns from those analogues as a regime sanity check.",
      "Inspect Rolling Shapley R² to see whether an asset's dominant macro driver is shifting."
    ],
    nextSteps: [
      { pageId: "quant_seasonality", labelId: "Cek Musiman 10–30Y", labelEn: "10–30Y Seasonality" },
      { pageId: "macro_compass", labelId: "Kembali ke 6 Pilar", labelEn: "Back to 6 Pillars" }
    ]
  },
  quant_seasonality: {
    pageId: "quant_seasonality",
    trackId: "quant_lab",
    cadenceId: "Awal Bulan / Tie-Breaker",
    cadenceEn: "Monthly / Tie-Breaker",
    roleId: "Peta kecenderungan musiman 10–30 tahun lintas aset — pakai sebagai tie-breaker/konfirmasi timing, bukan sinyal tunggal.",
    roleEn: "10–30 year cross-asset seasonality map — use as a timing tie-breaker, never as a standalone entry trigger.",
    readOrderId: [
      "Baca heatmap bulanan untuk melihat bulan dengan win-rate & return median historis terkuat.",
      "Bandingkan jalur YTD tahun ini terhadap kurva musiman rata-rata 10–30 tahun.",
      "Gunakan hanya saat arah musiman sejalan dengan makro 20D dan arus institusi."
    ],
    readOrderEn: [
      "Scan the monthly heatmap for months with the strongest historical win-rate & median return.",
      "Compare this year's YTD path against the 10–30Y seasonal composite curve.",
      "Apply only when seasonal bias aligns with the 20D macro regime and institutional flows."
    ],
    nextSteps: [
      { pageId: "asset_deepdive", labelId: "Validasi di 39 Aset", labelEn: "Validate on 39 Assets" },
      { pageId: "quant_formula_api", labelId: "Lab Formula & API", labelEn: "Formula & API Lab" }
    ]
  },
  quant_formula_api: {
    pageId: "quant_formula_api",
    trackId: "quant_lab",
    cadenceId: "Riset Kustom / Power User",
    cadenceEn: "Custom Research / Pro",
    roleId: "Meja riset mandiri: buat spread makro kustom (DSL), audit revisi data ALFRED (first vs realtime), dan ekspor data Parquet/Quant API.",
    roleEn: "Self-serve quant lab: build custom macro spreads (DSL), audit ALFRED data revisions (first vs realtime), and export Parquet/API.",
    readOrderId: [
      "Gunakan Formula Lab untuk menguji rasio/spread kustom (mis. Copper/Gold atau spread yield 2 negara) + korelasinya ke aset.",
      "Gunakan tab Revisi ALFRED untuk memastikan sinyal indikator makro tidak menipu akibat revisi data.",
      "Buat Quant API Token / ekspor Parquet jika ingin mengolah data di Python/Jupyter milikmu."
    ],
    readOrderEn: [
      "Use Formula Lab to test custom macro spreads (e.g., Copper/Gold or 2-country yield spreads) against target assets.",
      "Use ALFRED Revisions to ensure macro signals weren't distorted by retroactive data revisions.",
      "Generate a Quant API Token or Parquet export to run custom research in Python/Jupyter."
    ],
    nextSteps: [
      { pageId: "catalog", labelId: "Cari ID Seri di Katalog", labelEn: "Find Series IDs" },
      { pageId: "quant_matrix", labelId: "Kembali ke Matriks Quant", labelEn: "Back to Quant Matrix" }
    ]
  }
}
