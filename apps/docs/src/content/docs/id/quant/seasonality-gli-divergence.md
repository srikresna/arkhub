---
title: "Musiman Pasar, Siklus Likuiditas Global (GLI) & Divergensi Posisi"
description: "Mesin Musiman Pasar 10T/15T/ALL tersambung rasio dengan pita lintasan YTD, Indikator Siklus Likuiditas Global (GLI 0-100 · 4 Fase), serta Divergensi Institusi vs Spekulator/Ritel berbasis Z-score."
sidebar:
  order: 4
---

Dokumentasi ini membahas tiga mesin konteks berkeyakinan tinggi yang mencakup pola waktu kalender, siklus likuiditas makro, dan struktur posisi institusional melawan spekulator: **Musiman Pasar (Market Seasonality)**, **Indikator Siklus Likuiditas Global (GLI)**, serta **Divergensi Institusi vs Spekulator/Ritel**.

[Buka Seasonality & GLI di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_seasonality) · [Buka Divergensi Posisi ↗](https://watch.srikresna.tech/?page=flow_divergence)

## 1. Mesin Musiman Pasar (10T / 15T / ALL & Lintasan YTD)

Memetakan kecenderungan return bulanan dan kuartalan berulang pada seluruh 14 aset inti memakai seri harga `1973–2026` yang **tersambung secara rasio (ratio-stitched)**.

- **Penyambungan Proksi Bersih**: Transisi dari seri proksi historis ke kontrak berjangka atau spot aktif menerapkan faktor rasio harga eksak pada tanggal sambung sehingga tidak pernah memunculkan lompatan return palsu.
- **Tiga Horizon Jendela**: Bandingkan `10T`, `15T`, dan `ALL` (seluruh histori tersedia) secara berdampingan untuk menguji apakah pola musiman bertahan lintas dekade atau sekadar artefak satu dekade terakhir.
- **Statistik Non-Parametrik Tangguh**: Menampilkan **Win Rate (% periode positif)** dan **Return Median** tiap bulan dan kuartal alih-alih rata-rata semata, sehingga hasil kebal terhadap distorsi satu tahun krisis ekstrem.
- **Lintasan YTD Live vs Pita Musiman**: Memetakan lintasan kumulatif Year-to-Date tahun berjalan langsung di atas **Median Musiman** historis dan **pita antar-kuartil P25–P75**, langsung memperlihatkan apakah suatu aset melaju di atas, sejalan, atau jauh tertinggal dari norma musimannya.

:::note[Penggunaan yang Tepat untuk Swing]
Musiman adalah *konteks waktu dan penentuan ukuran posisi*, bukan sinyal masuk berdiri sendiri. Nilai tertingginya muncul saat tailwind makro [Matriks IMPACT](/id/models/impact-matrix/) bertepatan dengan jendela musiman historis yang mendukung.
:::

## 2. Indikator Siklus Likuiditas Global (GLI v2 · 0–100 · Empat Fase)

Menyintesis kondisi likuiditas dolar global ke satu indeks siklus berskala `0–100` yang terinspirasi dari kerangka siklus likuiditas institusional (Howell / CrossBorder Capital), ditingkatkan ke **GLI v2** dengan pengaman ramp-in halus 13 pekan (minimal 52 observasi, menjaga lompatan sambungan historis tetap di bawah `1,5` poin) serta pembandingan langsung terhadap indeks dasar `v1` (`deltaVsV1`):

$$
\text{GLI}_{v2} = 100 \cdot \Phi\!\bigl(0.40 \cdot z_{\text{BankSentral}} + 0.35 \cdot z_{\text{PipaRepo}} + 0.25 \cdot z_{\text{KreditSwasta}}\bigr)
$$

| Komponen | Bobot | Telemetri Makro Penyusun (GLI v2) | Peran Dalam Siklus |
|---|---:|---|---|
| **Neraca Bank Sentral** | **40%** | Likuiditas Bersih AS (`WALCL − TGA − ON RRP`), `ECB:EXCESS_LIQ`, serta `MOF_BOJ:BOJ_MONETARY_BASE` (likuiditas G3 ternormalisasi USD) | Impuls uang primer bank sentral |
| **Pipa Repo & Kolateral** | **35%** | `SOFR − IORB`, spread repo bilateral OFR `DVP − SOFR` (dibalik), porsi serapan repo tersponsor `OFR:MMF_REPO_FICC / OFR:MMF_REPO_TOT` (tidak dibalik), volatilitas obligasi `MOVE`, dan basis `EUR/USD` lepas pantai | Mengukur kecepatan kolateral dan kapasitas neraca dealer |
| **Impuls Kredit Swasta** | **25%** | Spread kredit high-yield (`HY OAS`), Fed `EBP`, `FCI-G`, `OFR:FSI_CREDIT` (dibalik), serta pertumbuhan 4Q YoY `GLOBAL:BIS_GLI_USD` yang digeser eksplisit `+90` hari untuk kepatuhan PIT | Menangkap penciptaan kredit dolar global tanpa kebocoran jeda rilis |

### Empat Fase Siklus Likuiditas

```mermaid
flowchart LR
  P1["1. REBOUND<br/>Level Rendah + Momentum Naik<br/>Titik Balik Awal Risk-On"] --> P2["2. CALM<br/>Level Tinggi + Momentum Stabil/Naik<br/>Ekspansi Tren Goldilocks"]
  P2 --> P3["3. SPECULATION<br/>Level Tinggi + Momentum Melambat<br/>Euforia Akhir Siklus & Disiplin Risiko"]
  P3 --> P4["4. TURBULENCE<br/>Level Turun + Momentum Negatif<br/>Kas Defensif, Emas & Volatilitas"]
  P4 --> P1
```

- **Rebound**: Likuiditas berbalik naik dari level tertekan, secara historis menjadi jendela masuk asimetris terkuat untuk kripto, ekuitas growth, dan logam siklikal.
- **Calm**: Likuiditas melimpah dan stabil yang menopang keberlanjutan tren serta meredam volatilitas terealisasi.
- **Speculation**: Level likuiditas masih tinggi, tetapi momentum 13 pekan mulai melandai; aset risiko sering mencetak puncak parabolik terakhir saat breadth mulai menyempit.
- **Turbulence**: Likuiditas menyusut dan pipa kolateral mengetat, kondisi yang secara historis mendahului pelebaran spread kredit serta drawdown lintas aset yang lebih dalam.

## 3. Divergensi Institusi vs Spekulator/Ritel (Cakupan Diperluas v2)

Mempertentangkan posisi struktural institusi melawan kepadatan spekulator berdaya ungkit dan sentimen ritel lintas ekuitas, suku bunga, logam, energi, FX, dan kripto. **Divergensi v2** memperluas cakupan CFTC COT dengan 8 kontrak institusional tambahan (`ZN`, `ZB`, `UB`, `SR3`, `VX`, `NG1`, serta `USDCAD` dan `USDCHF` yang diselaraskan tandanya karena kontrak CME dikuotasikan terbalik terhadap USD) sekaligus mengintegrasikan overlay **Deribit skew 25-delta & VRP 30H**, **arus bersih bursa & MVRV Z-score Coin Metrics**, serta **Risk-Neutral Skewness (`RNSK`) opsi komoditas CME**.

### Input Transparan & Bebas Bias Struktural

| Sisi | Sinyal Inti | Penjagaan Anti-Bias & Pelabelan |
|---|---|---|
| **Kaki Institusi / Smart-Money** | Z-score CME Options OI Skew, CFTC Commercial Hedgers (`Producer + Swap Dealer` pada logam) & Asset Managers (`TFF`), Aliran Bersih ETF Spot (BTC, ETH, Emas, Perak), Aktivitas Dark-Pool FINRA | **CME Options OI Skew dinormalisasi Z-score terhadap distribusi historis 60–252H masing-masing kontrak** agar bias lindung nilai put pada ekuitas atau call pada emas tidak menimbulkan bias arah permanen. Logam menggabungkan akun Producer dan Swap Dealer serta membedakan *short-covering* dari akumulasi baru. |
| **Kaki Spekulator Berdaya Ungkit / Ritel** | CFTC Leveraged Funds / Managed Money (`TFF` / `Disaggregated`), CNN Fear & Greed Index, Crowding Funding & Likuidasi Perpetual Kripto | Pada kontrak keuangan (`TFF`), dana leverage diberi label jujur sebagai **Spekulator Berdaya Ungkit (Hedge Funds / CTA)** dan tidak pernah keliru dilabeli "ritel". |

### Membaca Sinyal Divergensi

- **Contrarian Bullish (Divergensi `+`)**: Institusi mengakumulasi atau menutup lindung nilai saat spekulator berdaya ungkit dan sentimen ritel berada di titik pesimisme ekstrem.
- **Contrarian Bearish (Divergensi `−`)**: Dana leverage dan sentimen ritel memasuki euforia padat sementara skew opsi institusi, commercial hedgers, atau arus ETF spot mulai mendistribusikan posisi saat harga naik.
- **Selaras / Netral**: Kedua kelompok bergerak searah tanpa kepadatan ekstrem; ikuti arah utama [Kompas Utama](/id/models/master-compass/) dan [Matriks IMPACT](/id/models/impact-matrix/).

## 4. Referensi Terkait & Tautan Terminal

- **Glosarium**: [`market_seasonality`](/id/glossary/market_seasonality/) · [`global_liquidity_cycle`](/id/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/id/glossary/inst_retail_divergence/)
- **Meja Institusi**: [Meja Plumbing Treasury](/id/desks/treasury-plumbing/) · [Meja Dolar Global](/id/desks/global-dollar-sovereign/) · [Meja Kripto Institusional](/id/desks/crypto-institutional/)
- **Model Pendamping**: [Lapis 1B & 2B: Daily Pulse & Shapley R²](/id/models/daily-pulse-shapley/) · [Matriks 14 Aset IMPACT](/id/models/impact-matrix/)
- **Alat Live**: [Buka Musiman Pasar & GLI ↗](https://watch.srikresna.tech/?page=quant_seasonality) · [Buka Divergensi Institusi vs Spekulator/Ritel ↗](https://watch.srikresna.tech/?page=flow_divergence)
