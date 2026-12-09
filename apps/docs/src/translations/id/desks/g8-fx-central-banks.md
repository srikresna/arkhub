---
title: "Meja Institusi FX G8, Bank Sentral & Spillover Lintas Aset"
description: "Skor 8 bank sentral G8, heatmap FX 8x8 5-mode pada 28 pasangan, basis XCCY CIP 7-pasangan, korelasi spillover harian EOD anti-Epps, giro mingguan SNB, intervensi MoF Jepang, Terms of Trade komoditas, serta gerbang risiko Carry-Crash RQ-09b."
sidebar:
  order: 5
---

**Meja Institusi FX G8 & Bank Sentral (I-102)** menyatukan jalur suku bunga kebijakan, selisih kurva imbal hasil, indeks Terms of Trade komoditas resmi, basis pendanaan dolar lepas pantai 7-pasangan, serta korelasi lintas aset anti-Epps di seluruh **8 bank sentral G8 (Fed, ECB, BoE, BoJ, RBA, BoC, SNB, RBNZ)** ditambah referensi PBoC dan seluruh **28 pasangan valuta asing G8** (7 mayor USD + 21 pasangan silang).

[Buka Meja Institusi FX G8 di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)

## 1. Alur Data ke Pengiriman Terminal G8

```mermaid
flowchart TD
  A["Sumber Resmi Bank Sentral (FRED, ECB, BoE, MoF/BoJ, RBA, BoC Valet, SNB, RBNZ, BIS)"] --> B["Penyimpanan Deret Waktu & Komunikasi Kanonik"]
  B --> C["Mesin Kuantitatif FX G8 (Jalur Rate, Heatmap & Lintas Aset)"]
  C --> D1["Skor 8 Bank Sentral & Difusi Kebijakan"]
  C --> D2["Heatmap 8x8 5-Mode (28 Pasangan + DOL/Carry Z)"]
  C --> D3["Spillover Harian EOD 10x11 (Anti-Epps)"]
  C --> D4["SNB Sight Z, MoF FX, ToT & Gerbang Carry-Crash RQ-09b"]
  D1 --> E["Paket Institusional & Matriks IMPACT 39 Aset"]
  D2 --> E
  D3 --> E
  D4 --> E
  E --> F["Alert Institusi API (4 Pemicu FX) & Meja Terminal 5-Tab"]
```

## 2. Delapan Fondasi Riset Peer-Reviewed

Setiap panel pada Meja FX G8 berlandaskan literatur keuangan empiris peer-reviewed:

| Riset | Mekanisme Inti di I-102 | Tampilan Terminal |
|---|---|---|
| **Lustig, Roussanov & Verdelhan (2011, RFS)** | Dekomposisi 2 faktor FX global: faktor Dolar (`DOL`) dan Carry (`HML_FX`) dalam Z-score bergulir 20 hari | Header Heatmap 8×8 |
| **Menkhoff, Sarno, Schmeling & Schrimpf (2012, JF)** | Guncangan volatilitas FX global memicu kemiringan negatif ekstrem strategi carry; dasar `RQ-09b` Carry-Crash Veto | Tab Intervensi & Overlay IMPACT L3 |
| **Brunnermeier, Nagel & Pedersen (2008, NBER)** | Dinamika likuidasi carry (`OFR FSI ≥ 2.0`, `VIX ≥ 28`, `MOVE ≥ 120`, `XCCY USD_SHORTAGE`) | Gerbang Carry-Crash & Alert 1-Klik |
| **Chen, Rogoff & Rossi (2010, QJE)** | Indeks harga komoditas ekspor resmi negara memandu fundamental AUD, CAD, dan NZD (`RBA I2`, `BoC BCPI`, `RBNZ ToT`) | Kartu ToT & Skor Kekuatan 6-Faktor |
| **Chen & Tsang (2013, REStat)** | Faktor kurva Nelson–Siegel relatif (`2Y` & kemiringan `2s10s`) memprediksi return ekses FX 1–12 bulan | Skor CB & Inspektor Faktor Heatmap |
| **Du, Tepper & Verdelhan (2018, JF)** | Deviasi Covered Interest Parity (CIP) persisten mencerminkan kelangkaan dolar neraca dealer | Struktur Tenor 7-Pair XCCY |
| **Epps (1979, JASA)** | Perdagangan intraday lintas zona waktu membiaskan korelasi ke nol; diselesaikan dengan log-return harian EOD selaras | Spillover 10×11 & Korelasi 60H |
| **Clark & MacDonald (1998, IMF BEER)** | Jangkar valuasi struktural REER melalui seri BIS Broad REER di seluruh ekonomi G8 | Skor Makro Pasangan 6-Faktor |

## 3. Struktur Tenor Basis XCCY CIP 7-Pasangan

Melengkapi fondasi G4 (`EURUSD`, `GBPUSD`, `USDJPY`, `AUDUSD`), **I-102** memperluas pemantauan basis cross-currency menjadi **7 pasangan USD** dengan jangkar pasar uang resmi untuk **Kanada, Swiss, dan Selandia Baru**:

| Pasangan | Jangkar Suku Bunga Pendek Domestik | Seri Kanonik | Pembacaan Risiko Utama |
|---|---|---|---|
| **EURUSD** | ECB `€STR` + kurva pendek AAA Eurosystem | `XCCY:EURUSD_3M` | Ketatnya pendanaan USD lepas pantai Eropa |
| **GBPUSD** | Kurva BoE SONIA OIS log-DF kontinu | `XCCY:GBPUSD_3M` | Basis USD dealer Inggris & tekanan Gilt |
| **USDJPY** | JSDA Tokyo GC Repo + JGB MoF 1Y/2Y | `XCCY:USDJPY_3M` | Biaya lindung nilai USD institusi Jepang |
| **AUDUSD** | RBA Cash Target / AONIA & ACGB 2Y | `XCCY:AUDUSD_3M` | Basis USD mata uang komoditas Asia-Pasifik |
| **USDCAD** | Bank of Canada **CORRA** & GoC 2Y | `XCCY:USDCAD_3M` | Kondisi repo Kanada & FX energi |
| **USDCHF** | SIX/SNB **SARON** 1M/3M & Confed 2Y | `XCCY:USDCHF_3M` | Likuiditas safe-haven Swiss & neraca SNB |
| **NZDUSD** | RBNZ **OCR** & NZGB 2Y | `XCCY:NZDUSD_3M` | Basis pendanaan carry berbeta tinggi |

## 4. Heatmap 8×8 5-Mode & Penjaga Overlap 60H

**Matriks 8×8 interaktif** mencakup seluruh 28 pasangan G8 dengan sifat antisimetris ketat (`Skor(Q/B) = −Skor(B/Q)`):

$$
\text{PairMacroScore}(B/Q) = \text{clip}\!\left(\frac{\text{Strength}(B) - \text{Strength}(Q)}{2},\, -100,\, +100\right)
$$

$$
\text{CarryToVol}(B/Q) = \frac{r_B - r_Q}{\max(\text{RV}_{20D,\text{ann}},\, 3.0\%)}
$$

1. **Skor Makro (−100 s.d. +100)**: Komposit 6 faktor cross-sectional (`Selisih 2Y`, `Kurva 2s10s`, `ToT Komoditas`, `BIS REER`, `CFTC COT`, dan `Nada CB`). Berstatus `DISPLAY_ONLY_RQ09_V2` setelah audit strict-PIT 27 tahun `RQ-09v2` selesai dengan 0/25 memenuhi `DSR > 0.95 & q < 0.05`.
2. **Spread Yield 2Y (bp)**: Selisih imbal hasil obligasi pemerintah 2 tahun (`Base − Quote`) beserta impuls perubahan 20 hari.
3. **Momentum (Live Today / 4H / 1D / 5D / 20D)**: Kuotasi batch tunggal FMP dengan fallback EOD otomatis (`FMP_BATCH_1CALL_EOD_FALLBACK`).
4. **Carry / Vol**: Carry suku bunga disesuaikan volatilitas terealisasi 20 hari tahunan (batas bawah 3%).
5. **Korelasi 60H & Penjaga Overlap (`|r| ≥ 0.75`)**: Menandai pasangan yang bergerak hampir identik agar trader tidak menumpuk risiko faktor makro yang sama secara tidak sadar.

## 5. Spillover Harian EOD Anti-Epps & Detektor Pergeseran Rezim

Menghitung korelasi antar instrumen Tokyo, London, dan New York dari bar intraday menimbulkan **bias Epps** yang mengecilkan angka korelasi karena jam penutupan pasar berbeda. Oleh karena itu, ΦARK WATCH menghitung matriks korelasi 28 pasangan FX dan grid spillover **10 FX × 11 Non-FX** (`ES1, NQ1, YM1, XAUUSD, XAGUSD, HG1, CL1, BZ1, BTCUSD, ETHUSD, TLT`) secara eksklusif dari **log-return penutupan harian EOD yang selaras**, dilengkapi korelasi EWMA 15 hari:

$$
\Delta r = r_{20D} - r_{60D}, \qquad \text{RegimeShift} \iff |\Delta r| \ge 0.35
$$

Ketika `|Δr| ≥ 0.35`, terminal menampilkan kartu anomali yang menjelaskan apakah hubungan makro historis (seperti `USDJPY ↔ NQ1` atau `DXY ↔ XAUUSD`) sedang menguat atau mematahkan rezim lamanya.

## 6. SNB Sight Deposits, Intervensi MoF, Carry-Crash RQ-09b & Alert

- **SNB Weekly Sight Deposits (`SNB:SIGHT_DEPOSITS_TOTAL`)**: Mengukur perubahan giro mingguan 4 pekan yang distandarkan pada jendela 52 pekan (`Z_4W`). Lonjakan `Z_4W ≥ +2.0σ` menjadi alarm dini intervensi penjualan CHF oleh SNB sebelum laporan resmi kuartalan rilis.
- **Intervensi FX Resmi MoF Jepang (`MOF_BOJ:FX_INTERVENTION_JPY_100M`)**: Memantau nominal intervensi resmi non-nol dalam 14 hari terakhir bersama penanda intervensi verbal BoJ pada kawat komunikasi bank sentral.
- **Gerbang Carry-Crash RQ-09b (`DISPLAY_ONLY_RQ09_V2`)**: Menyala pada pasangan carry berbeta tinggi (`AUD/NZD/CAD` vs `JPY/CHF/USD` serta `USDJPY`/`USDCHF`) ketika `OFR FSI ≥ +2.0`, `VIX ≥ 28`, `MOVE ≥ 120`, atau salah satu pasangan XCCY G8 masuk status `USD_SHORTAGE` (ditahan sebagai tampilan saja setelah audit strict-PIT 27 tahun `RQ-09v2` selesai dengan 0/25 memenuhi `DSR > 0.95 & q < 0.05`).
- **4 Alert Institusi 1-Klik**: `fx_snb_sight_dep_surge`, `fx_mof_jpy_intervention`, `fx_carry_crash_gate`, dan `fx_cb_verbal_intervention` terhubung langsung ke Meja FX G8 dan Pusat Alert terminal.
