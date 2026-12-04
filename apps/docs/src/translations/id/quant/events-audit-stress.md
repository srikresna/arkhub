---
title: "Event-Study CAR Fan, Audit Walk-Forward Live & Stress-Test Portofolio"
description: "Event-Study CAR Fan kausal ketat PIT (t-5 hingga t+10), Audit Sinyal Walk-Forward Live berbasis Newey-West HAC dengan penjagaan sampel, serta Lab Stress-Test Portofolio untuk replay krisis historis dan guncangan makro parametrik."
sidebar:
  order: 5
---

Sebelum menempatkan risiko di sekitar katalis makroekonomi atau memercayai sinyal arah live, alur kerja institusional mengajukan tiga pertanyaan tegas: *Bagaimana perilaku nyata harga aset sebelum dan sesudah kejutan makro? Apakah sinyal live kita sedang bekerja out-of-sample hari ini? Dan seberapa besar potensi rugi portofolio multi-aset saat krisis?* Workbench **Studi Peristiwa, Audit Walk-Forward & Stress-Test** menjawab ketiganya secara kuantitatif.

[Buka Studi Peristiwa, Audit & Stress Lab di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)

## 1. Event-Study CAR Fan (`t−5 → t+10` · Strict PIT)

Mengukur lintasan **Cumulative Abnormal Return (CAR)** setiap aset terpantau sepanjang jendela 16 hari bursa di sekitar katalis makro utama: **CPI AS**, **Non-Farm Payrolls (NFP)**, **Core PCE**, **Keputusan Suku Bunga FOMC**, dan **Lelang US Treasury**.

$$
\text{CAR}_i(\tau) = \prod_{s=t_0}^{\tau} (1 + r_{i,s}) - 1, \qquad z_{\text{surprise}}(t) = \frac{\text{Aktual}_t - \text{Konsensus}_t}{\sigma_{\text{expanding},\,\le t-1}}
$$

### Penjagaan Statistik Institusional

1. **Z-Score Kejutan Ekspansif Kausal PIT**: Menstandarkan setiap rilis historis murni menggunakan simpangan baku historis yang sudah tersedia *sebelum* tanggal rilis tersebut (`≤ t−1`), menghilangkan kebocoran varians masa depan yang mengacaukan klasifikasi bucket kejutan.
2. **Hanya Rilis yang Sudah Selesai**: Jadwal kalender mendatang yang angka aktualnya belum rilis dikecualikan secara ketat dari statistik CAR historis.
3. **Penyelarasan Hari Bursa AS**: Offset return aset (`t−5` hingga `t+10`) bergerak murni pada hari kerja bursa AS sehingga rilis hari Jumat seperti NFP memetakan `t+1` tepat ke hari Senin, bukan baris akhir pekan pada umpan FX atau kripto.
4. **Kesadaran Polaritas Katalis**: Memisahkan kejutan inflasi/tenaga kerja standar (`Above` / `Inline` / `Below` konsensus untuk CPI, NFP, PCE, FOMC) dari **polaritas permintaan Lelang Treasury** (lelang kuat dengan bid-to-cover tinggi vs lelang lemah/tailing).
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

### Dua Mode Simulasi Stres

1. **Replay Krisis Historis**: Menerapkan lintasan return multi-aset aktual dari dislokasi sejarah besar — termasuk Krisis Keuangan Global 2008, Taper Tantrum 2013, Guncangan Likuiditas 2020, Guncangan Inflasi & Suku Bunga 2022, serta stres perbankan regional — langsung ke bobot portofolio Anda saat ini.
2. **Guncangan Makro Parametrik**: Menerjemahkan skenario makro pilihan Anda (misalnya `+50 bps` pada Yield Riil 10Y, `+3%` pada DXY, `+150 bps` pada High-Yield OAS, atau `+15` poin pada VIX) melalui [matriks Beta Faktor Makro 14×8](/id/quant/cross-asset-systemic/) untuk mengestimasi sensitivitas seketika dan mengungkap konsentrasi faktor tunggal yang tersembunyi.

## 4. Referensi Terkait & Tautan Terminal

- **Glosarium**: [`event_study_car_fan`](/id/glossary/event_study_car_fan/) · [`economic_surprise`](/id/glossary/economic_surprise/) · [`lineage_l4`](/id/glossary/lineage_l4/)
- **Fondasi Empiris**: [Protokol Anti Look-Ahead (Strict PIT)](/id/backtest/protocol/) · [Hasil Backtest PIT 1973–2026](/id/backtest/results/)
- **Alat Live**: [Buka Studi Peristiwa, Audit Walk-Forward & Stress Lab ↗](https://watch.srikresna.tech/?page=quant_events_audit)
