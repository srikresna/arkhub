---
title: "Arsip Rezim Historis (1973–2026) & Analog Rezim"
description: "Telusuri lima dekade rezim makro point-in-time dan cocokkan kondisi 6-Pilar hari ini terhadap episode sejarah memakai Mahalanobis Distance, Cosine Similarity, Relevance-Based Prediction (RBP), serta kipas return ke depan."
sidebar:
  order: 1
---

Workbench **Arsip Rezim Historis & Analog Rezim** menempatkan kondisi makroekonomi hari ini ke dalam lebih dari lima dekade sejarah Point-in-Time (PIT) yang terverifikasi (`1973–2026`). Alih-alih mengandalkan narasi sejarah yang dipilih secara subjektif, sistem mengukur kemiripan kuantitatif pada seluruh vektor enam dimensi [Kompas Utama v2](/id/models/master-compass/) (`Pilar A–F`) lalu memproyeksikan distribusi empiris return ke depan dari era sejarah terdekat.

[Buka Analog Rezim di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_analogues)

## 1. Arsip Rezim Historis Point-in-Time (1973–2026)

Setiap tanggal historis dalam arsip merekam enam skor pilar terstandar `z = (z_A, z_B, z_C, z_D, z_E, z_F)`, Skor Rezim komposit, serta koordinat bertanda [Kuadran Dalio](/id/models/master-compass/) (`X = Pertumbuhan Riil Pilar D`, `Y = Panas Inflasi Bertanda`) menggunakan data kausal yang benar-benar tersedia pada hari tersebut.

- **Konstruksi Tanpa Look-Ahead**: Seri makro yang rentan revisi memakai vintage rilis pertama ALFRED bila tersedia dan menerapkan jadwal jeda publikasi resmi secara ketat, memastikan tanggal rezim historis mencerminkan informasi yang nyata terlihat investor saat itu.
- **Cakupan Siklus Penuh**: Mencakup guncangan stagflasi 1970-an, pengetatan Volcker awal 1980-an, guncangan obligasi 1994, kejatuhan dot-com 2000–2002, krisis keuangan global 2008, banjir likuiditas pandemi 2020, siklus pengetatan inflasi 2022–2023, hingga rezim 2024–2026.
- **Inspeksi Skenario Interaktif**: Analis dapat memeriksa vektor 6-Pilar aktual hari ini atau memasukkan skenario hipotetis 6-Pilar khusus (terkunci pada enam pilar inti) untuk menguji bagaimana pasar bereaksi di masa lalu terhadap kombinasi tertentu dari kebijakan moneter, yield riil, inflasi, pertumbuhan, likuiditas, dan stres kredit.

```mermaid
flowchart LR
  CUR["Vektor 6-Pilar Aktual / Skenario<br/>(z_A, z_B, z_C, z_D, z_E, z_F)"] --> MET["Mesin Metrik Kemiripan<br/>Mahalanobis | Cosine | RBP"]
  ARC["Arsip PIT 1973-2026<br/>Status Makro Kausal Ketat"] --> MET
  MET --> TOP["Analog Historis Terdekat<br/>De-Clustered Antar Episode"]
  TOP --> FAN["Kipas Return Ke Depan (20H / 60H)<br/>Median, Pita P10-P90 & Win Rate"]
```

## 2. Tiga Metrik Kemiripan yang Saling Melengkapi

Tidak ada satu ukuran jarak tunggal yang menangkap semua dimensi kemiripan makro. Workbench menyediakan tiga metrik institusional agar analis dapat memastikan kecocokan historis tetap kokoh di berbagai pendekatan.

### Mahalanobis Distance (Kedekatan Berpenyesuaian Kovarians)

Jarak Mahalanobis mengukur seberapa jauh dua vektor 6-Pilar berada setelah memperhitungkan varians masing-masing pilar dan struktur kovarians historis antar-pilar (`Σ`). Pilar makro yang saling berkorelasi tidak pernah dihitung ganda.

$$
d_M(x_t, x_\tau) = \sqrt{(x_t - x_\tau)^{\top} \Sigma^{-1} (x_t - x_\tau)}
$$

- **Paling tepat saat**: Mencocokkan baik besaran maupun keselarasan gabungan antar-pilar (misalnya membedakan kejutan pengetatan inflasi tinggi dari krisis kredit deflasioner).
- **Interpretasi**: Nilai `d_M` yang semakin kecil menandakan kecocokan statistik yang semakin rapat terhadap konfigurasi makro hari ini.

### Cosine Similarity (Keselarasan Arah)

Cosine similarity mengukur sudut antara dua vektor 6-Pilar tanpa terpengaruh besaran amplitudo absolutnya, sehingga menyorot kesamaan pola arah murni.

$$
\cos(x_t, x_\tau) = \frac{x_t \cdot x_\tau}{\|x_t\|\,\|x_\tau\|} \in [-1, +1]
$$

- **Paling tepat saat**: Membandingkan *bentuk* rezim makro (pilar mana yang mendukung vs menekan) lintas era yang memiliki tingkat volatilitas dasar berbeda.
- **Interpretasi**: Nilai mendekati `+1,0` menunjukkan pola tanda pilar yang hampir identik; mendekati `0` menunjukkan rezim yang saling bebas; mendekati `−1,0` menunjukkan rezim berkebalikan.

### Relevance-Based Prediction (RBP)

Mengikuti Czasonis, Kritzman & Turkington (2022), Relevance-Based Prediction memadukan **kemiripan (similarity)** terhadap kondisi hari ini dengan **daya informasi (informativeness)** — yaitu seberapa tidak biasa observasi historis tersebut dibanding rata-rata jangka panjang `μ`. Hari-hari biasa di tengah siklus mendapat bobot lebih rendah dibanding rezim makro khas yang benar-benar menyerupai hari ini.

$$
r(x_t, x_\tau) = \operatorname{sim}(x_t, x_\tau) + \operatorname{info}(x_\tau), \qquad \operatorname{sim}(x_t, x_\tau) = -(x_t - x_\tau)^{\top} \Sigma^{-1} (x_t - x_\tau), \qquad \operatorname{info}(x_\tau) = (x_\tau - \mu)^{\top} \Sigma^{-1} (x_\tau - \mu)
$$

Observasi historis dengan relevansi positif di atas ambang menerima bobot ternormalisasi untuk menghasilkan ekspektasi tertimbang non-parametrik serta pita sebaran lintas 14 aset utama.

## 3. De-Clustering & Kipas Return Ke Depan

Hari bursa yang berdekatan di bulan yang sama memiliki skor pilar makro yang hampir identik. Tanpa de-clustering, pencarian tetangga terdekat biasa akan menampilkan sepuluh hari berturut-turut dari satu pekan krisis yang sama alih-alih sepuluh episode sejarah yang terpisah.

- **Pemisahan Episode**: Analog teratas menerapkan jarak kalender minimum antar-episode terpilih sehingga setiap kecocokan mewakili rezim historis independen.
- **Kipas Return Ke Depan (`20H` dan `60H`)**: Untuk setiap episode yang cocok, workbench menghimpun return hari bursa berikutnya pada logam, energi, indeks saham AS, FX utama, dan kripto, menampilkan **lintasan median**, **pita antar-kuartil P25–P75**, **selubung ekor P10–P90**, dan **tingkat kemenangan arah (hit rate)**.
- **Kalibrasi Risiko**: Bila kipas P10–P90 sangat lebar meskipun median bernilai positif, preseden sejarah menandakan dispersi hasil tinggi — menyarankan ukuran posisi yang lebih kecil atau batas risiko lebih disiplin ketimbang taruhan arah agresif.

## 4. Referensi Terkait & Tautan Terminal

- **Glosarium**: [`regime_analogues`](/id/glossary/regime_analogues/) · [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/)
- **Fondasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/) · [Protokol Anti Look-Ahead (Strict PIT)](/id/backtest/protocol/)
- **Alat Live**: [Buka Arsip Rezim Historis & Analog ↗](https://watch.srikresna.tech/?page=quant_analogues)
