---
title: "Event-Study CAR Fan, Audit Walk-Forward Live & Stress-Test Portofolio"
description: "Event-Study CAR Fan kausal ketat PIT (t-5 hingga t+10), Audit Sinyal Walk-Forward Live berbasis Newey-West HAC dengan penjagaan sampel, serta Lab Stress-Test Portofolio untuk replay krisis historis dan guncangan makro parametrik."
sidebar:
  order: 5
---

Sebelum menempatkan risiko di sekitar katalis makroekonomi atau memercayai sinyal arah live, alur kerja institusional mengajukan tiga pertanyaan tegas: *Bagaimana perilaku nyata harga aset sebelum dan sesudah kejutan makro? Apakah sinyal live kita sedang bekerja out-of-sample hari ini? Dan seberapa besar potensi rugi portofolio multi-aset saat krisis?* Workbench **Studi Peristiwa, Audit Walk-Forward & Stress-Test** menjawab ketiganya secara kuantitatif.

[Buka Studi Peristiwa, Audit & Stress Lab di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)

## 1. Event-Study CAR Fan v2 (`t−5 → t+10` · Strict PIT)

Mengukur lintasan **Cumulative Abnormal Return (CAR)** seluruh aset inti ditambah **`TLT`** (ETF Treasury 20Y+) dan **`XLE`** (ETF Sektor Energi) sepanjang jendela 16 hari bursa di sekitar katalis makro utama: **CPI AS**, **Non-Farm Payrolls (NFP)**, **Core PCE**, **Keputusan Suku Bunga FOMC**, **Inventori Minyak Mingguan EIA (`EIA_WEEKLY`)**, dan **Permintaan Lelang US Treasury (`UST_AUCTION_DEMAND`)**.

$$
\text{CAR}_i(\tau) = \prod_{s=t_0}^{\tau} (1 + r_{i,s}) - 1, \qquad z_{\text{surprise}}(t) = \frac{\text{Aktual}_t - \text{Konsensus}_t}{\sigma_{\text{expanding},\,\le t-1}}
$$

### Penjagaan Statistik Institusional

1. **Z-Score Kejutan Ekspansif Kausal PIT**: Menstandarkan setiap rilis historis murni menggunakan simpangan baku historis yang sudah tersedia *sebelum* tanggal rilis tersebut (`≤ t−1`), menghilangkan kebocoran varians masa depan yang mengacaukan klasifikasi bucket kejutan.
2. **Hanya Rilis yang Sudah Selesai**: Jadwal kalender mendatang yang angka aktualnya belum rilis dikecualikan secara ketat dari statistik CAR historis.
3. **Penyelarasan Hari Bursa AS & Tanggal Rilis Resmi**: Offset return aset (`t−5` hingga `t+10`) bergerak murni pada hari kerja bursa AS. Tanggal survei mingguan EIA (Jumat) diselaraskan ketat ke tanggal rilis resmi hari Rabu (`+5` hari kalender) dengan volume minyak distandarkan ke juta barel (`M bbl`) dan dievaluasi melawan norma musiman 5 tahun (`Penarikan Berat` / `Sesuai Ekspektasi` / `Penambahan Berat`).
4. **Kesadaran Polaritas Katalis**: Memisahkan kejutan inflasi/tenaga kerja standar (`Above` / `Inline` / `Below`) dari skor permintaan komposit **`UST_AUCTION_DEMAND`** (`0,6 × z_Indirect − 0,4 × z_Dealer`, dikelompokkan ke `Tail Shock` / `Normal` / `Indirect Kuat`) dan polaritas penarikan stok **`EIA_WEEKLY`**.
5. **Penjagaan Sampel Minimum Pita P25–P75**: Pita antar-kuartil (`P25–P75`) hanya dirender bila bucket kejutan memiliki jumlah episode historis yang memadai, mencegah sampel sangat kecil tampak seolah presisi.

## 2. Audit Sinyal Walk-Forward Live (Newey–West HAC)

Secara berkelanjutan mengaudit kinerja realisasi out-of-sample dari sinyal live [Matriks IMPACT](/id/models/impact-matrix/) lintas jendela bergulir (`30H`, `90H`, `180H`, `365H`, dan `ALL`) pada horizon tahan `5H` dan `20H`.

$$
\widehat{\operatorname{Var}}_{\text{HAC}}(h) = \hat{\gamma}_0 + 2\sum_{\ell=1}^{h-1}\left(1 - \frac{\ell}{h}\right)\hat{\gamma}_\ell, \qquad \text{Sharpe}_{\text{HAC}} = \frac{\bar{r}_h}{\sqrt{\widehat{\operatorname{Var}}_{\text{HAC}}(h)}} \cdot \sqrt{\frac{252}{h}}
$$

- **Koreksi Varians Horizon Tumpang-Tindih**: Return maju multi-hari (`5H` dan `20H`) saling bertumpuk antar hari perdagangan berurutan. Simpangan baku naif mengecilkan varians asli dan membesarkan rasio Sharpe secara semu. Audit menerapkan varians **Newey–West / Hansen–Hodrick HAC** dengan lag `h − 1`.
- **Penjagaan Sampel Minimum (`nSignals ≥ max(15, h)`)**: Ketika jendela pendek (seperti `30H` pada horizon `20H`) memiliki kurang dari `max(15, horizon)` sinyal arah aktif, audit secara jujur menampilkan `sampel belum cukup` (`—`) alih-alih mencetak rasio Sharpe ekstrem yang menyesatkan.
- **Information Coefficient (IC) & Win Rate**: Menyandingkan Sharpe terkoreksi HAC dengan rank Information Coefficient (`Spearman IC`) dan tingkat kemenangan arah agar peluruhan model atau pergeseran rezim terlihat transparan.

## 3. Lab Stress-Test Portofolio

Mensimulasikan potensi drawdown dan ketahanan diversifikasi portofolio multi-aset pada dua mode — **replay krisis historis** dan **guncangan makro parametrik** — sebelum risiko ditempatkan di pasar.

```mermaid
flowchart LR
  PORT["Bobot Portofolio Pengguna<br/>Long / Short Lintas 14 Aset Inti"] --> H["Replay Krisis Historis<br/>2008 GFC, 2020 COVID, Pengetatan 2022, dll."]
  PORT --> P["Guncangan Makro Parametrik<br/>Kustom ΔDFII10, ΔDXY, ΔHY OAS, ΔVIX"]
  H --> OUT["Estimasi P&L, Drawdown Puncak-ke-Dasar<br/>& Atribusi Kontributor Terburuk"]
  P --> BETA["Matriks Beta Faktor Makro 14x8<br/>Transmisi Linier & Kovarians Stres"]
  BETA --> OUT
```

### Dua Mode Simulasi Stres & Diagnostik Stres Institusional

1. **Replay Krisis Historis (6 Episode)**: Menerapkan lintasan return multi-aset aktual dari dislokasi sejarah besar — termasuk **Lonjakan Pendanaan Repo 2019** (`2019-09-12` s.d. `2019-09-25`), **Dash-for-Cash 2020**, **Guncangan Suku Bunga QT 2022**, **Stres Perbankan SVB 2023**, **Unwind Yen Carry 2024**, dan **Guncangan Tarif & Basis Treasury 2025** (`2025-04-02` s.d. `2025-04-11`) — langsung ke bobot portofolio Anda saat ini.
2. **Guncangan Makro & Stres Institusional Parametrik (7 Skenario)**: Menerjemahkan skenario makro inti (`EBP +50bp`, `DFII10 +50bp`, `VIX → 35`, `DXY +3%`) ditambah tiga guncangan plumbing dan volatilitas institusional (**`OFR FSI +2,0`**, **`MOVE → 140`**, dan **`COR1M → 70`**) melalui matriks beta Faktor Makro `14×8` dan Faktor Stres Institusional `14×6` (`OFR_FSI`, `VVIX`, `COR1M`, `MOVE`, `BAA_AAA`, `BTC_DVOL`).
3. **Strip Diagnostik 5-Rezim Stres Institusional**: Merangkum kerentanan struktural live lintas **Plumbing Repo**, **Permukaan Volatilitas**, **Kerentanan Basis-Trade**, **Leverage Kripto**, dan **Kelangkaan Fisik** tepat berdampingan dengan BSADF dan BIS-105.

## 4. Referensi Terkait & Tautan Terminal

- **Glosarium**: [`event_study_car_fan`](/id/glossary/event_study_car_fan/) · [`economic_surprise`](/id/glossary/economic_surprise/) · [`lineage_l4`](/id/glossary/lineage_l4/)
- **Fondasi Empiris**: [Protokol Anti Look-Ahead (Strict PIT)](/id/backtest/protocol/) · [Hasil Backtest PIT 1973–2026](/id/backtest/results/)
- **Alat Live**: [Buka Studi Peristiwa, Audit Walk-Forward & Stress Lab ↗](https://watch.srikresna.tech/?page=quant_events_audit)
