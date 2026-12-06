---
title: "10: Fondasi Provenance Data Pasar EOD & Katalis"
description: "Panduan edukasi makro dari nol yang menjelaskan provenance data pasar akhir hari (EOD), validasi silang harga multi-penyedia, berita & peristiwa global, breadth ekuitas, dan telemetri derivatif kripto."
sidebar:
  order: 11
---

Fondasi ini merekam bukti pasar akhir hari (End-of-Day), katalis berita, keluasan partisipasi saham (breadth), dan struktur derivatif secara terverifikasi sebelum narasi apa pun dibentuk. Mengikuti arsitektur EOD-first ([Keputusan I-072](/id/governance/decisions/)), bar harga intraday 5-menit telah dipensiunkan; seluruh sinyal analitik bertumpu pada harga penutupan harian yang bersih dan cuplikan sesi berkala.

## 1. Provenance Harga Akhir Hari (EOD) & Validasi Silang

Harga penutupan harian untuk seluruh **39 instrumen IMPACT** (14 instrumen inti logam, energi, indeks saham AS, mata uang utama, dan kripto + 25 pasangan FX G8) dikumpulkan dari beberapa penyedia data pasar independen Tier-1 dan Tier-2 untuk validasi silang dan cadangan (failover):

- **Identitas Instrumen Ketat**: Penyedia cadangan hanya diterima bila simbol mewakili kontrak atau acuan spot yang persis sama; indeks tunai tidak pernah diam-diam menggantikan seri futures.
- **Deduplikasi Deterministik**: Saat beberapa penyedia melaporkan tanggal perdagangan yang sama, lapis analitik memilih satu harga penutupan secara deterministik sesuai urutan prioritas penyedia sambil mempertahankan catatan pembanding untuk audit anomali.
- **Karantina Anomali**: Selisih harga ekstrem antar-penyedia atau angka rusak langsung dikarantina secara otomatis agar tidak mencemari z-score, korelasi, maupun skor IMPACT.
- **Penyimpanan UTC & Tampilan WIB**: Seluruh penanda waktu dinormalisasi ke UTC saat masuk dan ditampilkan dalam WIB dengan penyesuaian otomatis Daylight Saving Time AS (EDT/EST).

## 2. Berita Pasar Terkurasi & Intelijen Peristiwa Global

Pelacakan katalis memadukan berita keuangan terkurasi dengan telemetri peristiwa geopolitik global:

- **Berita Keuangan Terkurasi**: Financial Modeling Prep (FMP) dan EODHD menyediakan berita makro umum sekaligus liputan khusus untuk Bitcoin, Ethereum, S&P 500, Nasdaq, minyak mentah, dan emas. Pembaruan berjalan tiap 15 menit sejak pembukaan sesi London (08:00 waktu London) hingga penutupan pasar AS (16:00 waktu New York) mengikuti penyesuaian DST, lalu per jam di luar sesi aktif.
- **Pelacakan Provenance & Kebaruan**: Setiap artikel menyimpan judul, tautan kanonik, ringkasan, simbol terkait, waktu publikasi, sumber, klaster topik, relevansi, serta skor kebaruan agar konfirmasi lintas sumber tetap dapat diaudit.
- **Umpan Peristiwa Global GDELT 2.0**: Ekspor resmi GDELT Event, Mentions, dan Global Knowledge Graph (GKG) diperbarui tiap 15 menit untuk memetakan kejadian geopolitik, entitas, lokasi, dan nada liputan. Nada berita mengukur sentimen teks — bukan sinyal arah harga yang berdiri sendiri. Bila berkas ekspor terbaru tertunda, sistem mencoba ulang jendela 15 menit terakhir secara terpisah dan mencatat gangguan secara transparan tanpa menggantinya secara diam-diam.

## 3. Breadth Konstituen Ekuitas S&P 500

Keluasan partisipasi pasar saham AS dihitung langsung dari kutipan masing-masing saham anggota S&P 500, bukan proksi ETF sektor:

- **Jadwal Sesi**: Diperbarui tiap 15 menit sepanjang irisan sesi London–AS dan per jam di luarnya.
- **Metrik yang Direkam**: Jumlah saham naik, turun, stagnan, persentase saham menguat, selisih return bobot setara terhadap bobot kapitalisasi (`EW − CW`), serta dispersi antar-konstituen.
- **Gerbang Cakupan**: Setiap cuplikan dengan cakupan di bawah 450 saham anggota ditolak sebagai tidak lengkap agar pembacaan breadth tidak menyesatkan.

## 4. Telemetri Derivatif & Likuidasi Kripto (OKX)

Struktur posisi kontrak perpetual Bitcoin dan Ethereum memberikan konteks leverage dan kepadatan posisi untuk Lapis 2 dan workbench [Divergensi Posisi](/id/quant/seasonality-gli-divergence/):

- **Metrik Derivatif Inti**: Open interest, funding rate perpetual, basis harga mark terhadap indeks, ketimpangan order book teratas, dan aliran transaksi bergulir diperbarui secara berkala dari data pasar publik OKX.
- **Normalisasi Ukuran Kontrak**: Spesifikasi kontrak swap aktif diperbarui harian sehingga ukuran likuidasi dan volume dinormalisasi bersih ke satuan USD yang konsisten di samping unit kontrak mentah bursa.
- **Batasan Cakupan yang Jujur**: Aliran likuidasi bursa hanya menampilkan pesanan likuidasi paksa terbaru yang dipublikasikan bursa, bukan total likuidasi seluruh pasar global; gunakan sebagai bukti pendukung kepadatan posisi, bukan volume total pasar. Bila data OKX sedang tidak tersedia, seri ditandai basi secara transparan tanpa diganti diam-diam dari bursa lain.

## 5. Referensi Terkait & Tautan Terminal

- **Tata Kelola**: [Katalog Data Tier 0–2 (1.200+ Seri)](/id/governance/data-catalog/) · [Keputusan Aktif (I-072 & A-013)](/id/governance/decisions/)
- **Terminal Live**: [Buka Katalog Data di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)
