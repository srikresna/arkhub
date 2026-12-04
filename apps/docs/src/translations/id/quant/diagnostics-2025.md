---
title: "Diagnostik Struktural: Eksplosivitas BSADF, Paradoks Emas & FX BIS-105"
description: "Monitor eksplosivitas Phillips-Shi-Yu (2015) BSADF dengan nilai kritis Monte Carlo finite-sample, taksonomi Paradoks Safe-Haven Emas-Ekuitas, serta diagnostik BIS Bulletin 105 FX Hedge-Ratio Rebalancing."
sidebar:
  order: 3
---

Model makro linier biasa sering kehilangan akurasi pada episode struktural langka: reli parabolik komoditas, kenaikan serentak saham dan emas, atau pelemahan Dolar AS meski selisih suku bunga AS jauh lebih tinggi. Modul **Diagnostik Struktural** menerapkan tiga monitor ekonometrika teruji akademik khusus untuk menangkap rezim non-linier tersebut.

[Buka Diagnostik Struktural di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)

## 1. Monitor Eksplosivitas Phillips–Shi–Yu (2015) BSADF

Mendeteksi apakah seri harga aset telah beralih dari gerak acak biasa (unit root) menuju **rezim gelembung atau akselerasi parabolik yang sedikit eksplosif (mildly explosive)** secara real-time, tanpa menunggu kejatuhan terjadi lebih dulu.

$$
\text{BSADF}_{r_2}(r_0) = \sup_{r_1 \in [0,\, r_2 - r_0]} \text{ADF}_{r_1}^{r_2}, \qquad \text{GSADF}(r_0) = \sup_{r_2 \in [r_0,\, 1]} \text{BSADF}_{r_2}(r_0)
$$

### Nilai Kritis Monte Carlo Finite-Sample

Aproksimasi asimtotik atau ambang linier kasar mendistorsi deteksi gelembung pada sampel terbatas. ΦARK WATCH mengkalibrasi nilai kritis melalui simulasi **Monte Carlo random-walk finite-sample** deterministik yang cocok dengan panjang jendela (`T`) dan fraksi jendela minimum (`r_0`), memisahkan dua pertanyaan statistik berbeda:

1. **Nilai Kritis Pointwise 95% BSADF (Date-Stamping)**: Menandai secara tepat tanggal mulai dan berakhirnya fase eksplosif saat episode sedang berlangsung.
2. **Nilai Kritis Family-Wise 95% GSADF (Signifikansi Global)**: Mengendalikan tingkat positif palsu family-wise pada 5% di seluruh rentang historis agar reli tren biasa tidak salah dilabeli sebagai gelembung struktural.

:::note[Lencana Provenance Data]
Saat seri BSADF pra-hitung live tersedia, terminal menampilkan pita nilai kritis Monte Carlo finite-sample penuh. Jika suatu instrumen beralih ke estimasi proksi sisi klien, antarmuka menampilkan lencana `PROXY` secara eksplisit agar analis selalu mengetahui asal angka statistiknya.
:::

## 2. Paradoks Safe-Haven Emas–Ekuitas (`CO_MOVING` vs `EXPLOSIVE_PARADOX`)

Secara tradisional, emas berfungsi sebagai lindung nilai berlawanan arah saat ekuitas tertekan dan yield riil turun. Sepanjang 2024–2026, diversifikasi cadangan bank sentral, kekhawatiran defisit fiskal, dan arus momentum berulang kali mengangkat emas dan saham AS secara *bersamaan*.

Agar tidak muncul kontradiksi antar-panel, ΦARK WATCH menerapkan taksonomi tiga status tunggal yang memadukan korelasi 60 hari Emas–S&P 500 (`ρ_60d`) dengan uji PSY BSADF emas:

| Status | Syarat Kuantitatif | Makna Ekonomi | Implikasi Risiko Swing |
|---|---|---|---|
| **`NORMAL`** | `ρ_60d(XAUUSD, ES1) < +0,30` dan BSADF non-eksplosif | Emas bergerak independen atau berlawanan terhadap ekuitas | Diversifikasi safe-haven berjalan normal |
| **`CO_MOVING`** | `ρ_60d(XAUUSD, ES1) ≥ +0,30` dan BSADF non-eksplosif | Emas dan saham menguat bersamaan oleh likuiditas atau tema debasement | Manfaat lindung nilai saat saham koreksi berkurang, tetapi struktur tren tetap tertib |
| **`EXPLOSIVE_PARADOX`** | `ρ_60d(XAUUSD, ES1) ≥ +0,30` DAN BSADF emas menembus ambang eksplosif 95% | Korelasi positif dengan ekuitas disertai akselerasi harga eksplosif secara statistik | Risiko pembalikan tajam meningkat drastis; perketat manajemen risiko trailing dan hindari mengejar harga |

## 3. Diagnostik BIS Bulletin 105 FX Hedge-Ratio Rebalancing

Terinspirasi dari **Bank for International Settlements Bulletin No. 105 (2025)**, diagnostik ini menjelaskan mengapa Dolar AS dapat melemah tajam meski yield Treasury 2 tahun AS masih jauh di atas Jerman, Jepang, dan Inggris.

### Input Analitik

1. **Keranjang Spread Yield 2Y Berbobot ICE**:
   $$
   \text{Spread}_{2Y,\text{ICE}} = 0.693\,(y_{2Y,\text{US}} - y_{2Y,\text{DE}}) + 0.164\,(y_{2Y,\text{US}} - y_{2Y,\text{JP}}) + 0.143\,(y_{2Y,\text{US}} - y_{2Y,\text{UK}})
   $$
   Bobot mencerminkan porsi mata uang utama pada ICE US Dollar Index (`DXY`).
2. **Stres Volatilitas Ekuitas (`VIX`)**: Menangkap perubahan anggaran risiko portofolio global yang mendorong dana pensiun dan asuransi non-AS menaikkan rasio lindung nilai FX atas kepemilikan aset AS mereka.
3. **Basis Cross-Currency EUR/USD Covered Interest Parity (CIP) Eksak**:
   $$
   b_{\text{CIP}} = \left(\frac{\frac{(1 + r_{\text{US}}\tau)\,S}{F_{\text{actual}}} - 1}{\tau} - r_{\text{EU}}\right) \times 10{,}000 \text{ bps}
   $$
   Dihitung menggunakan strip akrual spot-ke-IMM yang cocok persis sehingga basis negatif (`b_CIP < 0`) murni mencerminkan kelangkaan pendanaan dolar lepas pantai (`F_actual > F_cip`) tanpa distorsi leg kurva.

```mermaid
flowchart TD
  IN["Input: Keranjang Spread 2Y ICE<br/>+ Gerak DXY 20H + VIX + Basis CIP Eksak"] --> CHK{"Apakah DXY Menyimpang<br/>Dari Spread 2Y ICE?"}
  CHK -- "Selaras dengan Carry 2Y" --> RATE["RATE_DRIVEN<br/>Transmisi Selisih Suku Bunga Normal"]
  CHK -- "DXY Melemah Meski Carry AS Lebar<br/>+ VIX / Tekanan Hedging Meningkat" --> HEDGE["HEDGE_REBALANCING<br/>Penjualan Forward USD oleh Portofolio Asing"]
  CHK -- "Tidak Ada Divergensi Material" --> NEUT["NEUTRAL<br/>Rezim Aliran FX Seimbang"]
```

### Taksonomi Rezim

- **`HEDGE_REBALANCING`**: Manajer aset institusional non-AS aktif menjual forward USD untuk melindungi nilai portofolio saham/obligasi AS yang sudah dimiliki. Pelemahan dolar dapat berlanjut lepas dari ekspektasi suku bunga The Fed jangka pendek.
- **`RATE_DRIVEN`**: DXY bergerak selaras secara normal dengan selisih yield 2Y berbobot ICE; driver carry FX pada [Matriks IMPACT](/id/models/impact-matrix/) bekerja dengan bersih.
- **`NEUTRAL`**: Tidak ada dominasi arus carry maupun penyeimbangan lindung nilai institusional dalam arah FX jangka pendek.

## 4. Referensi Terkait & Tautan Terminal

- **Glosarium**: [`bsadf_explosiveness`](/id/glossary/bsadf_explosiveness/) · [`fx_hedge_rebalancing`](/id/glossary/fx_hedge_rebalancing/) · [`xccy_basis`](/id/glossary/xccy_basis/)
- **Workbench Pendamping**: [Korelasi Lintas Aset & Risiko Sistemik](/id/quant/cross-asset-systemic/) · [Matriks 14 Aset IMPACT](/id/models/impact-matrix/)
- **Alat Live**: [Buka Diagnostik Struktural di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_matrix)
