---
title: "Matriks 39 Aset IMPACT & Riwayat Kalibrasi"
description: "Persamaan skor konteks IMPACT lintas kelas aset untuk 39 instrumen (14 aset inti terkalibrasi PIT + 25 pasangan FX G8), layer risiko RQ-02/RQ-03, katalog driver, dan ringkasan kalibrasi I-075."
---

## Persamaan Skor Konteks IMPACT

Lapis 2 menggabungkan driver makro, aliran institusional, dan sentimen spesifik per aset ke satu skor ternormalisasi pada rentang `−100` hingga `+100`. Guard asimetris (`fed_ebp`, backwardation `vix_term`) memakai bobot `0` pada rezim tenang agar tidak menghasilkan bias arah permanen.

$$
\text{IMPACT Score} = \operatorname{round}\!\left(\frac{\sum_i \text{impact}_i \cdot w_i}{\sum_i w_i} \cdot 100\right), \qquad \text{impact}_i \in \{-1, 0, +1\}
$$

- **TAILWIND**: `score ≥ +20`
- **MIXED**: `−20 < score < +20`
- **HEADWIND**: `score ≤ −20`

```mermaid
flowchart TD
  DRV["Active Macro, Flow & Sentiment Drivers<br/>impact_i in {-1, 0, +1} * weight w_i"] --> SUM["Weighted Sum / Sum(w_i) * 100"]
  GRD["Asymmetric Tail Guards<br/>fed_ebp >= 0.50 | vix_term backwardation<br/>(w=0 during calm regimes)"] --> SUM
  SUM --> BAND["IMPACT Score (-100 to +100)<br/>TAILWIND >= +20 | MIXED | HEADWIND <= -20"]
  BAND --> OV1["RQ-03 Crypto Risk Layer<br/>40% Target Vol + Pillar F/G3 Veto"]
  BAND --> OV2["RQ-02 Metals Overlay<br/>Dalio DEFLATION or EBP >= 0.50"]
```

## Matriks Cakupan 39 Aset (14 Inti Terkalibrasi + 25 Pasangan FX G8)

Matriks IMPACT produksi mencakup **39 instrumen aktif**: **14 aset makro inti terkalibrasi PIT** pada tabel di bawah ditambah **25 pasangan FX G8 tambahan** (`AUDUSD`, `USDCAD`, `USDCHF`, `NZDUSD`, serta 21 pasangan silang G8) yang dinilai melalui [Meja FX G8 & Bank Sentral](/id/desks/g8-fx-central-banks/) (`DISPLAY_ONLY_RQ09_V2`: audit strict-PIT 27 tahun `RQ-09v2` selesai dengan 0/25 memenuhi `DSR > 0.95 & q < 0.05`).

| Simbol | Grup | Instrumen | Driver Aktif & Overlay |
|---|---|---|---|
| **XAUUSD** | METALS | Gold Spot | real_yield (20), broad_usd (18), fed_liquidity (15), fed_ebp guard (+16 at ≥0.50), geo_risk (12), move_vol, gvz_vol, china_fx_cny, copper_gold_ratio, cvol_skew (GCVL), cme_options_pcr (OG), pboc_gold_flow, cot_pos, cme_flow (GC), etf_flow (GOLD), news_sentiment + RQ-02 Metals Overlay |
| **XAGUSD** | METALS | Silver Spot | real_yield (20), broad_usd (18), fed_liquidity (15), cvol_skew (SIVL), cme_options_pcr (SO), cot_pos, cme_flow (SI), etf_flow (SILVER), news_sentiment + RQ-02 Metals Overlay |
| **HG1** | METALS | Copper Futures | broad_usd (18), fed_liquidity (15), macro_regime (18), china_fx_cny, copper_gold_ratio, cvol_skew (HGVL), cme_options_pcr (HXE), cot_pos, cme_flow (HG), news_sentiment |
| **CL1** | ENERGY | WTI Crude Oil | broad_usd (24), macro_regime (18), geo_risk (12), ovx_vol, cvol_skew (CLVL), cot_pos, cme_flow (CL), news_sentiment |
| **BZ1** | ENERGY | Brent Crude Oil | broad_usd (24), macro_regime (18), geo_risk (12), ovx_vol, news_sentiment |
| **NQ1** | INDICES | Nasdaq 100 | real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term (contango +10 / backwardation vol alert), fed_ebp guard (−18 at ≥0.50), vxn_ratio (16), cboe_skew (8), move_vol, equity_breadth, economic_surprise, cnn_fg (12), earnings_event_risk, cme_options_pcr (NQ, 14), cot_pos, cme_flow (NQ), finra_short (QQQ), news_sentiment |
| **ES1** | INDICES | S&P 500 | real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term (contango +10 / backwardation vol alert), fed_ebp guard (−18 at ≥0.50), cboe_skew (8), move_vol, equity_breadth, economic_surprise, cnn_fg (12), earnings_event_risk, cme_options_pcr (ES, 14), cot_pos, cme_flow (ES), finra_short (SPY), news_sentiment |
| **YM1** | INDICES | Dow Jones 30 | RQ-04 V3 Cyclical+Parity: real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term, fed_ebp guard (−18), fed_fcig (14), copper_gold_ratio (12), yield_curve_2s10s_impulse (12), move_vol (12), cboe_skew (8), equity_breadth, cme_flow (YM), finra_short (DIA), news_sentiment |
| **DXY** | FX | US Dollar Index | RQ-01a D7: dxy_yield_diff_2y_basket (24, ICE 0.693 DE / 0.164 JP / 0.143 UK), yield_curve_2s10s_impulse (14), xccy_basis, economic_surprise, cot_pos, news_sentiment (real_yield dropped) |
| **EURUSD** | FX | Euro / US Dollar | broad_usd (18), yield_diff_2y_eurusd (24), rate_diff_eur (6), xccy_basis (14), economic_surprise (inv), cvol_skew (EUVL), cot_pos, news_sentiment |
| **GBPUSD** | FX | British Pound / USD | RQ-01a G6: broad_usd (18), yield_diff_2y_gbpusd (24), copper_gold_ratio (14), cvol_skew (GBVL), cot_pos, news_sentiment (rate_diff_gbp dropped) |
| **USDJPY** | FX | US Dollar / Yen | real_yield (20, inv), broad_usd (18, inv), yield_diff_2y_usdjpy (24), rate_diff_jpy (8), move_vol (16), cvol_skew (JPVL inverted), cot_pos, news_sentiment |
| **BTCUSD** | CRYPTO | Bitcoin | g4_liquidity (20), fed_liquidity (15), fed_fcig 3M impulse (14), credit_oas (12), fed_ebp guard (−12 at ≥0.50), broad_usd (18), etf_flow (BTC, 16), cme_options_pcr (BTC), cme_flow (BTC), cot_pos, news_sentiment + RQ-03 Crypto Risk Layer |
| **ETHUSD** | CRYPTO | Ethereum | g4_liquidity (20), fed_liquidity (15), fed_fcig 3M impulse (14), credit_oas (12), fed_ebp guard (−12 at ≥0.50), broad_usd (18), etf_flow (ETH, 16), cot_pos, news_sentiment + RQ-03 Crypto Risk Layer |

## Layer Risiko PIT Aktif (RQ-02 & RQ-03)

### Konteks Risiko Kripto (RQ-03 · BTCUSD, ETHUSD)

$$
\sigma_{20d,\text{ann}} = \operatorname{std}(r_{t-19..t})\cdot\sqrt{252}, \qquad \text{vol\_scale} = \min\!\left(1.0,\; \frac{0.40}{\max(\sigma_{20d,\text{ann}},\; 0.10)}\right)
$$

- **Veto Long**: Aktif saat Pilar F `≤ −0,50` atau perubahan 13 pekan Likuiditas G3 USD `< −$150B`.
- **Kebijakan HEADWIND**: Defensif kas atau short terbatas `≤ 0,25×` (menghilangkan drawdown negatif kaki short simetris).
- **Dampak Empiris**: Memangkas MaxDD historis dari `85–87%` menjadi `30–45%` sambil menjaga Sharpe stabil pada D=0, D+1, dan biaya transaksi 25 bps. Bukti lengkap pada [Studi PIT RQ-02 & RQ-03](/id/backtest/studies/rq02-rq03-metals-crypto/).

### Overlay Defensif Logam Mulia (RQ-02 · XAUUSD, XAGUSD)

- **Kondisi Defensif Long**: `Kuadran Dalio == DEFLATION` ATAU `FEDBOARD:EBP ≥ +0,50 pp`.
- **Dampak Empiris (1980–2026)**: Sharpe 20d `+0,549` (`p = 0,0156`), memangkas MaxDD dari `70,5%` (Buy-and-Hold) menjadi `32,0%`, tervalidasi silang di XAGUSD (`+0,503` s.d. `+0,579`).
- **Guard Kematangan Sampel**: Perubahan bobot `etf_flow` (`gld_tonnes` n=82) dan `pboc_gold_flow` ditahan hingga `≥ 12` bulan observasi terkumpul.

## Katalog Lengkap Driver IMPACT

| Driver | Tipe | Status Bukti | Aturan Aktif |
|---|---|---|---|
| US 10Y Real Yield (TIPS · DFII10) | `SYMMETRIC` | `CONDITIONAL_EDGE` | 20h ΔDFII10 ≤ −8 bp → +1 (bullish Logam & Indeks, dibalik untuk USDJPY); ≥ +8 bp → −1. Dihapus dari CRYPTO (I-075) dan DXY (RQ-01a D7). |
| Fed Broad Dollar Index (DTWEXBGS) | `SYMMETRIC` | `CONFIRMED_EDGE` | Δ20d ≤ −0,6% → +1 (dibalik untuk USDJPY); ≥ +0,6% → −1. Bobot ENERGY dinaikkan 18 → 24 pada I-075. |
| Fed Balance Sheet Flow 4W (WALCL) | `SYMMETRIC` | `CONDITIONAL_EDGE` | Δ4w WALCL > +$15B → +1; < −$25B → −1 (METALS, INDICES, CRYPTO). |
| Kompas Makro 6-Pilar (Linear) | `SYMMETRIC` | `REDUCED` | Pita konfirmasi linier (Skor Rezim ≥ +0,40 → +1; ≤ −0,40 → −1; ambang klasifikasi Kompas Utama adalah ≥ +0,30 RISK-ON / ≤ −0,30 RISK-OFF). Dipertahankan hanya untuk ENERGY & HG1; dihapus dari INDICES & CRYPTO pada I-075. |
| US High-Yield Credit Spread (OAS) | `SYMMETRIC` | `CONFIRMED_EDGE` | Δ20d HY OAS ≤ −15 bp → +1; ≥ +25 bp → −1 (INDICES, CRYPTO). Bobot diselaraskan 14 → 12 pada I-075. |
| Rasio Total-Return HYG / IEF (Kredit HY vs Treasury) | `SYMMETRIC` | `CONFIRMED_EDGE` | BTCUSD saja (w=12): z-score kausal 252 hari rasio total-return HYG/IEF ≥ +0,75σ → +1; ≤ −0,75σ → −1. Diaktifkan bersama OFR_FSI_TOTAL pada I-099 (RQ-06 + RQ-07). |
| OFR Financial Stress Index Total (Stres Sistemik Lintas Pasar) | `SYMMETRIC` | `CONFIRMED_EDGE` | BTCUSD saja (w=12): z-score kausal 252 hari OFR:FSI_TOTAL ≤ −0,75σ → +1 (kondusif); ≥ +0,75σ → −1 (stres sistemik). Diaktifkan bersama HYG/IEF pada I-099 (RQ-06 + RQ-07). |
| VIX Term Structure (VIX9D / VIX) | `VOL_ALERT` | `ASYMMETRIC_GUARD` | INDICES saja: Contango (< 0,85) → +1 (w=10). Backwardation (≥ 1,0) → imp=0, w=0 sebagai '1–5d Vol Alert'. Dicabut dari CRYPTO pada I-075. |
| Geopolitical Risk Index (GPRD) | `ASYMMETRIC_GUARD` | `CONDITIONAL_EDGE` | GPRD ≥ 140 atau Δ10d ≥ +35 → +1 untuk XAUUSD, CL1, BZ1; normal → 0. |
| ECB − Fed Policy Rate Spread | `SYMMETRIC` | `REDUCED` | ECBDFR − DFF > 0 → +1; ≤ −1,0% → −1 (EURUSD). Bobot dipangkas 18 → 6 pada I-075. |
| BoE − Fed Policy Rate Spread | `SYMMETRIC` | `DROPPED_RQ01A` | Dihapus dari GBPUSD pada RQ-01a G6 (digantikan oleh spread yield 2Y AS−Inggris w=24 + rasio Copper/Gold w=14 setelah policy rate BoE statis menurunkan Sharpe ablasi GBPUSD sebesar −0,212). |
| Fed − BoJ Policy Rate Spread | `SYMMETRIC` | `REDUCED` | DFF − POLICY_BOJ ≥ +2,0% → +1; ≤ +0,75% → −1 (USDJPY). Bobot dipangkas 16 → 8 pada I-075. |
| 2Y Sovereign Spread (US − Jerman) | `SYMMETRIC` | `CONFIRMED_EDGE` | Δ20d (US2Y − DE2Y) ≥ +12 bp → −1 (bearish EURUSD); ≤ −12 bp → +1. Bobot dinaikkan 16 → 24 pada I-075. |
| 2Y Sovereign Spread (US − Inggris) | `SYMMETRIC` | `CONFIRMED_EDGE` | Δ20d (US2Y − UK2Y) ≥ +12 bp → −1 (bearish GBPUSD); ≤ −12 bp → +1. Bobot dinaikkan 16 → 24 pada I-075. |
| 2Y Sovereign Spread (US − Jepang) | `SYMMETRIC` | `CONFIRMED_EDGE` | Δ20d (US2Y − JP2Y) ≥ +12 bp → +1 (bullish USDJPY); ≤ −12 bp → −1. Bobot dinaikkan 16 → 24 pada I-075. |
| Global CB Liquidity (Fed + ECB + BoJ USD) | `SYMMETRIC` | `CONFIRMED_EDGE` | Δ13w total neraca G3 terkonversi USD > +$150B → +1; < −$150B → −1. Bobot CRYPTO dinaikkan 14 → 20 pada I-075. |
| Fed Financial Conditions Impulse (FCI-G 3Y · Impuls 3M) | `SYMMETRIC` | `CONFIRMED_EDGE` | Aktif pada CRYPTO (BTCUSD, ETHUSD · I-075, w=14) & YM1 (Dow Jones 30 · RQ-04 V3 Siklikal+Paritas, w=14): 3b ΔFCIG_3YR ≤ −0,20 pp (longgar) → +1; ≥ +0,20 pp (ketat) → −1 (minimal 2 rilis). |
| Fed Excess Bond Premium (EBP · Guard Asimetris) | `ASYMMETRIC_GUARD` | `ASYMMETRIC_GUARD` | Asimetris (I-075): EBP ≥ +0,50 pp → −1 pada INDICES (w=18) & CRYPTO (w=12), serta +1 pada XAUUSD (w=16). Saat EBP < +0,50 pp → imp=0, w=0 (tanpa bias konstan). |
| ICE BofA MOVE Index (Bond Volatility) | `SYMMETRIC` | `CONDITIONAL_EDGE` | MOVE ≥ 115 atau Δ20d ≥ +15 → −1; MOVE ≤ 85 → +1 (XAUUSD, ES1, NQ1, USDJPY). Bobot USDJPY dinaikkan 12 → 16 pada I-075. |
| CBOE Gold Implied Volatility (GVZ) | `SYMMETRIC` | `CONDITIONAL_EDGE` | XAUUSD: GVZ ≥ 26 dan Δ20d ≥ +4 → −1; GVZ ≤ 15 → +1. |
| CBOE Crude Oil Implied Volatility (OVX) | `SYMMETRIC` | `CONDITIONAL_EDGE` | CL1/BZ1: OVX ≥ 45 dan Δ20d ≥ +6 → −1; OVX ≤ 28 → +1. |
| Nasdaq / S&P 500 Vol Ratio (VXN / VIX) | `SYMMETRIC` | `CONFIRMED_EDGE` | NQ1: VXN/VIX ≥ 1,38 → −1; ≤ 1,15 → +1. Bobot dinaikkan 8 → 16 pada I-075. |
| CBOE SKEW Index (Left-Tail Risk) | `SYMMETRIC` | `CONDITIONAL_EDGE` | ES1/NQ1: SKEW ≥ 148 → −1; ≤ 125 → +1. |
| S&P 500 Constituent Breadth & EW−CW Spread | `SYMMETRIC` | `CONDITIONAL_EDGE` | INDICES: BROAD_RALLY → +1; BROAD_SELLOFF atau NARROW_LEADERSHIP → −1. |
| US Economic Surprise Index (ESI) | `SYMMETRIC` | `CONDITIONAL_EDGE` | ESI ≥ +0,40σ → +1; ≤ −0,40σ → −1 (dibalik pada EURUSD). |
| EUR/USD 3M Cross-Currency Basis | `SYMMETRIC` | `CONFIRMED_EDGE` | Basis ≤ −20 bp (kelangkaan USD offshore) → +1 DXY / −1 EURUSD; ≥ +5 bp → sebaliknya. Bobot EURUSD dinaikkan 10 → 14 pada I-075. |
| USD/CNY China FX Pulse (DEXCHUS) | `SYMMETRIC` | `CONDITIONAL_EDGE` | HG1: CNY menguat (Δ20d ≤ −0,8%) → +1; melemah (≥ +0,8%) → −1. XAUUSD: CNY melemah ≥ +1,0% → +1 (permintaan lindung nilai Tiongkok). |
| Copper / Gold Ratio (HG1 / XAUUSD) | `SYMMETRIC` | `CONDITIONAL_EDGE` | Δ20d ≥ +3,0% → +1 HG1 / −1 XAUUSD; ≤ −3,0% → sebaliknya. |
| CME CVOL Volatility Skew | `SYMMETRIC` | `CONFIRMED_EDGE` | CALL_SKEW → +1; PUT_SKEW → −1. Khusus USDJPY (JPVL), tanda DIBALIK karena kontrak futures CME adalah JPY/USD. |
| CME Options Front-Month Put/Call OI Ratio | `SYMMETRIC` | `CONFIRMED_EDGE` | PCR ≥ 1,35 → −1; ≤ 0,65 → +1. Bobot INDICES dinaikkan 10 → 14 pada I-075. |
| PBoC Sovereign Gold Reserves (SAFE) | `SYMMETRIC` | `CONDITIONAL_EDGE` | XAUUSD: ΔMoM > +0,5 ton → +1; < −0,5 ton → −1. |
| CNN Fear & Greed Index (Contrarian) | `SYMMETRIC` | `CONFIRMED_EDGE` | ES1/NQ1: ≤ 22 (Extreme Fear) → +1; ≥ 78 (Extreme Greed) → −1. Bobot dinaikkan 8 → 12 pada I-075. |
| Mega-Cap Earnings Heavy Week | `VOL_ALERT` | `ASYMMETRIC_GUARD` | ES1/NQ1: muncul saat ≥ 15% bobot indeks merilis laporan keuangan dalam jendela −6/+14 hari (imp=0, w=8: peringatan risiko gap terjadwal). |
| CFTC COT Positioning Z-Score (156w) | `SYMMETRIC` | `CONDITIONAL_EDGE` | z ≥ +1,8 (crowded long) → −1; z ≤ −1,5 (washed out) atau +0,4 ≤ z < +1,8 → +1; lainnya → 0. |
| CME Futures Open Interest Flow (4-Quadrant) | `SYMMETRIC` | `CONFIRMED_EDGE` | NEW_LONGS atau LONG_LIQUIDATION → +1; NEW_SHORTS atau SHORT_COVERING → −1. |
| Spot ETF 5D Net Flow (BTC, ETH, GOLD, SILVER) | `SYMMETRIC` | `CONDITIONAL_EDGE` | BTC/ETH: akumulasi 5 hari > +$25M → +1, < −$25M → −1. GOLD/SILVER: ACCUMULATION → +1, DISTRIBUTION → −1. |
| FINRA Dark-Pool Daily Short Volume Ratio | `SYMMETRIC` | `CONDITIONAL_EDGE` | SPY/QQQ/DIA: rasio short teragregasi lintas venue ≥ 58% → −1; ≤ 44% → +1. |
| AI News Sentiment Radar (Half-Life Decay) | `SYMMETRIC` | `CONDITIONAL_EDGE` | Radar skor ≥ +0,20 atau BULLISH → +1; ≤ −0,20 atau BEARISH → −1. |

## Ringkasan Kalibrasi (I-075 · 2026-12-02)

Kalibrasi empiris pertama pada bobot & aturan IMPACT berdasarkan backtest PIT anti look-ahead 1973–2026 (I-074). Kompas Utama v2 (model Kompas 6-Pilar) tetap tetap menggunakan spesifikasi baseline terkalibrasi.

| Aksi | Driver | Cakupan | Sebelum | Sesudah | Rasional Empiris |
|---|---|---|---|---|---|
| `INCREASE` | `g4_liquidity` | CRYPTO (BTCUSD, ETHUSD) | w=14 | w=20 | CONFIRMED_EDGE #1 di kripto (IC +0,1693, FDR 0,0005, ΔSharpe ablasi +0,117). |
| `ADD` | `fed_fcig` | CRYPTO (BTCUSD, ETHUSD) | Tidak aktif | w=14 (impuls 3M ±0,20 pp) | Memanfaatkan FEDBOARD:FCIG_3YR Fase 2 dengan impuls 3-bulanan (menghindari inversi tanda level mentah −0,155; IC positif di BTC +0,051 & ETH +0,091). |
| `INCREASE` | `vxn_ratio` | NQ1 | w=8 | w=16 | Satu-satunya driver ekuitas multi-dekade yang lolos BH-FDR (IC +0,1244, FDR 0,0192) dan mencetak ΔSharpe ablasi tertinggi (+0,089). |
| `INCREASE` | `cme_options_pcr` | INDICES (ES1, NQ1) | w=10 | w=14 | IC +0,5128 (FDR 0,0032) pada kohort overlap opsi CME. |
| `INCREASE` | `cnn_fg` | ES1, NQ1 | w=8 | w=12 | Sinyal kontrarian terkonfirmasi (IC +0,2681, FDR 0,0120, n=572). |
| `REDUCE` | `credit_oas` | INDICES, CRYPTO | w=14 | w=12 | Diselaraskan agar tidak memicu ambang skor ±20 sendirian tanpa konfirmasi driver lain. |
| `INCREASE` | `yield_diff_2y_*` | EURUSD, GBPUSD, USDJPY | w=16 | w=24 | Menggantikan dominasi policy rate statis; spread 2Y US−JP mencetak ΔSharpe ablasi +0,215 (FDR 0,0442). |
| `REDUCE` | `rate_diff_eur / gbp / jpy` | EURUSD, GBPUSD, USDJPY | w=18 / 18 / 16 | w=6 / 6 / 8 | Level suku bunga kebijakan statis sudah priced-in dan menurunkan Sharpe ablasi GBPUSD sebesar −0,212. |
| `INCREASE` | `xccy_basis / move_vol / broad_usd` | EURUSD / USDJPY / ENERGY | w=10 / 12 / 18 | w=14 / 16 / 24 | xccy_basis IC +0,2909 (FDR 0,0127), broad_usd ENERGY IC +0,109 (FDR 0,0036, ΔSharpe +0,216). |
| `ASYMMETRIC` | `fed_ebp` | INDICES, CRYPTO, +XAUUSD | Linear +1 saat ≤ −0,10; tidak ada di XAUUSD | Guard ≥ +0,50 pp: INDICES −1 (w18), CRYPTO −1 (w12), XAUUSD +1 (w16); normal 0/w0 | Studi 645 bulan membuktikan EBP ≥ +0,50 pp memangkas return US500 ke +0,03% (vol 2×) dan melipatgandakan return XAUUSD 3× (+1,03%/bln). |
| `ASYMMETRIC` | `vix_term` | INDICES (dicabut dari CRYPTO) | Backwardation → −1 (w=14); aktif di CRYPTO | Backwardation → 0/w0 (1–5d Vol Alert); Contango < 0,85 → +1 (w10); dicabut dari CRYPTO | Sinyal bearish 20d saat backwardation memiliki IC negatif signifikan (−0,082, FDR 0,0009) karena menjual di titik pantulan kapitulasi. |
| `DROP` | `macro_regime / real_yield / vix_term` | macro_regime (INDICES & CRYPTO); real_yield & vix_term (CRYPTO) | Aktif linear di INDICES & CRYPTO | Dicabut dari skor IMPACT (Kompas Utama tetap tampil terpisah) | Menghapus ketiganya menaikkan Sharpe ablasi historis: macro_regime INDICES (+0,112), CRYPTO (+0,073), real_yield CRYPTO (+0,066), vix_term CRYPTO (+0,101). |

Kalibrasi lanjutan pasca-I-075 yang telah selesai diverifikasi PIT: [RQ-01a (DXY D7 & GBPUSD G6)](/id/backtest/studies/rq01a-fx-long-history/) dan [RQ-04 (YM1 V3 Siklikal+Paritas)](/id/backtest/studies/rq04-ym1-cyclical/). Lihat statistik lengkap Sebelum/Sesudah di [Hasil Backtest PIT](/id/backtest/results/) atau buka langsung [Overview 39 Aset ↗](https://watch.srikresna.tech/?page=overview) & [Bedah Aset Mendalam ↗](https://watch.srikresna.tech/?page=asset_deepdive).
