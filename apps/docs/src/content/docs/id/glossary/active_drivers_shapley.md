---
title: "Lapis 2B: Active Macro Drivers Now (Exact Shapley R² · D=0)"
description: "Dekomposisi eksak proporsi variasi return harian aset yang dijelaskan oleh faktor makro kontemporer (D=0) menggunakan Exact Shapley R² (metode Lindeman–Merenda–Gold) dan beta terstandar EWMA (half-life 18 hari), memakai DXY harian lag-0 dari harga pasar dan mengecualikan volatilitas milik aset itu sendiri (VIX pada indeks saham, GVZ pada emas)."
sidebar:
  label: "active_drivers_shapley"
---

- **Kode Istilah**: `active_drivers_shapley`
- **Domain**: `impact`
- **Tahap Lapis**: `main`

## Definisi

Dekomposisi eksak proporsi variasi return harian aset yang dijelaskan oleh faktor makro kontemporer (D=0) menggunakan Exact Shapley R² (metode Lindeman–Merenda–Gold) dan beta terstandar EWMA (half-life 18 hari), memakai DXY harian lag-0 dari harga pasar dan mengecualikan volatilitas milik aset itu sendiri (VIX pada indeks saham, GVZ pada emas).

## Formula & Spesifikasi

$$
\phi _i = \Sigma _{S\subseteq F\setminus \{i\}} [|S|!(K-|S|-1)!/K!] \quad \cdot \quad (R^2\_w(S\cup {i}) - R^2\_w(S)) \quad \cdot \quad \Sigma \phi _i = R^2\_total \quad \cdot \quad w_t = 0.5^{(T-1-t)/18}
$$

## Landasan Analitik

Ketika dua faktor makro saling berkorelasi (misalnya DXY dan yield riil 10Y), regresi biasa sensitif terhadap urutan variabel. Dekomposisi Shapley R² (Shapley, 1953; Lindeman, Merenda & Gold, 1980) merata-ratakan kontribusi marjinal R² atas seluruh 2^K kombinasi subset sehingga jumlah seluruh φ_i tepat sama dengan R² total. Pembobotan EWMA half-life 18 hari menangkap rezim pendorong aktif saat ini (ACTIVE DOMINANT / SECONDARY / DORMANT), sedangkan eksklusi own-asset vol mencegah tautologi mekanis antara harga dan implied volatility aset yang sama.

## Dampak Pasar

Menjawab faktor makro mana yang benar-benar sedang menggerakkan harga aset hari ini (bukan proyeksi arah), sehingga trader fokus memantau katalis dominan dan mengabaikan narasi yang sedang dorman.

## Referensi

- Shapley (1953), Contributions to the Theory of Games
- Lindeman, Merenda & Gold (1980), Introduction to Bivariate and Multivariate Analysis

## Model & Istilah Terkait

- **Spesifikasi Model**: [Lapis 1B & 2B: Daily Pulse & Shapley R²](/id/models/daily-pulse-shapley/)
- **Istilah Glosarium Terkait**: [`fast_daily_bias`](/id/glossary/fast_daily_bias/) · [`morning_digest`](/id/glossary/morning_digest/) · [`crypto_risk_gate`](/id/glossary/crypto_risk_gate/) · [`metals_defensive_overlay`](/id/glossary/metals_defensive_overlay/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)
