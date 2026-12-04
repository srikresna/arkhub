---
title: "Lapis 1B & 2B: Daily Pulse, Exact Shapley R² & Fast Bias 1–5D"
description: "Daily Policy & Liquidity Pulse (shock Jarociński–Karadi, repo OFR DVP, cash-drain 5 hari kerja), atribusi Exact Shapley R² kontemporer, dan Fast Daily Bias 1–5D."
---

## Lapis 1B · Daily Policy & Liquidity Pulse

Memantau kejutan kebijakan moneter harian (FedWatch Δ1d/Δ5d, ekspektasi 2Y murni DGS2 − ACMTP02, front-end 1Y−3M, dan klasifikasi shock harian Jarociński–Karadi) serta termometer harga pendanaan & cash-drain harian (SOFR−IORB, dispersi P99−P1, TGCR−BGCR, SRF, OFR DVP bilateral repo, PDFTR-USTET fails, MOVE, EUR/USD xccy, dan kalender settlement lelang Treasury 5 hari kerja).

```mermaid
flowchart LR
  IN["Daily Market & Repo Inputs<br/>FedWatch, DGS2, ES1, SOFR-IORB, OFR DVP"] --> L1B["Layer 1B: Daily Pulse<br/>JK Shock (60d) + Repo Plumbing"]
  IN --> D0["Layer 2B (D=0 Contemporaneous)<br/>Exact Shapley R2 (half-life 18d)"]
  IN --> D15["Layer 2B (1-5D Persistent State)<br/>Fast Daily Bias (-100 to +100)"]
  D0 -. "Strict Isolation:<br/>Never leaked to 1-5D" .-> D15
```

### 1. Daily Policy Pulse & Klasifikasi Shock Jarociński–Karadi (60h)

Memantau repricing kebijakan moneter harian tanpa mengubah bobot Kompas Utama v2: FedWatch `Δ1d` / `Δ5d`, ekspektasi 2Y murni (`DGS2 − ACMTP02`), kemiringan front-end (`1Y − 3M`), serta ko-gerakan terstandar 60 hari dari `ΔDGS2`, `ΔES1`, `ΔT10YIE`, dan `ΔDFII10` mengikuti Jarociński & Karadi (2020).

| Rezim Harian | ΔDGS2 | ΔES1 | Makna Ekonomi |
|---|---|---|---|
| `MONETARY_HAWKISH` | `+` (`z ≥ +0.75`) | `−` (`z ≤ −0.50`) | Kejutan pengetatan kebijakan moneter murni (`z_DFII10 ≥ z_T10YIE`); suku bunga riil naik menekan saham |
| `DOVISH_EASING` | `−` (`z ≤ −0.75`) | `+` (`z ≥ +0.50`) | Kejutan pelonggaran kebijakan moneter murni; yield front-end turun mendorong saham |
| `GROWTH_UP` | `+` (`z ≥ +0.50`) | `+` (`z ≥ +0.50`) | Kejutan pertumbuhan dan permintaan positif yang mengangkat yield dan saham bersamaan |
| `INFLATION_SUPPLY` | `+` / `0` (`z_T10YIE ≥ +0.75..1.0`) | `−` (`z ≤ −0.35`) | Kejutan inflasi sisi pasokan saat breakeven melampaui yield riil dan saham melemah |
| `RISK_OFF_FLIGHT` | `−` (`z ≤ −0.50`) | `−` (`z ≤ −0.50`) | Pelarian ke aset aman atau kekhawatiran pertumbuhan yang menekan yield dan saham bersamaan |
| `QUIET` | `|z| < 0.75` | `|z| < 0.75` | Tidak ada kejutan harian signifikan pada yield 2Y, breakeven, maupun ekuitas |

### 2. Daily Liquidity Plumbing & Cash-Drain Kondisional 5 Hari Kerja

Memantau kelangkaan harga pendanaan harian melalui `SOFR − IORB`, dispersi suku bunga (`P99 − P1`), `TGCR − BGCR`, Standing Repo Facility (`SRF`), repo bilateral resmi Tier-0 Office of Financial Research (`OFR:REPO_DVP_RATE`, `OFR:REPO_DVP_VOL`), settlement fails primary dealer (`PDFTR-USTET`), `MOVE`, basis cross-currency `EUR/USD`, dan kalender settlement lelang Treasury 5 hari kerja.

$$
\text{CashDrainFlag} = (\text{ONRRP} < 150\text{B}) \land \text{FundingTight} \land \bigl(\text{Settle}_{5\text{BD}} \ge 50\text{B} \lor \text{NetIssuance}_{5\text{D}} \ge 25\text{B}\bigr)
$$

- **Plumbing States**: `ABUNDANT`, `WATCH`, `TIGHTENING`, `ACUTE_SCARCITY`.
- **Glossary Links**: [`daily_policy_pulse`](/id/glossary/daily_policy_pulse/), [`jk_daily_shock`](/id/glossary/jk_daily_shock/), [`daily_liquidity_pulse`](/id/glossary/daily_liquidity_pulse/), [`ofr_dvp_repo`](/id/glossary/ofr_dvp_repo/).

## Lapis 2B · Pemisahan Ketat Atribusi D=0 vs Fast Daily Bias 1–5D

Memisahkan secara ketat diagnostik kontemporer D=0 (Exact Shapley R² + EWMA standardized beta half-life 18h, memakai DXY lag-0 harian dan mengecualikan own-asset vol seperti VIX di indeks / GVZ di emas) dari Fast Daily Bias (1–5D) yang dibangun murni dari variabel state persisten/kondisional.

### 1. Active Macro Drivers Now (Exact Shapley R² · D=0)

Mendekomposisi proporsi varians kontemporer (`R²`) pada hingga `K ≤ 7` faktor return makro harian memakai pembobotan EWMA (`half-life = 18` hari bursa, minimum `25` observasi, maksimum `90` observasi) dengan regularisasi ridge `1e-6`. Nilai Exact Shapley menjamin pembagian varians non-negatif yang berjumlah persis sama dengan `R²` total meski antar faktor saling berkorelasi.

$$
\phi_i = \sum_{S \subseteq F \setminus \{i\}} \frac{|S|!\,(K - |S| - 1)!}{K!}\Bigl(R^2_w(S \cup \{i\}) - R^2_w(S)\Bigr), \qquad w_a = 2^{-a / 18}
$$

| Aset Target | Faktor Own-Asset yang Dikecualikan | Alasan |
|---|---|---|
| `ES1`, `US500`, `NQ1`, `YM1` | `vix_vol` | Mencegah penjelasan tautologis oleh volatilitas indeks saham sendiri |
| `XAUUSD`, `XAGUSD` | `gvz_vol` | Mencegah volatilitas tersirat emas mendominasi R² logam mulia |
| `CL1`, `BZ1` | `oil_cl1` | Mencegah regresi harga minyak terhadap dirinya sendiri |
| `DXY` | `dxy_daily` | Mencegah regresi DXY terhadap dirinya sendiri |

### 2. Fast Daily Bias (1–5D)

Dibangun murni dari variabel state persisten dan kondisional (`JK shock`, `FedWatch Δ1d/Δ5d`, `DXY Δ5d`, `spread 2Y Δ5d`, kelangkaan `SOFR − IORB`, `Spot ETF 5d`, `CME VOI/CVOL`, `News Radar`, serta saluran geopolitik/energi emas berkondisi kredit/likuiditas sesuai BIS WP 1380). Atribusi kontemporer D=0 TIDAK PERNAH dicampurkan ke bias arah 1–5D.

:::caution[Status Validasi PIT (2015–2026)]
Backtest PIT produksi (2015–2026, n=3.231 hari, horizon 5d) mengonfirmasi fast_daily_bias positif moderat di EURUSD (D0 +0,49, p=0,046), USDJPY (D0 +0,44 / D1 +0,18), HG1 (D0 +0,33 / D1 +0,23), XAUUSD (D0 +0,23 / D1 +0,25), BZ1 (+0,25 / +0,20), dan YM1 (+0,21 / +0,19), namun fdr_p > 0,05 lintas 14 aset: sehingga tepat berfungsi sebagai konteks bias harian, bukan sinyal eksekusi mekanis.
:::

Lihat tabel PIT 14 aset 1–5D lengkap di [Hasil Backtest PIT](/id/backtest/results/), telusuri glosarium [`active_drivers_shapley`](/id/glossary/active_drivers_shapley/) & [`fast_daily_bias`](/id/glossary/fast_daily_bias/), atau pantau telemetri live pada [Pipa Likuiditas ↗](https://watch.srikresna.tech/?page=liq_plumbing) & [Suku Bunga & Bank Sentral ↗](https://watch.srikresna.tech/?page=macro_rates).
