---
title: "Filosofi Glass-Box & Arsitektur Sistem"
description: "Arsitektur Glass-Box berorientasi EOD-first, pemisahan empat lapis analitik, dan batas probabilistik ΦARK WATCH."
---

ΦARK WATCH dibangun dengan arsitektur kaca transparan (Glass-Box) berorientasi EOD-first untuk swing trading lintas kelas aset. Sistem memisahkan secara ketat dua lapis keputusan agar tidak terjadi pencampuran sinyal makro menyeluruh dengan pendorong spesifik per aset.

:::note[Batas Probabilistik]
Baik Kompas Utama v2 maupun Skor Konteks IMPACT adalah skor konteks probabilistik EOD-first, BUKAN sinyal entry, stop-loss, atau take-profit otomatis. Penentuan eksekusi dan manajemen risiko tetap berada pada disiplin trader.
:::

## Alur Analitik End-to-End

```mermaid
flowchart LR
  T0["Tier-0 Official Agencies<br/>Fed, NY Fed, FRED/ALFRED,<br/>ECB, BoE, BoJ, BIS, CFTC, FINRA, OFR"] --> STORE["Verified Historical Data Store<br/>Append-Only Official Vintages"]
  T1["Tier-1 Cross-Validation<br/>Market & EOD Price Feeds"] --> STORE
  T2["Tier-2 Secondary Feeds<br/>Options, ETF Flows, Sentiment"] --> STORE
  STORE --> L1["Layer 1: Master Compass v2<br/>Pillars A-F + Dalio v2"]
  STORE --> L1B["Layer 1B: Daily Pulse<br/>JK Shock + Repo Plumbing"]
  STORE --> L2["Layer 2: IMPACT 39 Assets<br/>14 Core + 25 G8 FX Pairs"]
  STORE --> L2B["Layer 2B: Shapley R2 D=0<br/>+ Fast Daily Bias 1-5D"]
  L1 --> UI["watch.srikresna.tech<br/>Interactive Terminal"]
  L1B --> UI
  L2 --> UI
  L2B --> UI
  STORE -. "Strict PIT Backtest<br/>1973-2026" .-> WIKI["research.srikresna.tech<br/>Quantitative Research Wiki"]
```

## Empat Lapis Analitik yang Dipisahkan Secara Ketat

### Lapis 1 · Kompas Utama v2 (Pilar A–F + Kuadran Dalio v2)

**Peran Analitik:** Mengukur cuaca makro AS secara menyeluruh pada skala −2 s.d. +2 dan memetakan rezim ekonomi ke 4 kuadran Pertumbuhan × Inflasi.

```text
Regime Score = clip(Σ(W_k · z_k) / ΣW_k, −2, +2); tiap sub-faktor di-winsorize pada ±3σ sebelum diagregasi.
```

**Rasional Desain:** Bobot lebih besar pada Pilar A dan B (40% gabungan) didasarkan pada temuan empiris AQR dan Federal Reserve FCI-G bahwa biaya diskonto riil dan kurva kebijakan mendahului siklus pertumbuhan ekonomi dan stres kredit. Sumbu Y Kuadran Dalio memakai heat_z bertanda (+ di atas 2%, − di bawah 2%) agar deflasi tidak tercampur dengan overheating.

:::caution[Batas Empiris]
Peringatan empiris: jangan memakai Kompas Utama Risk-On/Risk-Off secara langsung untuk arah XAUUSD (backtest 1979–2026 menghasilkan Sharpe −0,08). Emas memerlukan IMPACT XAUUSD, Kuadran DEFLATION, dan katalis FEDBOARD:EBP.
:::

**Referensi:**
- Ilmanen, Maloney & Ross (2014), 'Exploring Macroeconomic Sensitivities', Journal of Portfolio Management 40(3)
- Ajello, Cavallo, Favara, Peterman, Schindler & Sinha (2023), 'A New Index to Measure U.S. Financial Conditions', FEDS Notes
- Bridgewater All Weather Framework (Growth × Inflation 4-Quadrant Matrix)

### Lapis 2 · Skor Konteks IMPACT (14 Aset Lintas Kelas)

**Peran Analitik:** Menggabungkan driver makro, aliran institusional (COT, CME VOI/CVOL/Options, FINRA, Spot ETF, PBoC), dan sentimen NLP spesifik per aset ke skor −100 s.d. +100 (TAILWIND ≥ +20, HEADWIND ≤ −20, MIXED di antara keduanya).

```text
Score = round((Σ(impact_i · weight_i) / Σ(weight_i)) · 100), dengan impact_i ∈ {−1, 0, +1}; guard asimetris memakai weight=0 saat kondisi normal agar tidak menciptakan bias konstan.
```

**Rasional Desain:** Setiap aset merespons saluran makro yang berbeda (misalnya USDJPY didorong spread 2Y US−JP dan MOVE, kripto didorong likuiditas G3 USD dan impuls FCI-G 3 bulan, indeks AS didorong VXN/VIX dan posisi opsi). Kalibrasi I-075 menyesuaikan bobot berdasarkan bukti PIT 1973–2026 dan mencabut driver yang menurunkan Sharpe ablasi.

:::caution[Batas Empiris]
Nilai positif tinggi berarti konfluensi faktor pendorong searah, bukan jaminan probabilitas menang 100%. Untuk kripto, gunakan layer konteks risiko PIT RQ-03 (skala vol 20h √252 target 40%, veto Pilar F/G3, HEADWIND = kas atau short ≤ 0,25×) yang memangkas MaxDD dari 82–85% ke 30–45%; untuk emas/perak, perhatikan overlay defensif Long-biased RQ-02 dan kematangan sampel Fase 1.
:::

**Referensi:**
- ΦARK WATCH Empirical PIT Calibration Backtest (1973–2026, I-074 & I-075)
- Gilchrist & Zakrajšek (2012), 'Credit Spreads and Business Cycle Fluctuations', American Economic Review 102(4)
- Favara, Gilchrist, Lewis & Zakrajšek (2016), 'Updating the Recession Risk and the Excess Bond Premium', FEDS Notes

### Lapis 1B · Daily Policy & Liquidity Pulse (Harian)

**Peran Analitik:** Memantau kejutan kebijakan moneter harian (FedWatch Δ1d/Δ5d, ekspektasi 2Y murni DGS2 − ACMTP02, front-end 1Y−3M, dan klasifikasi shock harian Jarociński–Karadi) serta termometer harga pendanaan & cash-drain harian (SOFR−IORB, dispersi P99−P1, TGCR−BGCR, SRF, OFR DVP bilateral repo, PDFTR-USTET fails, MOVE, EUR/USD xccy, dan kalender settlement lelang Treasury 5 hari kerja).

```text
JK Shock 60d z(ΔDGS2, ΔES1, ΔT10YIE, ΔDFII10); Plumbing Status ∈ {ABUNDANT, WATCH, TIGHTENING, ACUTE_SCARCITY}; Cash-Drain Flag = (ONRRP < $150B) ∧ FundingTight ∧ (Settle5BD ≥ $50B ∨ NetIssuance5D ≥ $25B).
```

**Rasional Desain:** Pilar makro bulanan/mingguan bergerak lambat saat terjadi repricing FOMC mendadak atau kelangkaan repo bilateral. Lapis 1B memberikan sinyal harian tanpa mengubah bobot Kompas Utama v2 (model Kompas 6-Pilar tetap terkunci).

:::caution[Batas Empiris]
Klasifikasi shock harian dan status plumbing bersifat kontekstual (bukan sinyal eksekusi otomatis). Cash-drain hanya dinyalakan secara kondisional saat penyangga ON RRP menipis dan harga pendanaan mengetat.
:::

**Referensi:**
- Jarociński & Karadi (2020), 'Deconstructing Monetary Policy Surprises', AEJ: Macroeconomics 12(2)
- Office of Financial Research (OFR) Short-Term Funding Monitor (Cleared Bilateral DVP Repo)
- Lopez-Salido & Vissing-Jorgensen (2023), 'Reserve Demand, Interest Rate Control, and Quantitative Tightening'

### Lapis 2B · Active Macro Drivers (Exact Shapley R²) & Fast Daily Bias (1–5D)

**Peran Analitik:** Memisahkan secara ketat diagnostik kontemporer D=0 (Exact Shapley R² + EWMA standardized beta half-life 18h, memakai DXY lag-0 harian dan mengecualikan own-asset vol seperti VIX di indeks / GVZ di emas) dari Fast Daily Bias (1–5D) yang dibangun murni dari variabel state persisten/kondisional.

```text
φ_i = Σ_{S⊆F\{i}} [|S|!(K−|S|−1)!/K!] · (R²_w(S∪{i}) − R²_w(S)); Fast Bias (1–5D) = round(Σ(impact_i · w_i)/Σw_i · 100).
```

**Rasional Desain:** Korelasi D=0 menjawab 'apa yang menggerakkan aset hari ini', sedangkan proyeksi 1–5 hari hanya boleh berasal dari state persisten/kondisional (JK shock, FedWatch Δ1d/Δ5d, DXY Δ5d, spread 2Y Δ5d, kelangkaan SOFR−IORB, Spot ETF 5d, CME VOI/CVOL, News Radar, dan saluran geopolitik/energi emas berkondisi kredit/likuiditas per BIS WP 1380).

:::caution[Batas Empiris]
Terpisah penuh dari skor swing 20D terkalibrasi (I-075..I-082). Validasi empiris PIT (D=0 & D+1, HAC, BH-FDR) di kerangka backtest PIT menjaga agar tidak terjadi drift antara live dan riset.
:::

**Referensi:**
- Lindeman, Merenda & Gold (1980) / Shapley (1953) Exact R² Decomposition
- BIS Working Papers No. 1380 (Gold Safe-Haven Conditioning under Credit/Liquidity Regimes)
- ΦARK WATCH I-083 Layer 1B & Layer 2B Architecture

## Langkah Baca Berikutnya

- [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/): Rumus dan bobot Pilar A–F
- [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/): Skor per aset (14 inti + 25 pasangan FX G8) dan layer risiko
- [Workbench Kuantitatif Institusional](/id/quant/analogues-pit/): Analog Rezim Historis, Spillover GFEVD, BSADF, FX BIS-105, Musiman, GLI, & Event-Study CAR
- [Meja Institusi (5 Meja)](/id/desks/treasury-plumbing/): Plumbing Treasury, Dolar Global, FX G8 & Bank Sentral, Kripto Institusional, & Komoditas Fisik
- [Hasil Empiris PIT (1973–2026)](/id/backtest/results/): Bukti Sharpe, IC, HAC, dan BH-FDR
- [Panduan Belajar Dari Nol](/id/start-here/explained/00-overview/): Kurikulum dasar Blok A–I dan provenance EOD
- [Glosarium Lengkap](/id/glossary/): Definisi lengkap 128 istilah sistem
- [Buka Overview Hari Ini di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)
