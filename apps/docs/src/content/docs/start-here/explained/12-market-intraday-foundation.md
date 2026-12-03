---
title: "12 — Fondasi Data Intraday dan Catalyst"
description: "Panduan edukasi makro dari nol (12-market-intraday-foundation) disinkronkan dari ark-watch/docs/explained/12-market-intraday-foundation.md."
sidebar:
  order: 11
---

:::note[Sinkronisasi Sumber: docs/explained/12-market-intraday-foundation.md]
Materi kurikulum edukasi ini disinkronkan otomatis dari `ark-watch`. Untuk formula bobot produksi terkini (Kompas Utama v2, 14 Aset IMPACT I-075/RQ-01a/RQ-04, serta Lapis 1B & 2B), rujuk bagian Model & Formula Aktif.
:::

Fondasi ini menyimpan bukti pasar sebelum membentuk narasi. Ia belum memutuskan kenapa pasar bergerak.

## Harga lima menit

Yahoo adalah sumber utama. Jika gagal, sistem memakai EODHD lalu FMP hanya ketika ticker mewakili instrumen yang sama. Indeks kas tidak boleh menggantikan futures. Semua waktu dinormalisasi ke UTC, bar berjalan dibuang, dan respons fallback dibatasi dua hari.

## Berita dan event

FMP memberi berita umum, sedangkan EODHD memberi berita bertarget pada BTC, ETH, SPY, Nasdaq, minyak, dan emas. Job news berjalan setiap 15 menit dari pembukaan London (08:00 waktu London) sampai penutupan pasar AS (16:00 New York), lalu kembali per jam di luar rentang itu. Jadwal memakai timezone London dan New York agar menyesuaikan DST.

Artikel menyimpan judul, URL kanonis, ringkasan, simbol, waktu terbit, sumber, cluster, relevance, dan novelty. Artikel serupa tetap disimpan agar provenance lintas-sumber tidak hilang.

GDELT Event, Mentions, dan GKG 2.0 dikoleksi dari export resmi setiap 15 menit. Event memberi klasifikasi kejadian; Mentions menyimpan jejak artikel yang menyebut event; GKG menyimpan tema, entitas, lokasi, dan tone pemberitaan. Tone adalah karakter teks berita, bukan sinyal arah harga. Payload setiap baris dipertahankan agar field vendor tidak hilang. Jika file terbaru belum tersedia, collector mencoba jendela 15-menit sebelumnya sampai batas 30 menit; kegagalan tiap feed dicatat sendiri, bukan diganti diam-diam dengan feed lain.

## Breadth

`SP500_CONSTITUENTS` dihitung tiap 15 menit pada rentang sesi London-AS dan per jam di luarnya, dari quote setiap anggota indeks, bukan ETF sektor. Snapshot menyimpan advance, decline, unchanged, persentase saham naik, return equal-weight, return market-cap-weighted, dan komponen per saham. Coverage di bawah 450 saham dianggap gagal.

## Derivatif crypto

Open interest, funding rate, mark/index price, dan order book REST dikoleksi tiap lima menit dari REST publik OKX untuk BTC/ETH perpetual. Spesifikasi semua swap aktif diperbarui harian dan dipakai untuk menormalisasi ukuran liquidation/trade; hasil normalisasi disimpan terpisah dari nilai kontrak mentah. Trade BTC/ETH dan liquidation semua swap dikumpulkan terus-menerus lewat WebSocket publik. Payload trade mentah disimpan append-only sebagai batch gzip 10 detik; flow buy/sell per menit disimpan terpisah dan dideduplikasi dengan ID transaksi. REST mengambil maksimal 500 trade terbaru hanya bila WS stale lebih dari satu menit. Order book BTC/ETH WebSocket disimpan sebagai sampel top-5 tiap lima detik, beserta raw snapshot dan ringkasan ukuran/imbalance.

Jika WebSocket terputus, collector menyambung ulang; endpoint REST memberi snapshot order book dan pemulihan trade terbaru pada siklus lima-menit berikutnya. REST hanya dapat memulihkan maksimum 500 trade terbaru per instrumen, jadi gap lebih besar tidak dianggap lengkap. OKX menyatakan feed liquidation hanya memberi recent orders dan bukan total liquidation platform; gunakan sebagai bukti parsial, bukan volume total pasar. Tidak ada fallback lintas-provider untuk liquidation/funding OKX; saat OKX gagal, data ditandai gagal/stale, bukan diproksikan dari sumber lain.
