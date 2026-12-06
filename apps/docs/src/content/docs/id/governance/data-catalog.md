---
title: "Hierarki Sumber Tier 0–2 & Jeda Publikasi"
description: "Sumber resmi primer Tier-0 lintas 30+ penyedia, validasi silang Tier-1, telemetri pasar sekunder Tier-2, 1.271 seri aktif live (1.200+) lintas 28 domain mentah, dan jeda publikasi."
---

ΦARK WATCH memantau **1.271 seri aktif live makroekonomi, likuiditas, bank sentral global (8 CB G8 / 39 CB Global + 13/13 umpan RSS resmi CB), arus modal, positioning, GEX opsi, derivatif kripto, komoditas fisik, struktur ekuitas, dan siklus korporasi (1.200+)** lintas **28 domain mentah institusional** dan **30+ penyedia resmi dan institusional**, diatur dalam hierarki sumber Tier 0–2 secara ketat. [Telusuri seluruh 1.271 seri live pada Katalog Data ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)

## Tier-0 · Resmi Bank Sentral, Regulator & Lembaga Statistik

Sumber kebenaran primer untuk seluruh angka makro, kurva obligasi, neraca bank sentral, lelang fiskal, positioning COT, short volume Reg SHO, dan transaksi insider.

| Penyedia | Cakupan Dataset |
|---|---|
| **Federal Reserve Board (federalreserve.gov)** | EBP, GZ Spread, FCI-G 1Y/3Y, FOMC SEP/Minutes/PressConf, Beige Book, SLOOS, SCOOS, FSR |
| **Federal Reserve Bank of New York (newyorkfed.org)** | SOMA CUSIP/Agency, Desk Ops, Primary Dealers, SOFR/EFFR, ACM Term Premia, HLW/LW r*, MCT, GSCPI, HHDC, SCE, Empire Mfg |
| **FRED & ALFRED (St. Louis Fed)** | DGS1MO/3MO/6MO/1/2/10/30, DFII5/10/20/30, CPI/PCE, CFNAI, Sahm, ICSA/CCSA, WALCL, WRESBAL, RRP, ANFCI, H.10 FX, Swap Likuiditas CB (FRED:SWPT), Dolar AFE/EME (DTWEXAFEGS, DTWEXEMEGS), Weekly Economic Index (FRED:WEI), St. Louis Fed Economic News Index (FRED:STLENI), Dallas Fed Mfg (FRED:BACTSAMFRBDAL), HY CCC & BB OAS (FRED:BAMLH0A3HYC, FRED:BAMLH0A1HYBB -> DIY:HY_CCC_BB_SPREAD jendela-z 252H), Industri/Kargo + 9 Class-A First-Print Vintages |
| **Regional Federal Reserve Banks (Richmond Fed & Kansas City Fed)** | Survei Manufaktur Distrik Bulanan (RICHMOND:MFG_COMPOSITE, NEW_ORDERS, SHIPMENTS, EMPLOYMENT, PRICES_PAID_NSA; KCFED:MFG_COMPOSITE, NEW_ORDERS, PRICES_PAID) yang digabungkan bersama Empire, Philly & Dallas menjadi Komposit Manufaktur Regional Fed 5 Distrik (DIY:REGIONAL_FED_MFG_5) |
| **Office of Financial Research (OFR · US Treasury)** | Short-Term Funding Monitor Trio Repo (suku bunga/volume DVP Bilateral, GCF & Tri-Party), US Money Market Fund Monitor (AUM MMF & repo tersponsor FICC), serta Financial Stress Index (FSI) 5 kategori aditif |
| **US Treasury FiscalData, TIC & OFAC** | TGA Harian, Lelang Treasury (1979+), Neraca Fiskal Monthly Treasury Statement (MTS), Alokasi Kelas Investor Lelang 10Y/30Y, Kepemilikan & Arus Modal Bersih UST Asing Resmi vs Swasta US Treasury TIC Bulanan termasuk Arus Ekuitas, Obligasi Korporasi & Agensi (slt_table1), serta Kapal & Tonase Tanker Armada Bayangan Sanksi OFAC SDN |
| **CFTC Socrata & Swaps Report, FINRA, SEC EDGAR, SAFE (PBoC)** | 31 Kontrak CFTC COT Aktif (TFF & Disaggregated termasuk Brent 06765T), Agregat Notional Bruto/Bersih CDS Korporasi Mingguan CFTC (HY & IG), Volume Short Dark-Pool FINRA Reg SHO & DIY DIX Konstituen, Margin Debt FINRA Bulanan (1997–2026) & Short Interest, Transaksi Insider SEC Form 4, dan Cadangan Emas Resmi Tiongkok |
| **Investment Company Institute (ICI Weekly Flows)** | Estimasi Arus Dana Gabungan Mingguan Reksa Dana & ETF AS Resmi ($M, diparsing ketat pada blok mingguan): ICI:FLOW_TOTAL_M, EQ_DOM_M, EQ_WORLD_M, BOND_TAXABLE_M, BOND_MUNI_M, HYBRID_M & COMMOD_M |
| **ECB Data Portal (European Central Bank)** | Likuiditas Berlebih Eurosystem penuh, Kurva Yield AAA & Sovereign (Bund, BTP), Agregat Moneter M3 YoY, HICP Utama & Inti YoY, €STR, serta ECB Wage Tracker (EWT: INWS, INWX, INWR) dengan pemisahan Point-in-Time ketat antara histori terealisasi (ts <= hari ini) dan panduan kontrak ke depan (ts > hari ini) |
| **BoE IADB, UK ONS, JSDA & Japan MoF / Bank of Japan** | SONIA, Kurva Spot BoE SONIA OIS (1B–2T bootstrap SVD log-DF kontinu), Kurva Gilt, UK_BEI_10Y, Persetujuan KPR & M4; UK ONS Inflasi Jasa, Upah Reguler & PSNB; JSDA Tokyo GC Repo Rate (TRR ON–1T + basis specialness); Kurva JGB MoF 1Y–30Y, Arus Mingguan MoF Jepang & Histori Intervensi FX, Suku Bunga Call & Basis Moneter BoJ YoY |
| **RBA (Australia), Bank of Canada (Valet), Swiss National Bank (SNB) & RBNZ (New Zealand)** | Umpan resmi suku bunga pendek, kurva, Terms of Trade & intervensi G8: Tabel Statistik RBA F1/F17/I2 (RBA:FIRMM*, RBA:FZCY*, RBA:ICP_*), BoC Valet (BOC:CORRA, BOC:TARGET_RATE, BOC:GOC_2Y, BOC:BCPI_*), SNB SARON overnight (H0), forward SARON H2–H5 & Sight Deposits Mingguan (SNB:SIGHT_DEPOSITS_TOTAL), serta RBNZ OCR, BKBM & ToT Komoditas untuk Matriks Kebijakan 8 CB G8 & 39 CB Global plus 13/13 umpan RSS resmi bank sentral |
| **BIS SDMX v2 & OECD SDMX (alat inspeksi terminal)** | BIS Global Liquidity Indicators (GLI USD/EUR/JPY), Real Effective Exchange Rates (REER US/EU/JP/CN/GB), Credit-to-GDP Gaps, Debt Service Ratios (DSR), Impuls Kredit Tiongkok Biggs–Mayer–Pick (2010) eksak yang memadukan stok WS_TC XDC (GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC) & rasio % PDB (770) ke DIY:CN_CREDIT_IMPULSE_GDP_PCT, serta OECD Composite Leading Indicators (alat inspeksi terminal) Bulanan & Difusi Global (DIY:OECD_CLI_DIFFUSION_PCT) |
| **IMF SDMX 3.0 (International Monetary Fund)** | Porsi Cadangan Devisa Global COFER Kuartalan (USD, EUR, JPY, GBP, CNY) dan Cadangan Emas Fisik Bank Sentral Resmi IRFCL Bulanan (Metrik Ton) |
| **US Energy Information Administration (EIA API v2)** | 15 seri aktif mingguan minyak bumi, gas alam & neraca global: Minyak Mentah Komersial, Cushing, Cadangan Minyak Strategis (WCSSTUS1), Bensin, Distilat, Penyimpanan Gas Alam, Output AS/Utilisasi Kilang/Ekspor/Permintaan WPSR, serta Neraca Minyak Global & Kapasitas Cadangan OPEC STEO (batas PIT ketat) |

## Tier-1 · Provider Berbayar (Cross-Validation, Failover & sumber data Unik)

Digunakan untuk validasi silang harga/yield, failover redundan, dan sumber data yang tidak tersedia gratis secara terstruktur (kalender ekonomi/earnings, CMDI mingguan, harga EOD terkurasi).

| Penyedia | Cakupan Dataset |
|---|---|
| **EODHD** | Corporate Market Distress Index (CMDI 2005+), Spread Stres Pendanaan, Baltic Dry Index, Harga EOD Logam/FX/Kripto, CDS & Premi Risiko Sovereign 10 Negara (EODHD:SOV_CDS_*, SOV_RISK_PREM_*), 8 Kurva.GBOND 2Y/30Y Diperluas (CN2Y, CN30Y, CH2Y, DE2Y, IT2Y, FR2Y, UK2Y, JP2Y), 28 Pasangan FX G8 & Cross CNY, Kalender Kejutan Ekonomi Multi-Negara 22 Ekonomi (ESI:* + PMI/TSF Tiongkok CAL_CN:* + Tokyo Core CPI CAL_JP:TOKYO_CORE_CPI_YOY), serta Breadth & Momentum Revisi EPS NTM 11 Sektor |
| **Financial Modeling Prep (FMP)** | Kalender Ekonomi & Earnings, Validasi Silang COT, Probabilitas Resesi (Chauvet–Piger), Harga EOD Ekuitas/Indeks, Forward NTM P/E & Forward ERP Top-50 S&P 500 Berbobot Kapitalisasi (vs 10Y & DFII10), Difusi Upgrade Konsensus Sell-Side & Implied Upside, Arus 44 ETF Lintas Aset & Global/FX/EM (termasuk 14 ETF Global/EM: FXE, FXY, FXB, FXA, FXI, KWEB, MCHI, EEM, EZU, EWJ, EWG, EWU, EWA, EWC), serta Dekomposisi Lompatan Event Intraday 08:30 / 14:00 ET |

## Tier-2 · Gray-Zone & Sekunder (Wajib Degradable: Tidak Pernah Jadi Basis Tunggal)

Dapat berhenti sementara akibat proteksi bot atau perubahan markup; seluruh pipeline wajib degradable tanpa menjatuhkan sistem dan tidak pernah dijadikan satu-satunya landasan keputusan.

| Penyedia | Cakupan Dataset |
|---|---|
| **CME Group & QuikStrike** | Settlement Futures, Total VOI, PCR/MaxPain Opsi per Strike, Black-76 Dealer GEX lintas 16 Produk CME termasuk 6 Permukaan Opsi FX CME (EUU/6E, JPU/6J, GBU/6B, ADU/6A, CAU/6C, CHU/6S), Permukaan CVOL 20 Produk, serta Validasi Silang FedWatch |
| **Farside Investors, CNN Fear & Greed, Yahoo Finance, LBMA/LME** | Spot BTC/ETH ETF Flows, Retail Contrarian Sentiment, MOVE Bond Vol & EOD Price Fallback, London Vault & LME Monthly Copper Stocks |
| **CFETS (China Foreign Exchange Trade System)** | Kurs Tengah Harian Resmi USD/CNY (CFETS:USDCNY_FIX), Divergensi Fixing vs Spot (DIY:CNY_FIX_SPOT_DIV_PIPS), dan Basis CNH − CNY Lepas Pantai vs Domestik (DIY:CNH_CNY_BASIS_PIPS); telemetri Tier-2 yang wajib degradable |
| **Zillow Research (US Observed Rent Index · ZORI)** | Indeks Sewa Teramati Nasional AS Bulanan Zillow (ZILLOW:US_ZORI, ZILLOW:US_ZORI_YOY_PCT, ZILLOW:US_ZORI_3M_ANN_PCT), berfungsi sebagai indikator pendahulu 9–12 bulan bagi inflasi CPI Shelter AS |
| **Deribit Public v2** | Permukaan Opsi BTC & ETH: DVOL 30H, Skew Risk-Reversal 25-Delta (7H/30H/90H), Kemiringan Tenor (30H−7H, 90H−30H), Max Pain Open Interest & Volatility Risk Premium (VRP) Linier 30H |
| **Coin Metrics Community v4** | Valuasi & Siklus Jaringan On-Chain BTC & ETH: Rasio MVRV (Z-Score 365H), Alamat Aktif, HashRate, Puell Multiple, Hash Ribbons & % Suplai di Bursa |
| **COMEX Daily Stocks & Delivery Notices (CME Group)** | Stok Gudang Fisik Harian Registered vs Eligible Emas, Perak, dan Tembaga serta Laporan Issues & Stops Pengiriman MTD COMEX/NYMEX |
| **Hyperliquid, DeFiLlama, Ultrasound, Blobscan, Mempool & Alternative.me** | Funding Perpetual Multi-Venue (BinPerp, BybitPerp, HlPerp + COMPOSITE), TVL/Biaya/DEX/APR Lido stETH ETH & L2, Pembakaran Suplai ETH, Biaya Blob L2, Mempool/Kesulitan BTC & Crypto Fear & Greed |
| **Baker Hughes, Yale Shiller, TSMC, Kalshi & Polymarket** | Jumlah Rig Mingguan Amerika Utara, Yale Shiller CAPE & Excess CAPE Yield (1871–2026), Pendapatan Semikonduktor Bulanan TSMC YoY, serta Peluang Pasar Prediksi Makro |
| **OKX Public Derivatives Feed** | Funding Rate Perpetual BTC & ETH, Open Interest, Basis Mark-Index, Ketidakseimbangan Order-Book & Likuidasi Publik |
| **GDELT 2.0 Global Event & Knowledge Graph** | Telemetri Peristiwa Geopolitik Global 15-Menit, Frekuensi Sebutan & Nada Media (Konteks Naratif Degradable) |

## Perluasan Makro Global, Arus Modal & Derivatif Institusional (1.271 Seri Aktif · 1.200+ · 28 Domain Mentah · 30+ Penyedia)

Arsitektur data institusional mencakup **1.271 seri aktif live (1.200+)** lintas **28 domain mentah institusional**, **5 Meja Institusi**, **39 aset IMPACT**, dan **30+ bank sentral resmi, badan statistik, serta umpan pasar institusional** — termasuk perluasan penuh **I-101 & I-102** lintas 8 bank sentral G8 / 39 CB global, 13/13 umpan RSS resmi CB, 16 jangkar Macro Fair-Value, kurva XCCY CIP 7-pasangan, GEX opsi FX CME, indeks kejutan multi-negara 22 ekonomi, valuasi forward korporasi, dan arus ETF global:

| Meja Institusi | Cakupan Analitik & Seri Kanonik Tercermin | Penyedia Resmi / Institusional Utama |
|---|---|---|
| **1. Treasury Plumbing, Volatilitas & Struktur Ekuitas** | CBOE `VVIX`, `COR1M`, `COR3M`, `RVX`, `VIX1D`, `VXD`, `DSPX` & Rasio Put/Call Harian; Trio Repo OFR STFM, `MMF` & `FSI`; Primary Dealer NY Fed (`PD:*`); FiscalData `MTS` & alokasi lelang 10Y/30Y; FRED `WEI`, `STLENI`, `BACTSAMFRBDAL`, `HY CCC−BB` (`BAMLH0A3HYC`/`BAMLH0A1HYBB`); **Manufaktur Regional Fed 5 Distrik** (`RICHMOND:*`, `KCFED:*`, `DIY:REGIONAL_FED_MFG_5`); **Zillow ZORI** (`ZILLOW:US_ZORI*`); **Arus Mingguan ICI** (`ICI:FLOW_*`); Margin Debt FINRA, DIY `DIX` & Buyback Blackout; Yale Shiller CAPE/ECY; Pendapatan TSMC | CBOE, OFR, NY Fed, Richmond Fed, KC Fed, US Treasury FiscalData, ICI, Zillow, FINRA, Yale Shiller, FRED |
| **2. Dolar Global, Basis XCCY CIP 7-Pasangan & Arus Sovereign** | **Basis XCCY CIP 7-Pasangan** (`XCCY:EURUSD_3M`, `GBPUSD_3M`, `USDJPY_3M`, `AUDUSD_3M`, `USDCAD_3M`, `USDCHF_3M`, `NZDUSD_3M`); **ECB Wage Tracker EWT** pemisahan PIT ketat (`ECB:EWT_*`); **6 permukaan GEX Opsi FX CME** (`EUU`, `JPU`, `GBU`, `ADU`, `CAU`, `CHU`); **CFETS CNY Fix** (`CFETS:USDCNY_FIX`, `DIY:CNY_FIX_SPOT_DIV_PIPS`); **ESI Multi-Negara 22 Ekonomi & Spread Relatif** (`ESI:*`, `CAL_CN:*`, `CAL_JP:TOKYO_CORE_CPI_YOY`); **CDS Sovereign 10 Negara** & **8 `.GBOND` 2Y/30Y Diperluas**; UK ONS, Japan MoF, TIC, BIS SDMX v2, IMF `COFER`/`IRFCL` | Fed, ECB, BoE IADB, BoJ/JSDA/MoF, CME Group, CFETS, BIS SDMX v2, IMF SDMX 3.0, EODHD |
| **3. Meja FX G8 & Bank Sentral (I-102)** | **Matriks Harga 8 Bank Sentral G8** (`CBWATCH:*`: Fed, ECB, BoE SONIA OIS SVD log-DF, BoJ JSDA TRR, RBA F1/F17, BoC Valet CORRA/2Y, SNB forward SARON H2–H5, **RBNZ OCR/BKBM**) + **Matriks 39 Bank Sentral Global** + **13/13 umpan RSS resmi CB**; **16 jangkar Macro Fair-Value**; heatmap 8×8 5-mode lintas **28 pasangan FX G8** (`DOL`/`HML_FX` carry Z); SNB Weekly Sight Deposits (`SNB:SIGHT_DEPOSITS_TOTAL`); Terms of Trade komoditas (`RBA I2`, `BoC BCPI`, `RBNZ ToT`); spillover anti-Epps 10×11 & gerbang `RQ-09b` Carry-Crash | Fed, ECB, BoE, BoJ/MoF, RBA, BoC Valet, SNB, RBNZ, BIS SDMX v2 |
| **4. Kripto Institusional (Deribit, Hyperliquid & On-Chain)** | Seri `DERIBIT:*` BTC/ETH `DVOL`, skew 25-delta, kemiringan tenor, Max Pain OI & VRP 30H; Funding multi-venue Hyperliquid (`BinPerp`/`BybitPerp`/`HlPerp`); Seri `STABLE:*` Fiat Dry Powder vs `USDe`; Coin Metrics `MVRV`, `Puell Multiple`, `Hash Ribbons` & `% Suplai di Bursa`; DeFiLlama ETH/L2 TVL/Biaya/DEX/APR Lido stETH; Ultrasound Burn, Blobscan, Mempool, Alternative.me F&G & DIY CME Crypto Basis vs SOFR | Deribit Public v2, Hyperliquid, DeFiLlama, Coin Metrics Community v4, Ultrasound, Blobscan, Mempool, CME, OKX |
| **5. Komoditas Fisik, Positioning & Derivatif** | Seri `COT:*` lintas **31 kontrak CFTC COT aktif** (termasuk Brent `06765T`); Seri `CME:*` `RNSK`, Basis-Momentum `20H`/`60H` & Black-76 Dealer GEX (`OG`, `SO`, `HXE`, `LO`, `ES`, `NQ`, `ZN`, `BTC`, `ETH`); `COMEX:*` stok Registered/Eligible & Pengiriman MTD; **15 seri EIA API v2** WPSR & STEO (`WCSSTUS1`, Output AS, Utilisasi Kilang, Kapasitas Cadangan OPEC); Rig Baker Hughes; **Impuls Kredit Tiongkok Biggs–Mayer–Pick Eksak** (`GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC` + `770` -> `DIY:CN_CREDIT_IMPULSE_GDP_PCT`) & **Difusi OECD CLI** (`DIY:OECD_CLI_DIFFUSION_PCT`) | CFTC Socrata, CME Group, COMEX Daily Stocks, EIA API v2, Baker Hughes, BIS SDMX v2, OECD |

## Dataset Terstruktur Sovereign, Kredit, Korporasi & Arus Global (14 Dataset)

Dataset analitik terstruktur pelengkap lintas obligasi pemerintah G10/Tiongkok, CDS kedaulatan, valuasi forward korporasi, revisi EPS 11 sektor, kejutan multi-negara, arus 44 ETF global, dan telemetri sanksi:

| # | Dataset Analitik | Cakupan & Seri Utama | Sumber Utama |
|---:|---|---|---|
| 1 | **Kurva Yield Sovereign G10 & Tiongkok Diperluas (20 Seri)** | Yield 2Y, 10Y & 30Y lintas DE, JP, UK, AU, CA, CH, IT, FR & CN termasuk 8 simpul 2Y/30Y baru (`EODHD:GBOND_CN2Y`, `CN30Y`, `CH2Y`, `DE2Y`, `IT2Y`, `FR2Y`, `UK2Y`, `JP2Y`) + kemiringan 2s10s & 6 cross FX (`USDCNY`, `USDCNH`, `EURGBP`, `AUDJPY`, `USDCAD`, `USDCHF`) | EODHD / Kurva Resmi |
| 2 | **CDS Sovereign 10 Negara & Premi Risiko** | Spread CDS pemerintah (bps), premi risiko negara (%) & peringkat lintas US, DE, IT, FR, GB, JP, CN, AU, CA, CH (`EODHD:SOV_CDS_*`, `EODHD:SOV_RISK_PREM_*`) serta spread `IT−DE`, `FR−DE`, `CN−US` | EODHD |
| 3 | **Harga Properti Riil BIS YoY** | Pertumbuhan harga properti riil lintas ekonomi utama (`EODHD:RE_REAL_YOY_US`, `DE`, `UK`, `JP`, `AU`, `CA`, `FR`, `IT`, `CH`, `CN`) | BIS / EODHD |
| 4 | **Kurva Obligasi Korporasi HQM US Treasury (1984+)** | Kurva par korporasi AAA–A 40 tahun (`EODHD:HQM_PAR_2Y`, `HQM_PAR_10Y`, `HQM_PAR_20Y`, `HQM_PAR_30Y`) & spread 10Y terhadap DGS10 | US Treasury / EODHD |
| 5 | **Agregat CDS Korporasi CFTC Swaps Report** | Notional bruto & bersih mingguan HY & IG ($B) serta entitas acuan kredit terbesar | CFTC Swaps Report |
| 6 | **Pipa Likuiditas Ritel AS & Output Gap PDB** | Retail Money Market Funds (`FMP:RETAIL_MONEY_FUNDS`), Bunga Kartu Kredit Bank (`FMP:CC_APR_BANKS`), PDB Nominal vs Potensial (`FMP:NOMINAL_GDP`, `FMP:NOMINAL_POTENTIAL_GDP`) | FMP / Fed / CBO |
| 7 | **Forward NTM ERP Top-50 & Konsensus Sell-Side** | Forward NTM P/E Top-50 S&P 500 berbobot kapitalisasi, Forward ERP terhadap 10Y & DFII10, dispersi estimasi analis EPS, difusi upgrade sell-side, dan implied upside target harga | FMP |
| 8 | **Rotasi 11 Sektor GICS & Revisi EPS NTM** | Kinerja 1D/5D/20D, rasio P/E, z-score Siklikal vs Defensif 20D, plus breadth revisi EPS 30H & momentum 30H/90H lintas 11 sektor (`XLK..XLC`) | FMP / EODHD |
| 9 | **Solvabilitas Korporasi, Buyback & AI CapEx** | Porsi stres non-keuangan Altman Z-Score, buyback TTM S&P 500, belanja modal AI hyperscaler TTM & YoY, serta eksposur pendapatan geografis Tiongkok Raya | FMP |
| 10 | **NLP Transkrip Earnings Bellwether** | Skor nada manajemen kuartalan, rasio hawkish/dovish, dan frekuensi tema makro (tarif, AI CapEx, margin, resesi, pricing power) | FMP |
| 11 | **Breadth Ekuitas Diperluas (SPX vs NDX100 & Bursa AS)** | `% >50/200 DMA` S&P 500 vs Nasdaq-100, 52W Highs/Lows, porsi kapitalisasi Top-10, dan agregat breadth bursa AS | FMP |
| 12 | **ESI Multi-Negara (22 Ekonomi) & Cermin Tiongkok/Tokyo** | Indeks Kejutan Ekonomi terpartisi per negara lintas **22 ekonomi** (`ESI:US`, `EU`, `GB`, `JP`, `AU`, `CN`, `CA`, `CH`, `NZ`, serta kalender utama DM/EM), spread relatif (`ESI_US − ESI_X`), PMI NBS/Caixin & TSF Tiongkok (`CAL_CN:*`), Tokyo Core CPI (`CAL_JP:TOKYO_CORE_CPI_YOY`), serta statistik lompatan intraday `08:30/14:00 ET` | EODHD / FMP |
| 13 | **Pelacak 44 ETF Global/EM & Arus Mingguan ICI** | 30 ETF inti lintas aset + **14 ETF Global/FX/EM** (`FXE`, `FXY`, `FXB`, `FXA`, `FXI`, `KWEB`, `MCHI`, `EEM`, `EZU`, `EWJ`, `EWG`, `EWU`, `EWA`, `EWC`) dipadukan dengan Arus Gabungan Mingguan Reksa Dana & ETF Resmi ICI (`ICI:FLOW_*`) | FMP / ICI |
| 14 | **Form 13F Crowding, Kalibrasi SLV & Armada Sanksi OFAC** | Konsentrasi Top-10 SPY/QQQ, kalibrasi bayangan SLV 14-hari, kepadatan Put/Call SEC Form 13F, kapal tanker sanksi OFAC SDN, kuota & jam bursa | FMP / SEC / OFAC / EODHD |

## Kebijakan Tata Kelola Data Historis

- **Catatan Analitik Historis Permanen**: Observasi makro resmi, harga penutupan instrumen, jadwal rilis ekonomi, skor rezim terhitung, dan intelijen aset terkurasi disimpan permanen secara append-only agar setiap pembacaan historis selalu dapat direproduksi.
- **Rotasi Umpan Berfrekuensi Tinggi**: Data mentah bervolume tinggi seperti umpan peristiwa global dan cuplikan orderbook harian dirotasi secara berkala setelah diringkas ke indikator terstruktur.

## Jadwal Jeda Publikasi Resmi

| ID Seri | Jeda |
|---|---:|
| `GLOBAL:BIS_CREDIT_GAP_US` | 240 hari |
| `GLOBAL:BIS_CREDIT_GAP_AU` | 180 hari |
| `GLOBAL:BIS_CREDIT_GAP_CA` | 180 hari |
| `GLOBAL:BIS_CREDIT_GAP_CH` | 180 hari |
| `GLOBAL:BIS_CREDIT_GAP_GB` | 180 hari |
| `NYFED:HLW_RSTAR` | 150 hari |
| `FRED:DRTSCILM` | 135 hari |
| `FRED:GDPNOW` | 120 hari |
| `BOC:BOS_INDICATOR` | 90 hari |
| `SNB:FX_INTERVENTION_QTR_CHF` | 90 hari |
| `FRED:CFNAIMA3` | 60 hari |
| `FRED:DALLAS_TRIM_12M` | 60 hari |
| `FRED:PCEPILFE` | 60 hari |
| `FRED:NEWORDER` | 56 hari |
| `ECB:BLS_CORP_TIGHTENING` | 45 hari |
| `FEDBOARD:EBP` | 45 hari |
| `FEDBOARD:EBP_RECPROB` | 45 hari |
| `FEDBOARD:GZ_SPREAD` | 45 hari |
| `FRED:CPIAUCSL` | 45 hari |
| `RBNZ:COMMODITY_TOT_IDX` | 45 hari |
| `FRED:SAHMREALTIME` | 37 hari |
| `CLEVE:EXPINF_1Y` | 35 hari |
| `FRED:JPNASSETS` | 35 hari |
| `NYFED:MCT` | 35 hari |
| `RBA:CPI_TRIMMED_MEAN_YOY` | 35 hari |
| `RBA:CPI_WEIGHTED_MEDIAN_YOY` | 35 hari |
| `RBA:CPI_YOY` | 35 hari |
| `RBA:WPI_YOY` | 35 hari |
| `RBNZ:CPI_NONTRADABLE_YOY` | 35 hari |
| `RBNZ:CPI_YOY` | 35 hari |
| `RBNZ:INFL_EXP_2Y` | 35 hari |
| `ECB:EUROSTAT_UNEMP` | 32 hari |
| `ECB:CES_INFL_1Y` | 30 hari |
| `ECB:CES_INFL_3Y` | 30 hari |
| `GLOBAL:BIS_REER_AU` | 30 hari |
| `GLOBAL:BIS_REER_CA` | 30 hari |
| `GLOBAL:BIS_REER_CH` | 30 hari |
| `GLOBAL:BIS_REER_NZ` | 30 hari |
| `RBNZ:BALANCE_SHEET_TOTAL` | 25 hari |
| `RBNZ:FX_RESERVES_NZD` | 25 hari |
| `SNB:BALANCE_SHEET_TOTAL` | 25 hari |
| `SNB:FX_RESERVES_CHF` | 25 hari |
| `BOC:BCPI_ENERGY` | 21 hari |
| `BOC:BCPI_EX_ENERGY` | 21 hari |
| `BOC:BCPI_TOTAL` | 21 hari |
| `BOC:CPI_COMMON` | 21 hari |
| `BOC:CPI_HEADLINE` | 21 hari |
| `BOC:CPI_MEDIAN` | 21 hari |
| `BOC:CPI_TRIM` | 21 hari |
| `EODHD:CMDI` | 21 hari |
| `ABS:AU_UNEMP_RATE` | 20 hari |
| `FEDBOARD:FCIG_1YR` | 20 hari |
| `FEDBOARD:FCIG_3YR` | 20 hari |
| `MOF_BOJ:BOJ_JGB_HOLDINGS` | 15 hari |
| `MOF_BOJ:TANKAN_LARGE_MFG_DI` | 15 hari |
| `MOF_BOJ:TANKAN_LARGE_NONMFG_DI` | 15 hari |
| `RBA:ICP_BASE_USD` | 15 hari |
| `RBA:ICP_BULK_USD` | 15 hari |
| `RBA:ICP_RURAL_USD` | 15 hari |
| `RBA:ICP_TOTAL_USD` | 15 hari |
| `FRED:CCSA` | 12 hari |
| `FRED:TOTBKCR` | 8 hari |
| `FRED:TOTLL` | 8 hari |
| `FRED:DEXJPUS` | 7 hari |
| `FRED:DEXUSEU` | 7 hari |
| `GEO:GPRD` | 7 hari |
| `FRED:ANFCI` | 5 hari |
| `FRED:ICSA` | 5 hari |
| `FRED:ECBASSETSW` | 4 hari |
| `BOC:BALANCE_SHEET_TOTAL` | 3 hari |
| `FRED:DEXCHUS` | 3 hari |
| `GLOBAL:BOE_APF_GILTS` | 3 hari |
| `RBA:BALANCE_SHEET_TOTAL` | 3 hari |
| `RBA:ES_BALANCES` | 3 hari |
| `SNB:SIGHT_DEPOSITS_DOMESTIC` | 3 hari |
| `SNB:SIGHT_DEPOSITS_TOTAL` | 3 hari |
| `BOC:GOC_10Y` | 1 hari |
| `BOC:GOC_2Y` | 1 hari |
| `BOC:GOC_3Y` | 1 hari |
| `BOC:GOC_5Y` | 1 hari |
| `BOC:GOC_7Y` | 1 hari |
| `BOC:GOC_LONG` | 1 hari |
| `EODHD:FS_EFFR_SOFR` | 1 hari |
| `EODHD:FS_EFFR_TARGET_MID` | 1 hari |
| `EODHD:FS_OBFR_EFFR` | 1 hari |
| `EODHD:FS_SOFR_TARGET_LOWER` | 1 hari |
| `EODHD:FS_TARGET_UPPER_SOFR` | 1 hari |
| `EODHD:FS_TGCR_BGCR` | 1 hari |
| `FISCAL:TGA_DAILY` | 1 hari |
| `FRED:BAMLH0A0HYM2` | 1 hari |
| `FRED:COMPOUT` | 1 hari |
| `FRED:DCPF3M` | 1 hari |
| `FRED:DEXCAUS` | 1 hari |
| `FRED:DEXSZUS` | 1 hari |
| `FRED:DEXUSAL` | 1 hari |
| `FRED:DEXUSNZ` | 1 hari |
| `FRED:DFF` | 1 hari |
| `FRED:DTWEXBGS` | 1 hari |
| `FRED:RRPONTSYD` | 1 hari |
| `FRED:SOFR` | 1 hari |
| `FRED:WALCL` | 1 hari |
| `FRED:WRESBAL` | 1 hari |
| `GLOBAL:POLICY_BOC` | 1 hari |
| `GLOBAL:POLICY_BOJ` | 1 hari |
| `GLOBAL:POLICY_RBA` | 1 hari |
| `GLOBAL:POLICY_RBNZ` | 1 hari |
| `GLOBAL:POLICY_SNB` | 1 hari |
| `GLOBAL:UK_BEI_5Y` | 1 hari |
| `GLOBAL:YIELD_2Y_DE` | 1 hari |
| `GLOBAL:YIELD_2Y_UK` | 1 hari |
| `NYFED:ACMTP10` | 1 hari |
| `OFR:FSI_TOTAL` | 1 hari |
| `RBA:ACGB_10Y` | 1 hari |
| `RBA:ACGB_2Y` | 1 hari |
| `RBA:ACGB_3Y` | 1 hari |
| `RBA:ACGB_5Y` | 1 hari |
| `RBA:INDEXED_10Y` | 1 hari |
| `RBA:TWI` | 1 hari |
| `RBNZ:BKBM_30D` | 1 hari |
| `RBNZ:BKBM_60D` | 1 hari |
| `RBNZ:BKBM_90D` | 1 hari |
| `RBNZ:NZGB_10Y` | 1 hari |
| `RBNZ:NZGB_1Y` | 1 hari |
| `RBNZ:NZGB_2Y` | 1 hari |
| `RBNZ:NZGB_5Y` | 1 hari |
| `RBNZ:OCR` | 1 hari |
| `RBNZ:ON_CASH_RATE` | 1 hari |
| `RBNZ:SWAP_10Y` | 1 hari |
| `RBNZ:SWAP_1Y` | 1 hari |
| `RBNZ:SWAP_2Y` | 1 hari |
| `RBNZ:SWAP_5Y` | 1 hari |
| `SNB:CONFED_10Y` | 1 hari |
| `SNB:CONFED_1Y` | 1 hari |
| `SNB:CONFED_20Y` | 1 hari |
| `SNB:CONFED_2Y` | 1 hari |
| `SNB:CONFED_30Y` | 1 hari |
| `SNB:CONFED_5Y` | 1 hari |
| `CBOE:SKEW` | 0 hari |
| `CBOE:VIX6M` | 0 hari |
| `CBOE:VIX9D` | 0 hari |
| `FRED:DFII10` | 0 hari |
| `FRED:DGS10` | 0 hari |
| `FRED:DGS2` | 0 hari |
| `FRED:DPCREDIT` | 0 hari |
| `FRED:ECBDFR` | 0 hari |
| `FRED:GVZCLS` | 0 hari |
| `FRED:IORB` | 0 hari |
| `FRED:OVXCLS` | 0 hari |
| `FRED:T10Y3M` | 0 hari |
| `FRED:VIXCLS` | 0 hari |
| `FRED:VXNCLS` | 0 hari |
| `FRED:VXVCLS` | 0 hari |
| `GLOBAL:POLICY_BOE` | 0 hari |
| `GLOBAL:YIELD_2Y_JP` | 0 hari |
| `NYFED:SRF_TOTAL` | 0 hari |
| `YAHOO:MOVE` | 0 hari |
