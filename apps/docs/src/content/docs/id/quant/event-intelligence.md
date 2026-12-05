---
title: "Intelijen Event Makro, Lompatan Tersirat DJKS & Kejutan Bersyarat Rezim"
description: "Skew nowcast pra-rilis probabilistik (Cleveland Fed, GDPNow, Kalshi, Polymarket), volatilitas lompatan tersirat opsi Dubinsky-Johannes-Kaeck-Seeger (DJKS), serta matriks sensitivitas kejutan bersyarat rezim korelasi Saham-Obligasi di 10 keluarga rilis makro."
sidebar:
  order: 6
---

Rilis data makroekonomi terjadwal kerap memicu repricing diskontinu lintas suku bunga, valuta asing, ekuitas, logam, dan kripto. Alih-alih menampilkan ramalan titik deterministik yang rapuh, modul **Intelijen Event & Berita Makro** memetakan setiap rilis mendatang melalui tiga sumbu empiris: *arah skew nowcast real-time dan pasar prediksi terhadap konsensus*, *besarnya lompatan harga yang sudah dihitung pasar opsi*, dan *bagaimana rezim korelasi Saham–Obligasi aktif mengondisikan kelanjutan (continuation) versus pembalikan (fade) pasca rilis*.

[Buka Intelijen Event Makro di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)

:::note[Konteks Probabilistik · Bukan Ramalan Titik]
Skew nowcast pra-rilis, dispersi lintas sumber, serta probabilitas Kalshi/Polymarket secara ketat mengukur **konteks asimetri risiko ekor** menjelang rilis resmi dan bukan jaminan angka rilis deterministik.
:::

## 1. Skew Nowcast Pra-Rilis & Dispersi Lintas Sumber

Menjelang rilis CPI, Core CPI, Core PCE, PDB (GDP), FOMC, dan NFP, mesin analitik menyelaraskan nowcast resmi real-time dan peluang pasar prediksi melawan konsensus ekonom menggunakan simpangan baku historis kejutan point-in-time kausal (`σ_PIT,≤t-1`):

$$
\text{NowcastSkewZ}_t = \frac{\text{EnsembleNowcast}_t - \text{Consensus}_t}{\sigma_{\text{PIT},\,\le t-1}}, \qquad \text{Dispersion}_t = \operatorname{Std}\bigl(\{\text{Source}_{j,t}\}\bigr)
$$

- **Nowcast Resmi Berfrekuensi Tinggi**: Cleveland Fed Inflation Nowcasting (`CLEVE:NOW_CPI_MOM`, `CLEVE:NOW_CORE_CPI_MOM`, `CLEVE:NOW_PCE_MOM`, `CLEVE:NOW_CORE_PCE_MOM`), Atlanta Fed GDPNow (`FRED:GDPNOW`), Philadelphia Fed SPF, serta probabilitas suku bunga tersirat CME FedWatch.
- **Peluang Pasar Prediksi**: Kontrak event makro teregulasi Kalshi dan probabilitas biner Polymarket untuk tema FOMC, CPI, dan resesi.
- **Interpretasi Praktis**: Deviasi `|NowcastSkewZ| ≥ 1,0σ` disertai dispersi lintas sumber rendah menandakan risiko kejutan terarah sehingga ukuran posisi dan lindung nilai dapat disesuaikan sebelum waktu rilis.

## 2. Lompatan Event Tersirat Opsi DJKS (σ_J)

Untuk mengukur seberapa besar risiko lompatan yang sudah diperhitungkan pasar opsi sebelum pengumuman, ΦARK WATCH menerapkan estimator selisih varians bebas-model **Dubinsky–Johannes–Kaeck–Seeger (2019, RFS)** lintas tenor volatilitas tersirat berdekatan:

$$
\sigma_J = \sqrt{\max\!\left(0,\;\frac{\sigma_1^2 - \sigma_2^2}{\tfrac{1}{T_1} - \tfrac{1}{T_2}}\right)}, \qquad \mathbb{E}\bigl[|r_J|\bigr] = \sqrt{\frac{2}{\pi}}\,\sigma_J \approx 0.798\,\sigma_J
$$

- **Ekuitas AS (`ES1`)**: Diekstrak dari CBOE `VIX1D` / `VIX9D` terhadap `VIXCLS` 30 hari.
- **Kripto Institusional (`BTCUSD`, `ETHUSD`)**: Diekstrak dari ATM IV 7 hari melawan ATM IV 30 hari pada permukaan opsi Deribit.
- **Filter Ketidakpastian Pra-Rilis (Hu–Pan–Wang–Zhu)**: Setiap nilai `σ_J` disandingkan dengan persentil IV pra-rilis 252 hari bergulir. Lompatan tersirat tinggi bersama IV di atas persentil ke-80 menandakan lindung nilai padat yang rentan mengalami kompresi volatilitas (vol crush) saat hasil rilis sesuai ekspektasi.

## 3. Matriks Kejutan Bersyarat Rezim (10 Keluarga Rilis)

Matriks studi peristiwa mencakup **10 keluarga data makro utama AS** (`CPI`, `CORE_CPI`, `NFP`, `CORE_PCE`, `FOMC`, `ISM_MFG`, `ISM_SVC`, `RETAIL_SALES`, `JOBLESS_CLAIMS`, dan `GDP`) bersama Permintaan Lelang Treasury dan rilis mingguan minyak EIA, dengan empat filter institusional:

```mermaid
flowchart LR
  S["Kejutan Ekspansif PIT S_k"] --> R["Korelasi Saham-Obligasi ρ_SB (60H)"]
  R -->|ρ_SB > +0.10| INF["Rezim Inflasi / Suku Bunga<br/>Rilis Panas Menekan Saham & Obligasi"]
  R -->|ρ_SB < -0.10| GRO["Rezim Pertumbuhan<br/>Rilis Kuat Menopang Saham"]
  INF --> C["Kepadatan COT (|z| >= 1.5)<br/>+ Retensi Yield JK D0 & HAR-RV-J"]
  GRO --> C
```

1. **Rezim Korelasi Saham–Obligasi (ρ_SB)**: Memisahkan **Rezim Inflasi / Suku Bunga** (`ρ_SB > +0,10`, ketika saham dan obligasi turun bersamaan saat rilis panas) dari **Rezim Pertumbuhan** (`ρ_SB < -0,10`, ketika data aktivitas kuat menopang ekuitas).
2. **Kepadatan Posisi Pra-Rilis (`COT_Z`)**: Melacak tingkat pembalikan (fade) ketika kejutan menabrak kepadatan posisi CFTC COT (`|z| ≥ 1,5σ`).
3. **Retensi Yield `D0` Jarociński–Karadi**: Membandingkan tingkat kelanjutan versus pembalikan saat repricing yield tenor depan bertahan atau luruh menjelang penutupan sesi.
4. **Peluruhan Lompatan HAR-RV-J**: Memisahkan komponen varians lompatan dari volatilitas difusif untuk mengukur kecepatan normalisasi volatilitas pada horizon `D+1` hingga `D+5`.

## 4. Referensi Terkait & Alat Live

- **Workbench Pendamping**: [Studi Peristiwa CAR, Audit Walk-Forward & Stress Lab](/id/quant/events-audit-stress/) · [Protokol Anti Look-Ahead (Strict PIT)](/id/backtest/protocol/)
- **Tata Kelola Data**: [Hierarki Sumber Tier 0–2 & Jeda Publikasi](/id/governance/data-catalog/)
- **Terminal Live**: [Buka Intelijen Event Makro di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)
