---
title: "Hierarki Sumber Tier 0–2 & Jeda Publikasi"
description: "Sumber resmi primer Tier-0 lintas 30+ penyedia, validasi silang Tier-1, telemetri pasar sekunder Tier-2, 900+ seri aktif live lintas 25 domain mentah, dan jeda publikasi."
---

ΦARK WATCH memantau **900+ seri aktif live makroekonomi, likuiditas, arus modal global, positioning, derivatif kripto, komoditas fisik, struktur ekuitas, dan siklus korporasi** lintas **25 domain mentah institusional** dan **30+ penyedia resmi gratis dan institusional** (perluasan lintas aset I-098), diatur dalam hierarki sumber Tier 0–2 secara ketat. [Telusuri seluruh 900+ seri live pada Katalog Data ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)

## Tier-0 · Resmi Bank Sentral, Regulator & Lembaga Statistik

Sumber kebenaran primer untuk seluruh angka makro, kurva obligasi, neraca bank sentral, lelang fiskal, positioning COT, short volume Reg SHO, dan transaksi insider.

| Penyedia | Cakupan Dataset |
|---|---|
| **Federal Reserve Board (federalreserve.gov)** | EBP, GZ Spread, FCI-G 1Y/3Y, FOMC SEP/Minutes/PressConf, Beige Book, SLOOS, SCOOS, FSR |
| **Federal Reserve Bank of New York (newyorkfed.org)** | SOMA CUSIP/Agency, Desk Ops, Primary Dealers, SOFR/EFFR, ACM Term Premia, HLW/LW r*, MCT, GSCPI, HHDC, SCE, Empire Mfg |
| **FRED & ALFRED (St. Louis Fed)** | DGS2/10/30, DFII5/10/20/30, CPI/PCE, CFNAI, Sahm, ICSA/CCSA, WALCL, WRESBAL, RRP, ANFCI, H.10 FX, Swap Likuiditas CB (`FRED:SWPT`), Dolar AFE/EME (`DTWEXAFEGS`, `DTWEXEMEGS`), Industri/Kargo (`IPG3344S`, `TSIFRGHT`, `RAILFRTCARLOADS`, `TCU`, `ISRATIO`) + 9 Class-A First-Print Vintages |
| **Office of Financial Research (OFR · US Treasury)** | Short-Term Funding Monitor Trio Repo (suku bunga/volume DVP Bilateral, GCF & Tri-Party), US Money Market Fund Monitor (AUM MMF & repo tersponsor FICC), serta Financial Stress Index (FSI) 5 kategori aditif |
| **US Treasury FiscalData, TIC & OFAC** | TGA Harian, Lelang Treasury (1979+), Neraca Fiskal Monthly Treasury Statement (MTS), Alokasi Kelas Investor Lelang 10Y/30Y, Kepemilikan & Arus Modal Bersih US Treasury TIC Asing Resmi vs Swasta termasuk Arus Ekuitas, Obligasi Korporasi & Agensi (`slt_table1`), serta Kapal & Tonase Tanker Armada Bayangan Sanksi OFAC SDN |
| **CFTC Socrata & Swaps Report, FINRA, SEC EDGAR, SAFE (PBoC)** | 31 Kontrak CFTC COT Aktif (TFF & Disaggregated termasuk Brent `06765T`), Agregat Notional Bruto/Bersih CDS Korporasi Mingguan CFTC (HY & IG), Volume Short Dark-Pool FINRA Reg SHO & DIY DIX Konstituen, Margin Debt FINRA Bulanan (1997–2026) & Short Interest, Transaksi Insider SEC Form 4, dan Cadangan Emas Resmi Tiongkok |
| **ECB Data Portal (European Central Bank)** | Likuiditas Berlebih Eurosystem penuh, Kurva Yield AAA & Sovereign (Bund, BTP), Agregat Moneter M3 YoY, HICP Utama & Inti YoY, serta €STR |
| **BoE IADB, UK ONS, JSDA & Japan MoF / Bank of Japan** | SONIA, Kurva Spot BoE SONIA OIS (1B–2T majemuk kontinu), Kurva Gilt, `UK_BEI_10Y`, Persetujuan KPR & Uang Luas M4; UK ONS Inflasi Jasa, Upah Reguler & PSNB; JSDA Tokyo GC Repo Rate (TRR ON–1T); Kurva JGB MoF 1Y–30Y, Arus Sekuritas Lintas Batas Mingguan MoF Jepang & Histori Intervensi FX, Suku Bunga Call & Basis Moneter BoJ YoY |
| **BIS SDMX v2 & OECD SDMX (CLI)** | BIS Global Liquidity Indicators (GLI USD/EUR/JPY), Real Effective Exchange Rates (REER US/EU/JP/CN/GB), Credit-to-GDP Gaps, Kredit Swasta Non-Keuangan Tiongkok terhadap PDB (`WS_TC` v2.0 Impuls Kredit), Debt Service Ratios (DSR), Suku Bunga Kebijakan, serta OECD Composite Leading Indicators Bulanan (`CLI` AS, CHN, GBR, JPN, G20, G4E) |
| **IMF SDMX 3.0 (International Monetary Fund)** | Porsi Cadangan Devisa Global COFER Kuartalan (USD, EUR, JPY, GBP, CNY) dan Cadangan Emas Fisik Bank Sentral Resmi IRFCL Bulanan (Metrik Ton) |
| **US Energy Information Administration (EIA API v2)** | 15 seri aktif mingguan minyak bumi, gas alam & neraca global: Minyak Mentah Komersial, Cushing, Cadangan Minyak Strategis (`WCSSTUS1`), Bensin, Distilat, Penyimpanan Gas Alam, Output AS/Utilisasi Kilang/Ekspor/Permintaan WPSR, serta Neraca Minyak Global & Kapasitas Cadangan OPEC STEO (batas PIT ketat) |

## Tier-1 · Provider Berbayar (Cross-Validation, Failover & sumber data Unik)

Digunakan untuk validasi silang harga/yield, failover redundan, dan sumber data yang tidak tersedia gratis secara terstruktur (kalender ekonomi/earnings, CMDI mingguan, harga EOD terkurasi).

| Penyedia | Cakupan Dataset |
|---|---|
| **EODHD** | Corporate Market Distress Index (CMDI 2005+), Funding Stress Spreads, Baltic Dry Index, EOD Metals/FX/Crypto Prices |
| **Financial Modeling Prep (FMP)** | Economic & Earnings Calendars, COT Cross-Validation, Recession Probabilities (Chauvet–Piger), EOD Equity/Index Prices |

## Tier-2 · Gray-Zone & Sekunder (Wajib Degradable: Tidak Pernah Jadi Basis Tunggal)

Dapat berhenti sementara akibat proteksi bot atau perubahan markup; seluruh pipeline wajib degradable tanpa menjatuhkan sistem dan tidak pernah dijadikan satu-satunya landasan keputusan.

| Penyedia | Cakupan Dataset |
|---|---|
| **CME Group & QuikStrike** | Futures Settlements, VOI Totals, Per-Strike Options PCR/MaxPain, CVOL 20-Product Surface, FedWatch Cross-Check |
| **Farside Investors, CNN Fear & Greed, Yahoo Finance, LBMA/LME** | Spot BTC/ETH ETF Flows, Retail Contrarian Sentiment, MOVE Bond Vol & EOD Price Fallback, London Vault & LME Monthly Copper Stocks |
| **Deribit Public v2** | Permukaan Opsi BTC & ETH: DVOL 30H, Skew Risk-Reversal 25-Delta (7H/30H/90H), Kemiringan Tenor (30H−7H, 90H−30H), Max Pain Open Interest & Volatility Risk Premium (VRP) Linier 30H |
| **Coin Metrics Community v4** | Valuasi & Siklus Jaringan On-Chain BTC & ETH: Rasio MVRV (Z-Score 365H), Alamat Aktif, HashRate, Puell Multiple, Hash Ribbons & % Suplai di Bursa |
| **COMEX Daily Stocks & Pengiriman MTD (CME Group)** | Stok Gudang Fisik Harian Registered vs Eligible Emas, Perak, dan Tembaga serta Laporan Issues & Stops Pengiriman MTD COMEX/NYMEX |
| **Hyperliquid, DeFiLlama, Ultrasound, Blobscan, Mempool & Alternative.me** | Funding Perpetual Multi-Venue (`BinPerp`, `BybitPerp`, `HlPerp` + `COMPOSITE`), TVL/Biaya/DEX/APR Lido stETH ETH & L2, Pembakaran Suplai ETH, Biaya Blob L2, Mempool/Kesulitan BTC & Crypto Fear & Greed |
| **Baker Hughes, Yale Shiller, TSMC, Kalshi & Polymarket** | Jumlah Rig Mingguan Amerika Utara, Yale Shiller CAPE & Excess CAPE Yield (1871–2026), Pendapatan Semikonduktor Bulanan TSMC YoY, serta Peluang Pasar Prediksi Makro |
| **OKX Public Derivatives Feed** | Funding Rate Perpetual BTC & ETH, Open Interest, Basis Mark-Index, Ketidakseimbangan Order-Book & Likuidasi Publik |
| **GDELT 2.0 Global Event & Knowledge Graph** | Telemetri Peristiwa Geopolitik Global 15-Menit, Frekuensi Sebutan & Nada Media (Konteks Naratif Degradable) |

## Perluasan Makro Global, Arus Modal & Derivatif Institusional (I-098: 900+ Seri · 25 Domain Mentah · 30+ Penyedia)

Arsitektur data institusional mencakup **900+ seri aktif live** lintas **25 domain mentah institusional** (menambah `hyperliquid_perps`, `crypto_fundamentals`, `prediction_markets`, `equity_alt`, dan `comex_deliveries`) serta **30+ bank sentral resmi gratis, badan statistik, dan umpan pasar institusional**, yang dipetakan ke empat meja riset khusus:

| Meja Institusi | Cakupan Analitik & Seri Kanonik Tercermin | Penyedia Resmi / Institusional Utama |
|---|---|---|
| **1. Treasury Plumbing, Volatilitas & Struktur Ekuitas** | CBOE `VVIX`, `COR1M`, `COR3M`, `RVX`, `VIX1D`, `VXD`, `DSPX` & Rasio Put/Call Harian (`PC_TOTAL`, `PC_EQUITY`, `PC_INDEX`, `PC_SPX`, `PC_DJX`, `PC_VIX`); Trio Repo OFR STFM, `MMF` & `FSI`; Primary Dealer NY Fed (`PD:*`); FiscalData `MTS` & alokasi lelang 10Y/30Y; Margin Debt FINRA (1997–2026), Short Interest, DIY `DIX` Konstituen & Buyback Blackout Rule 10b-18; Yale Shiller CAPE & ECY; Pendapatan Bulanan TSMC | CBOE, OFR, NY Fed, US Treasury FiscalData, FINRA, Yale Shiller, TSMC, FRED |
| **2. Dolar Global & Arus Modal Kedaulatan** | ECB Data Portal (Likuiditas Berlebih, `Bund`/`BTP`, `M3`, `HICP`); Kurva Spot BoE SONIA OIS, Gilt, `UK_BEI_10Y`, KPR & M4; UK ONS Inflasi Jasa, Upah & PSNB; JSDA Tokyo GC Repo & JGB MoF 1Y–30Y; Arus Mingguan MoF Jepang, Histori Intervensi FX & Basis Moneter BoJ; Swap CB `FRED:SWPT`; BIS SDMX v2 (`GLI`, `REER` termasuk `GB`, Credit Gap, `DSR`); Arus UST, Ekuitas, Korporasi & Agensi `TIC`; IMF `COFER` & `IRFCL`; Peluang Kalshi/Polymarket; Basis CIP `XCCY:*` | BIS SDMX v2, ECB, BoE IADB, UK ONS, JSDA, Japan MoF / BoJ, US Treasury TIC, IMF SDMX 3.0, Kalshi, Polymarket |
| **3. Kripto Institusional (Deribit, Hyperliquid & On-Chain)** | Seri `DERIBIT:*` BTC/ETH `DVOL`, skew 25-delta, kemiringan tenor, Max Pain OI & VRP 30H; Funding multi-venue Hyperliquid (`BinPerp`/`BybitPerp`/`HlPerp`); Seri `STABLE:*` Fiat Dry Powder vs `USDe`; Coin Metrics `MVRV`, `Puell Multiple`, `Hash Ribbons` & `% Suplai di Bursa`; DeFiLlama ETH/L2 TVL/Biaya/DEX/APR Lido stETH; Ultrasound Burn, Blobscan, Mempool, Alternative.me F&G & DIY CME Crypto Basis vs SOFR | Deribit Public v2, Hyperliquid, DeFiLlama, Coin Metrics Community v4, Ultrasound, Blobscan, Mempool, CME, OKX |
| **4. Komoditas Fisik, Positioning & Derivatif** | Seri `COT:*` lintas **31 kontrak CFTC COT aktif** (termasuk Brent `06765T`); Seri `CME:*` `RNSK` (`OG`, `SO`, `HXE`, `LO`, `ETH`) & Basis-Momentum `20H`/`60H` (`GC`, `SI`, `HG`, `CL`, `BZ`); `COMEX:*` stok Registered/Eligible & Pengiriman MTD; DIY Tingkat Sewa Logam Tersirat & Rasio Emas–Perak; **15 seri EIA API v2** WPSR & STEO (`WCSSTUS1`, Output AS, Utilisasi Kilang, Kapasitas Cadangan OPEC); Rig Mingguan Baker Hughes; Impuls Kredit Tiongkok BIS (`WS_TC`) & OECD `CLI` | CFTC Socrata, CME Group, COMEX Daily Stocks, EIA API v2, Baker Hughes, BIS SDMX v2, OECD |

## Dataset Terstruktur Sovereign, Kredit, Korporasi & Arus Dana (11 Dataset)

Dataset analitik terstruktur pelengkap lintas obligasi pemerintah G10, solvabilitas korporasi, breadth ekuitas, konsentrasi ETF, dan telemetri sanksi:

| # | Dataset Analitik | Cakupan & Seri Utama | Sumber Utama |
|---:|---|---|---|
| 1 | **Kurva Yield Sovereign G10 & Spread Carry** | Yield 2Y & 10Y untuk DE, JP, UK, AU, CA, CH, IT, FR (`EODHD:GBOND_DE10Y`, `GBOND_JP10Y`, `GBOND_UK10Y`, `GBOND_AU10Y`, `GBOND_AU2Y`, `GBOND_CA10Y`, `GBOND_CA2Y`, `GBOND_CH10Y`, `GBOND_IT10Y`, `GBOND_FR10Y`) + spread BTP−Bund, OAT−Bund, US−AU 2Y, US−CA 2Y | EODHD / Kurva Resmi |
| 2 | **Harga Properti Riil BIS YoY** | Pertumbuhan harga properti riil lintas ekonomi utama (`EODHD:RE_REAL_YOY_US`, `DE`, `UK`, `JP`, `AU`, `CA`, `FR`, `IT`, `CH`, `CN`) | BIS / EODHD |
| 3 | **Kurva Obligasi Korporasi HQM US Treasury (1984+)** | Kurva par korporasi AAA–A 40 tahun (`EODHD:HQM_PAR_2Y`, `HQM_PAR_10Y`, `HQM_PAR_20Y`, `HQM_PAR_30Y`) & spread 10Y terhadap DGS10 | US Treasury / EODHD |
| 4 | **Agregat CDS Korporasi CFTC Swaps Report** | Notional bruto & bersih mingguan HY & IG ($B) serta entitas acuan kredit terbesar | CFTC Swaps Report |
| 5 | **Pipa Likuiditas Ritel AS & Output Gap PDB** | Retail Money Market Funds (`FMP:RETAIL_MONEY_FUNDS`), Bunga Kartu Kredit Bank (`FMP:CC_APR_BANKS`), PDB Nominal vs Potensial (`FMP:NOMINAL_GDP`, `FMP:NOMINAL_POTENTIAL_GDP`) | FMP / Fed / CBO |
| 6 | **Rotasi 11 Sektor GICS & Valuasi P/E** | Kinerja 1D/5D/20D, rasio P/E, breadth industri, z-score Siklikal vs Defensif 20D, selisih P/E Tech vs Value, SPX ERP vs DFII10 | FMP |
| 7 | **Solvabilitas Korporasi, Buyback & AI CapEx** | Porsi stres non-keuangan Altman Z-Score, buyback TTM S&P 500, belanja modal AI hyperscaler TTM & YoY | FMP |
| 8 | **Difusi Revisi EPS & Eksposur Pendapatan Geografis** | Difusi revisi EPS naik/turun analis dan eksposur pendapatan Tiongkok Raya / luar negeri emiten S&P 500 | FMP |
| 9 | **NLP Transkrip Earnings Bellwether** | Skor nada manajemen kuartalan, rasio hawkish/dovish, dan frekuensi tema makro (tarif, AI CapEx, margin, resesi, pricing power) | FMP |
| 10 | **Breadth Ekuitas Diperluas (SPX vs NDX100 & Bursa AS)** | `% >50/200 DMA` S&P 500 vs Nasdaq-100, 52W Highs/Lows, porsi kapitalisasi Top-10, dan agregat breadth bursa AS | FMP |
| 11 | **Pelacak 30 ETF, Form 13F Crowding & Armada Sanksi OFAC** | AUM & arus 1D/5D 30 ETF lintas aset, konsentrasi Top-10 SPY/QQQ, kalibrasi bayangan SLV 14-hari, kepadatan Put/Call SEC Form 13F, kapal tanker sanksi OFAC SDN, kuota EODHD & jam bursa | FMP / SEC / OFAC / EODHD |

## Kebijakan Tata Kelola Data Historis

- **Catatan Analitik Historis Permanen**: Observasi makro resmi, harga penutupan instrumen, jadwal rilis ekonomi, skor rezim terhitung, dan intelijen aset terkurasi disimpan permanen secara append-only agar setiap pembacaan historis selalu dapat direproduksi.
- **Rotasi Umpan Berfrekuensi Tinggi**: Data mentah bervolume tinggi seperti umpan peristiwa global dan cuplikan orderbook harian dirotasi secara berkala setelah diringkas ke indikator terstruktur.

## Jadwal Jeda Publikasi Resmi

| ID Seri | Jeda |
|---|---:|
| `GLOBAL:BIS_CREDIT_GAP_US` | 240 hari |
| `NYFED:HLW_RSTAR` | 150 hari |
| `FRED:DRTSCILM` | 135 hari |
| `FRED:GDPNOW` | 120 hari |
| `FRED:CFNAIMA3` | 60 hari |
| `FRED:DALLAS_TRIM_12M` | 60 hari |
| `FRED:PCEPILFE` | 60 hari |
| `FRED:NEWORDER` | 56 hari |
| `FEDBOARD:EBP` | 45 hari |
| `FEDBOARD:EBP_RECPROB` | 45 hari |
| `FEDBOARD:GZ_SPREAD` | 45 hari |
| `FRED:CPIAUCSL` | 45 hari |
| `FRED:SAHMREALTIME` | 37 hari |
| `CLEVE:EXPINF_1Y` | 35 hari |
| `FRED:JPNASSETS` | 35 hari |
| `NYFED:MCT` | 35 hari |
| `EODHD:CMDI` | 21 hari |
| `FEDBOARD:FCIG_1YR` | 20 hari |
| `FEDBOARD:FCIG_3YR` | 20 hari |
| `FRED:CCSA` | 12 hari |
| `FRED:TOTBKCR` | 8 hari |
| `FRED:TOTLL` | 8 hari |
| `FRED:DEXJPUS` | 7 hari |
| `FRED:DEXUSEU` | 7 hari |
| `GEO:GPRD` | 7 hari |
| `FRED:ANFCI` | 5 hari |
| `FRED:ICSA` | 5 hari |
| `FRED:ECBASSETSW` | 4 hari |
| `FRED:DEXCHUS` | 3 hari |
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
| `FRED:DFF` | 1 hari |
| `FRED:DTWEXBGS` | 1 hari |
| `FRED:RRPONTSYD` | 1 hari |
| `FRED:SOFR` | 1 hari |
| `FRED:WALCL` | 1 hari |
| `FRED:WRESBAL` | 1 hari |
| `GLOBAL:POLICY_BOJ` | 1 hari |
| `GLOBAL:YIELD_2Y_DE` | 1 hari |
| `GLOBAL:YIELD_2Y_UK` | 1 hari |
| `NYFED:ACMTP10` | 1 hari |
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
