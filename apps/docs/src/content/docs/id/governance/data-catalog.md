---
title: "Hierarki Sumber Tier 0–2 & Jeda Publikasi"
description: "Sumber resmi primer Tier-0 lintas 23+ penyedia, validasi silang Tier-1, telemetri pasar sekunder Tier-2, 600+ seri aktif lintas 20 domain mentah, dan jeda publikasi."
---

ΦARK WATCH memantau **600+ seri aktif makroekonomi, likuiditas, arus modal global, positioning, derivatif kripto, komoditas fisik, dan siklus korporasi** (690+ termasuk seri derivatif institusional tercemin dan 20 domain mentah) lintas **23+ penyedia resmi gratis dan institusional**, diatur dalam hierarki sumber Tier 0–2 secara ketat. [Telusuri seluruh 600+ seri live pada Katalog Data ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)

## Tier-0 · Resmi Bank Sentral, Regulator & Lembaga Statistik

Sumber kebenaran primer untuk seluruh angka makro, kurva obligasi, neraca bank sentral, lelang fiskal, positioning COT, short volume Reg SHO, dan transaksi insider.

| Penyedia | Cakupan Dataset |
|---|---|
| **Federal Reserve Board (federalreserve.gov)** | EBP, GZ Spread, FCI-G 1Y/3Y, FOMC SEP/Minutes/PressConf, Beige Book, SLOOS, SCOOS, FSR |
| **Federal Reserve Bank of New York (newyorkfed.org)** | SOMA CUSIP/Agency, Desk Ops, Primary Dealers, SOFR/EFFR, ACM Term Premia, HLW/LW r*, MCT, GSCPI, HHDC, SCE, Empire Mfg |
| **FRED & ALFRED (St. Louis Fed)** | DGS2/10/30, DFII5/10/20/30, CPI/PCE, CFNAI, Sahm, ICSA/CCSA, WALCL, WRESBAL, RRP, ANFCI, H.10 FX + 9 Class-A First-Print Vintages |
| **Office of Financial Research (OFR · US Treasury)** | Short-Term Funding Monitor Trio Repo (suku bunga/volume DVP Bilateral, GCF & Tri-Party), US Money Market Fund Monitor (AUM MMF & repo tersponsor FICC), serta Financial Stress Index (FSI) 5 kategori aditif |
| **US Treasury FiscalData, TIC & OFAC** | TGA Harian, Lelang Treasury (1979+), Neraca Fiskal Monthly Treasury Statement (MTS), Alokasi Kelas Investor Lelang 10Y/30Y, Kepemilikan & Arus Modal Bersih UST Asing Resmi vs Swasta US Treasury TIC Bulanan (Total, Jepang, Tiongkok), serta Kapal & Tonase Tanker Armada Bayangan Sanksi OFAC SDN |
| **CFTC Socrata & Swaps Report, FINRA, SEC EDGAR, SAFE (PBoC)** | 30 Kontrak CFTC COT (TFF & Disaggregated), Agregat Notional Bruto/Bersih CDS Korporasi Mingguan CFTC (HY & IG), Volume Short Dark-Pool Reg SHO, Transaksi Insider SEC Form 4, dan Cadangan Emas Resmi Tiongkok |
| **ECB Data Portal (European Central Bank)** | Likuiditas Berlebih Eurosystem penuh, Kurva Yield AAA & Sovereign (Bund, BTP), Agregat Moneter M3 YoY, HICP Utama & Inti YoY, serta €STR |
| **BoE IADB, JSDA & Japan MoF / Bank of Japan** | SONIA, Kurva Spot BoE SONIA OIS (1B–2T majemuk kontinu) & Kurva Gilt 2Y/5Y/10Y/20Y Inggris; JSDA Tokyo GC Repo Rate (TRR ON–1T); Kurva JGB 1Y/2Y/5Y/10Y/20Y/30Y, Arus Sekuritas Lintas Batas Mingguan MoF Jepang (Obligasi & Ekuitas Outward/Inward), Suku Bunga Call & Basis Moneter BoJ YoY |
| **BIS SDMX v2 (Bank for International Settlements)** | Global Liquidity Indicators (GLI USD/EUR/JPY), Real Effective Exchange Rates (REER US/EU/JP/CN), Credit-to-GDP Gaps, Debt Service Ratios (DSR), Suku Bunga Kebijakan (RBA, BoC, SNB, PBoC), dan Harga Properti Riil |
| **IMF SDMX 3.0 (International Monetary Fund)** | Porsi Cadangan Devisa Global COFER Kuartalan (USD, EUR, JPY, GBP, CNY) dan Cadangan Emas Fisik Bank Sentral Resmi IRFCL Bulanan (Metrik Ton) |
| **US Energy Information Administration (EIA API v2)** | 6 seri aktif mingguan minyak bumi & gas alam (Minyak Mentah Komersial, Cushing, Cadangan Minyak Strategis SPR WCSSTUS1, Bensin, Distilat & Penyimpanan Gas Alam) beserta pita persentil musiman 5 tahun |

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
| **Coin Metrics Community v4** | Valuasi & Arus Jaringan On-Chain BTC & ETH: Rasio MVRV (Z-Score & Persentil Bergulir 365H), Alamat Aktif & Arus Bersih Bursa |
| **COMEX Daily Stocks (CME Group)** | Stok Gudang Fisik Harian Registered vs Eligible serta Perubahan Bersih Harian untuk Emas, Perak, dan Tembaga |
| **OKX Public Derivatives Feed** | Funding Rate Perpetual BTC & ETH, Open Interest, Basis Mark-Index, Ketidakseimbangan Order-Book & Likuidasi Publik |
| **GDELT 2.0 Global Event & Knowledge Graph** | Telemetri Peristiwa Geopolitik Global 15-Menit, Frekuensi Sebutan & Nada Media (Konteks Naratif Degradable) |

## Perluasan Makro Global, Arus Modal & Derivatif Institusional (600+ Seri · 20 Domain Mentah · 23+ Penyedia)

Arsitektur data institusional mencakup **690+ seri aktif** lintas **20 domain mentah institusional** dan **23+ bank sentral resmi gratis, badan statistik, serta umpan pasar institusional**, yang dipetakan ke empat meja riset khusus:

| Meja Institusi | Cakupan Analitik & Seri Kanonik Tercermin | Penyedia Resmi / Institusional Utama |
|---|---|---|
| **1. Treasury Plumbing, Volatilitas & Fiskal** | CBOE `VVIX`, `COR1M`, `COR3M`, `RVX`, `VIX1D`; Trio Repo OFR STFM (`DVP`, `GCF`, `Tri-Party`), `MMF` & `FSI` 5 kategori aditif; seri Primary Dealer NY Fed (`PD:UST_TOTAL_M`, `PD:UST_COUPONS_M`, `PD:FAILS_DELIVER_M`); FiscalData `MTS` & alokasi lelang 10Y/30Y; nowcast inflasi Cleveland Fed (`CLEVE:NOWCAST`); kredit 30Y FRED (`DBAA−DAAA`) & kredit perbankan (`BUSLOANS`, `CREACBW027SBOG`) | CBOE, OFR, NY Fed, US Treasury FiscalData, Cleveland Fed, FRED |
| **2. Dolar Global & Arus Modal Kedaulatan** | ECB Data Portal (Likuiditas Berlebih, kurva `Bund`/`BTP`, `M3 YoY`, `HICP`); Kurva Spot BoE SONIA OIS (`GLOBAL:OIS_1M_UK`..`2Y_UK`, majemuk kontinu) & Gilt Inggris; JSDA Tokyo GC Repo (`GLOBAL:JSDA_TRR_ON_JP`..`1Y_JP`) & JGB MoF 1Y–30Y; Arus Mingguan MoF Jepang & Basis Moneter BoJ; BIS SDMX v2 (`GLI`, `REER`, Credit Gap, `DSR`); arus UST Asing Resmi vs Swasta `TIC`; IMF `COFER` & emas `IRFCL` (basis MTM bulan-sama termasuk `RBI_90PCT` & `HIST_COST`); basis CIP `XCCY:*` 3B/1T | BIS SDMX v2, ECB, BoE IADB, JSDA, Japan MoF / BoJ, US Treasury TIC, IMF SDMX 3.0 |
| **3. Kripto Institusional (Deribit, Stablecoin & On-Chain)** | Seri `DERIBIT:*` BTC/ETH `DVOL`, skew 25-delta (`7H`/`30H`/`90H`), kemiringan tenor, Max Pain OI & VRP 30H; Seri `STABLE:*` yang memisahkan dry powder fiat (`STABLE:FIAT_USD_B` = `USDT+USDC`) dari stablecoin sintetis (`STABLE:USDE_SHARE_PCT`) & deviasi peg bps; Seri `ONCHAIN:*` Coin Metrics `MVRV` Z-score 365H, Alamat Aktif & Arus Bersih Bursa | Deribit Public v2, DeFiLlama, Coin Metrics Community v4, OKX |
| **4. Komoditas Fisik, Positioning & Derivatif** | Seri `COT:*` lintas **30 kontrak CFTC COT aktif** (`Z3Y`, `NET`, `PCT_OI`); Seri `CME:*` Risk-Neutral Skewness (`RNSK`), skew 25-delta, ATM IV & Basis-Momentum Futures `20H`/`60H`; Seri `COMEX:*` rasio stok gudang Registered vs Eligible (`GC`, `SI`, `HG`); Seri `EIA:*` mingguan minyak bumi (satuan `M bbl`, termasuk SPR `WCSSTUS1`) & gas alam dengan pita musiman 5T | CFTC Socrata, CME Group, COMEX Daily Stocks, EIA API v2 |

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
