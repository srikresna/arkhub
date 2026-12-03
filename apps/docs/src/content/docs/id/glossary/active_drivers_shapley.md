---
title: "Lapis 2B — Active Macro Drivers Now (Exact Shapley R² · D=0)"
description: "Dekomposisi eksak proporsi variasi return harian aset yang dijelaskan oleh faktor makro kontemporer (D=0) menggunakan Exact Shapley R² (metode Lindeman–Merenda–Gold) dan beta terstandar EWMA (half-life 18 hari), memakai DXY harian lag-0 dari harga pasar dan mengecualikan volatilitas milik aset itu sendiri (VIX pada indeks saham, GVZ pada emas)."
sidebar:
  label: "active_drivers_shapley"
---

- **Kunci Glosarium**: `active_drivers_shapley`
- **Domain**: `impact`
- **Tahap Lapis**: `main`

## Definisi

Dekomposisi eksak proporsi variasi return harian aset yang dijelaskan oleh faktor makro kontemporer (D=0) menggunakan Exact Shapley R² (metode Lindeman–Merenda–Gold) dan beta terstandar EWMA (half-life 18 hari), memakai DXY harian lag-0 dari harga pasar dan mengecualikan volatilitas milik aset itu sendiri (VIX pada indeks saham, GVZ pada emas).

## Formula & Spesifikasi

```text
φ_i = Σ_{S⊆F\{i}} [|S|!(K−|S|−1)!/K!] · (R²_w(S∪{i}) − R²_w(S)) · Σφ_i = R²_total · w_t = 0.5^{(T−1−t)/18}
```

## Landasan Analitik

Ketika dua faktor makro saling berkorelasi (misalnya DXY dan yield riil 10Y), regresi biasa sensitif terhadap urutan variabel. Dekomposisi Shapley R² (Shapley, 1953; Lindeman, Merenda & Gold, 1980) merata-ratakan kontribusi marjinal R² atas seluruh 2^K kombinasi subset sehingga jumlah seluruh φ_i tepat sama dengan R² total. Pembobotan EWMA half-life 18 hari menangkap rezim pendorong aktif saat ini (ACTIVE DOMINANT / SECONDARY / DORMANT), sedangkan eksklusi own-asset vol mencegah tautologi mekanis antara harga dan implied volatility aset yang sama.

## Dampak Pasar

Menjawab faktor makro mana yang benar-benar sedang menggerakkan harga aset hari ini (bukan proyeksi arah), sehingga trader fokus memantau katalis dominan dan mengabaikan narasi yang sedang dorman.

## Referensi

- Shapley (1953), Contributions to the Theory of Games
- Lindeman, Merenda & Gold (1980), Introduction to Bivariate and Multivariate Analysis

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
