---
title: "Korelasi Lintas Aset, Beta Makro & Risiko Sistemik"
description: "Matriks korelasi & regime-break 14x14, Beta faktor makro 14x8, Beta rezim Saham-Obligasi, Kritzman Absorption Ratio, Turbulence Index, spillover Diebold-Yilmaz 8-Hub GFEVD, dan korelasi silang Lead-Lag terjaga statistik."
sidebar:
  order: 2
---

Swing trading makro modern tidak bisa menilai satu aset secara terpisah. Ketika korelasi pecah, manfaat diversifikasi runtuh, atau guncangan merembet melintasi suku bunga, mata uang, kredit, dan ekuitas, indikator satu aset selalu tertinggal di belakang pergeseran struktural. Workbench **Korelasi Lintas Aset & Risiko Sistemik** memantau enam kerangka institusional secara serentak pada seluruh 14 instrumen inti.

[Buka Matriks Lintas Aset & Risiko Sistemik di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)

## 1. Matriks Korelasi 14×14 & Deteksi Regime-Break

Melacak korelasi return bergulir berpasangan di seluruh semesta 14 aset (`XAUUSD`, `XAGUSD`, `HG1`, `CL1`, `BZ1`, `ES1`, `NQ1`, `YM1`, `DXY`, `EURUSD`, `GBPUSD`, `USDJPY`, `BTCUSD`, `ETHUSD`).

- **Perbandingan Jendela Pendek vs Panjang**: Menyandingkan korelasi bergulir cepat `60 hari` dengan norma struktural `252 hari` (1 tahun) untuk mendeteksi patahan rezim korelasi secara langsung.
- **Penandaan Regime-Break**: Menyorot pasangan yang korelasi jangka pendeknya menyimpang tajam dari norma tahunannya (misalnya ketika emas mulai bergerak searah secara positif dengan indeks saham atau minyak mentah lepas dari Dolar AS).
- **Manfaat Penyusunan Portofolio**: Mencegah konsentrasi risiko terselubung — memegang dua posisi yang korelasi 60 harinya melonjak di atas `+0,75` pada hakikatnya sama dengan memasang satu taruhan makro berlipat ganda.

## 2. Beta Faktor Makro 14×8 & Beta Rezim Saham–Obligasi

Mengukur kepekaan masing-masing dari 14 aset terhadap delapan penggerak makro inti: `DXY`, `DFII10` (yield riil 10Y), `DGS2` (yield nominal 2Y), `T10YIE` (ekspektasi inflasi breakeven 10Y), `HY_OAS` (spread kredit high-yield), `CL1` (minyak WTI), `VIX`, dan `NET_LIQ` (Likuiditas Bersih AS).

$$
r_{i,t} = \alpha_i + \beta_{i,f}\,\Delta f_t + \varepsilon_{i,t}, \qquad \beta_{\text{Saham–Obligasi}}(t) = \frac{\operatorname{Cov}_{60d}(r_{\text{ES1}}, \Delta y_{10Y})}{\operatorname{Var}_{60d}(\Delta y_{10Y})}
$$

### Interpretasi Beta Rezim Saham–Obligasi

| Rezim Saham–Obligasi | Ko-Gerakan Ekuitas vs Yield | Lingkungan Ekonomi | Implikasi Portofolio |
|---|---|---|---|
| **Dominasi Pertumbuhan** | Saham naik saat yield naik (`β > 0`) | Inflasi rendah & terjaga; pasar fokus pada siklus pertumbuhan | Obligasi pemerintah efektif melindungi koreksi saham |
| **Kejutan Inflasi / Suku Bunga** | Saham turun saat yield naik (`β < 0`) | Inflasi tinggi atau tekanan term premium fiskal | Obligasi dan saham turun bersamaan; kas, komoditas, atau emas defensif menjadi penyangga diversifikasi |

## 3. Kritzman Absorption Ratio & Turbulence Index

Kedua metrik ini mengukur **kerapuhan sistemik** pada matriks kovarians 14 aset sebelum indeks utama sepenuhnya mencerminkan tekanan pasar.

### Kritzman Absorption Ratio (AR)

Mengukur porsi total varians 14 aset yang diserap oleh `n` komponen utama (eigenvector) teratas. Absorpsi tinggi berarti pasar terhubung terlalu rapat (tight coupling) dan rentan terhadap penularan krisis.

$$
\text{AR}_t = \frac{\sum_{i=1}^{n} \sigma^2_{E_i}}{\sum_{j=1}^{N} \sigma^2_{A_j}}, \qquad \Delta \text{AR}_{\text{shift}} = \frac{\text{AR}_{15d} - \text{AR}_{252d}}{\sigma_{\text{AR},252d}}
$$

- **Ambang Peringatan**: Pergeseran terstandar `ΔAR_shift > +1,0σ` memperingatkan bahwa tema aset yang sebelumnya independen telah menyatu menjadi satu faktor risiko makro tunggal.

### Financial Turbulence Index

Menghitung jarak Mahalanobis lintas aset dari vektor return hari ini `r_t` terhadap rata-rata historis `μ` dan matriks kovarians `Σ`.

$$
\text{Turbulence}_t = (r_t - \mu)^{\top} \Sigma^{-1} (r_t - \mu)
$$

- **Mengapa Penting**: Turbulence melonjak bukan hanya saat volatilitas besar, tetapi setiap kali *hubungan relatif antar-aset pecah* (misalnya aset safe-haven jatuh bersamaan dengan aset berisiko). Bacaan di atas persentil ke-90 historis menandakan stres rezim akut.

## 4. Jaringan Spillover Diebold–Yilmaz 8-Hub GFEVD (TCI)

Sementara korelasi bersifat simetris tanpa arah, penularan guncangan pasar bersifat terarah. Workbench mengestimasi Vector Autoregression (VAR) pada delapan simpul makro utama — `ES1`, `DFII10`, `DXY`, `XAUUSD`, `CL1`, `HY_OAS`, `BTCUSD`, dan `VIX` — lalu menerapkan **Generalized Forecast Error Variance Decomposition (GFEVD)** yang bebas urutan variabel mengikuti Diebold & Yilmaz (2012).

$$
\theta_{ij}^{g}(H) = \frac{\sigma_{jj}^{-1}\sum_{h=0}^{H-1}\bigl(e_i^{\top} A_h \Sigma e_j\bigr)^2}{\sum_{h=0}^{H-1} e_i^{\top} A_h \Sigma A_h^{\top} e_i}, \qquad \text{TCI} = \frac{1}{N}\sum_{i \ne j}\tilde{\theta}_{ij}^{g}(H)
$$

```mermaid
flowchart LR
  HUBS["8 Simpul Makro Utama<br/>ES1, DFII10, DXY, XAUUSD,<br/>CL1, HY_OAS, BTCUSD, VIX"] --> VAR["VAR + GFEVD Bebas Urutan<br/>Horizon Peramalan H"]
  VAR --> TCI["Total Connectedness Index (TCI)<br/>Ukuran Penularan Sistemik"]
  VAR --> NET["Spillover Bersih Terarah<br/>Net_i = Ke_Lain_i - Dari_Lain_i"]
  NET --> TX["Pengirim Bersih (+)<br/>Sumber Guncangan Utama"]
  NET --> RX["Penerima Bersih (-)<br/>Aset Terdampak Hilir"]
```

- **Total Connectedness Index (TCI)**: Persentase total varians kesalahan peramalan yang berasal dari rembetan lintas pasar, bukan guncangan lokal aset tersebut.
- **Pengirim Bersih vs Penerima Bersih**: Menunjukkan secara langsung apakah yield riil (`DFII10`), spread kredit (`HY_OAS`), Dolar AS (`DXY`), atau volatilitas ekuitas (`VIX`) yang sedang mengekspor guncangan ke seluruh pasar.

## 5. Korelasi Silang Lead–Lag (±20H · Bartlett & Bonferroni)

Memindai korelasi silang `ρ(k) = Corr(ΔX_t, ΔY_{t+k})` sepanjang `41` lag harian (`k = −20` hingga `+20` hari bursa) untuk menguji apakah satu faktor makro benar-benar mendahului pergerakan aset lain.

$$
\text{SE}_{\text{Bartlett}} \approx \frac{1}{\sqrt{N}}, \qquad \text{Ambang}_{\text{95\% Pointwise}} = \pm \frac{1.96}{\sqrt{N}}, \qquad \text{Ambang}_{\text{Bonferroni (41 lag)}} = \pm \frac{z_{1 - 0.05/(2 \times 41)}}{\sqrt{N}} \approx \pm \frac{3.23}{\sqrt{N}}
$$

- **Penyelarasan Hari Bursa & Mode Perubahan Ketat**: Kedua seri diselaraskan pada grid hari kerja AS yang seragam dengan transformasi yang tepat (return persentase untuk harga dan level makro seperti CPI, tenaga kerja, neraca bank sentral, serta FX; selisih absolut/bps untuk yield dan spread).
- **Penjaga Anti-Noise**: Puncak lead-lag hanya dinyatakan signifikan secara statistik apabila menembus batas koreksi pengujian berganda Bonferroni, mencegah trader bertindak atas ilusi lag kebetulan.

## 6. Referensi Terkait & Tautan Terminal

- **Glosarium**: [`absorption_ratio`](/id/glossary/absorption_ratio/) · [`diebold_yilmaz_gfevd`](/id/glossary/diebold_yilmaz_gfevd/) · [`lead_lag_correlation`](/id/glossary/lead_lag_correlation/)
- **Workbench Pendamping**: [Diagnostik Struktural 2025–2026 (BSADF & BIS-105)](/id/quant/diagnostics-2025/)
- **Alat Live**: [Buka Matriks Lintas Aset & Risiko Sistemik ↗](https://watch.srikresna.tech/?page=quant_matrix)
