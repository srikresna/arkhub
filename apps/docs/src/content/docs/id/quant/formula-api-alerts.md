---
title: "Lab Formula Kustom, Revisi ALFRED, Ekspor Quant, Mode Pemula & Notifikasi"
description: "Susun indikator makro kausal kustom di Lab Formula, inspeksi revisi data ALFRED, ekspor dataset JSON/CSV/Parquet terstruktur, gunakan Mode Pemula & Panduan Domino Makro, serta atur Aturan Notifikasi Telegram, Discord, dan In-App."
sidebar:
  order: 6
---

Di luar model bawaan, tim riset kuantitatif membutuhkan keleluasaan untuk menguji spread makro kustom, memeriksa bagaimana lembaga resmi merevisi rilis ekonomi, mengekspor deret waktu bersih ke alat analisis eksternal, mempermudah adaptasi trader pemula, dan mengotomatisasi peringatan pasar. Panduan ini merangkum lima pilar produktivitas dan keterbukaan di dalam ΦARK WATCH.

[Buka Lab Formula, Revisi & Ekspor di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_formula_api)

## 1. Lab Formula Kustom

Memungkinkan analis menggabungkan mana pun dari **268+ seri makro dan pasar aktif** menjadi indikator sintetis kustom, spread, rasio, dan korelasi bergulir melalui mesin ekspresi yang aman dan kausal ketat.

### Operator & Fungsi yang Didukung

| Kategori | Sintaks | Deskripsi |
|---|---|---|
| **Aritmetika** | `+`, `-`, `*`, `/` | Operasi per-tanggal dengan penyelarasan as-of kausal ketat (tidak pernah mengintip data masa depan) |
| **Rata-Rata Bergerak** | `ma(series, w)` | Simple moving average bergulir sepanjang `w` observasi (`2 ≤ w ≤ 504`) |
| **Selisih Level** | `diff(series, w)` | Selisih absolut `w`-periode `x_t − x_{t-w}` (ideal untuk yield dan spread) |
| **Laju Perubahan** | `roc(series, w)` | Perubahan persentase `w`-periode `((x_t − x_{t-w}) / |x_{t-w}|) × 100` |
| **Z-Score Bergulir** | `zscore(series, w)` | Deviasi terstandar `(x_t − μ_w) / σ_w` pada jendela historis `w` |
| **Peringkat Persentil** | `pctrank(series, w)` | Persentil historis (`0–100`) dari bacaan terbaru dalam jendela `w` |
| **Korelasi Bergulir** | `corr(x, y, w)` | Korelasi Pearson bergulir `w`-observasi antara dua seri yang diselaraskan secara kausal |

### Contoh Formula Institusional

- **Proksi Likuiditas Bersih AS**: `FRED:WALCL / 1000 - FISCAL:TGA_DAILY / 1000 - FRED:RRPONTSYD`
- **Impuls Spread 2Y AS–Jerman**: `diff(FRED:DGS2 - GLOBAL:YIELD_2Y_DE, 20)`
- **Korelasi Bergulir 60 Hari Emas vs Yield Riil 10Y**: `corr(XAUUSD, FRED:DFII10, 60)`
- **Persentil Stres Kredit High-Yield (3 Tahun)**: `pctrank(FRED:BAMLH0A0HYM2, 756)`

## 2. Inspektor Revisi Data ALFRED

Statistik ekonomi resmi AS (Payrolls `PAYEMS`, Pengangguran `UNRATE`, CPI Utama & Inti, Core PCE, Produksi Industri, Penjualan Ritel, Klaim Pengangguran Awal, dan M2) sering kali direvisi beberapa pekan atau bulan setelah publikasi perdana.

- **First-Print vs Vintage Terbaru**: Bandingkan langsung angka rilis pertama yang benar-benar dilihat pasar pada hari pengumuman melawan revisi resmi berikutnya.
- **Telemetri Bias Revisi**: Mengukur besaran revisi rata-rata, arah kemiringan revisi (apakah lembaga statistik cenderung merevisi naik atau turun secara sistematis), serta kejutan revisi terbesar sepanjang histori.
- **Tautan Integritas PIT**: Memverifikasi langsung arsip rilis pertama yang menopang [Protokol Anti Look-Ahead](/id/backtest/protocol/) ΦARK WATCH.

## 3. Ekspor Data Kuantitatif Terprogram (`JSON` / `CSV` / `Apache Parquet`)

Pengguna berizin dapat mengekspor observasi makro yang sudah terdeduplikasi, snapshot point-in-time, dan deret waktu historis secara terprogram maupun sekali klik dari workbench:

- **Format Didukung**: `JSON` terstruktur (untuk skrip analitik), `CSV` datar (untuk pemodelan spreadsheet), serta **Apache Parquet** kolumnar (untuk riset cepat di lingkungan notebook analitik).
- **Akses Bertingkat & Pengaman**: Token terprogram menegakkan izin baca eksplisit, batas baris aman, dan pembatasan laju permintaan agar alur riset otomatis tetap cepat tanpa mengganggu responsivitas terminal live.

## 4. Mode Pemula & Panduan Domino Makro

ΦARK WATCH melayani trader makro berpengalaman sekaligus trader swing yang sedang belajar tanpa menyederhanakan ketajaman analitik dasarnya:

- **Tombol Mode Pemula**: Merampingkan navigasi ke ruang kerja inti (Overview Hari Ini, Kompas Rezim, Fondasi Makro, Bedah Aset Utama) dan mengganti singkatan institusional padat dengan penjelasan bahasa sehari-hari yang terhubung langsung ke [Panduan Belajar Dari Nol](/id/start-here/explained/00-overview/).
- **Panduan Domino Makro Interaktif**: Menunjukkan alur transmisi nyata secara visual — dari keputusan kebijakan The Fed → yield Treasury 2Y/10Y & yield riil → Dolar AS & likuiditas global → emas, ekuitas, FX, dan kripto — sehingga setiap trader memahami *mengapa* suatu penggerak mempengaruhi aset sebelum menentukan ukuran posisi.

## 5. Aturan Notifikasi Kustom & Hitung Mundur Acara Otomatis

Meskipun pengiriman satu arah Telegram Daily Brief lawas telah dijeda berdasarkan [Keputusan D-023](/id/governance/decisions/), ΦARK WATCH menjalankan **Mesin Notifikasi Kustom** yang aktif dan dapat diatur sesuai kebutuhan:

- **Pengiriman Multi-Kanal**: Atur notifikasi **In-App** (tersedia untuk setiap pengguna masuk dengan status baca terisolasi per pengguna) serta webhook **Telegram** dan **Discord** bagi administrator ruang kerja berizin.
- **Jenis Pemicu yang Didukung**:
  - Perubahan rezim makro (misalnya Kompas Utama melintasi `≥ +0,30` RISK-ON atau `≤ −0,30` RISK-OFF)
  - Penembusan ambang skor IMPACT aset (`≥ +20` TAILWIND atau `≤ −20` HEADWIND)
  - Ambang seri individual (misalnya `MOVE > 115`, lonjakan kelangkaan `SOFR − IORB`, atau `EBP ≥ +0,50 pp`)
  - **Hitung Mundur Acara Otomatis**: Pengingat pra-rilis tepat waktu dalam WIB menjelang katalis berdampak tinggi seperti CPI, NFP, PCE, FOMC, dan Lelang Treasury.

## 6. Referensi Terkait & Tautan Terminal

- **Tata Kelola & Data**: [Keputusan Aktif (D-023)](/id/governance/decisions/) · [Katalog Data Tier 0–2 (268+ Seri)](/id/governance/data-catalog/)
- **Fondasi**: [Belajar Makro Dari Nol](/id/start-here/explained/00-overview/) · [Protokol Anti Look-Ahead](/id/backtest/protocol/)
- **Alat Live**: [Buka Lab Formula, Revisi & Ekspor ↗](https://watch.srikresna.tech/?page=quant_formula_api)
