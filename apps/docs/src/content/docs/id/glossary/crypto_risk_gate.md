---
title: "Gerbang Risiko Kripto RQ-03 (Veto Makro & Target Volatilitas 40%)"
description: "Aturan manajemen risiko khusus BTCUSD dan ETHUSD hasil kalibrasi PIT RQ-03 yang membatasi ukuran posisi berdasarkan volatilitas terealisasi 20 hari (target vol tahunan 40%, maksimum 1,00×) dan mengaktifkan veto keras 0,00× ketika tekanan stres sistemik (Pilar F Z ≤ −0,50) atau kontraksi likuiditas global G3 13 minggu (Δ13W < −$150B) terpicu."
sidebar:
  label: "crypto_risk_gate"
---

- **Kode Istilah**: `crypto_risk_gate`
- **Domain**: `impact`
- **Tahap Lapis**: `main`

## Definisi

Aturan manajemen risiko khusus BTCUSD dan ETHUSD hasil kalibrasi PIT RQ-03 yang membatasi ukuran posisi berdasarkan volatilitas terealisasi 20 hari (target vol tahunan 40%, maksimum 1,00×) dan mengaktifkan veto keras 0,00× ketika tekanan stres sistemik (Pilar F Z ≤ −0,50) atau kontraksi likuiditas global G3 13 minggu (Δ13W < −$150B) terpicu.

## Formula & Spesifikasi

$$
Veto = (PillarF\_Z \le  -0.50) \lor  (G3_\Delta 13W < -\$150B) \quad \cdot \quad Scale = 0 if Veto else min(1.0, 40\% / \sigma _{20D,ann})
$$

## Landasan Analitik

Studi ablasi historis RQ-03 pada BTCUSD dan ETHUSD menunjukkan bahwa mayoritas drawdown ekstrem kripto terkonsentrasi pada episode stres kondisi finansial (Pilar F ketat) dan kontraksi neraca bank sentral G3. Memisahkan veto makro keras (0×) dari penskalaan volatilitas terkalibrasi (target vol 40%, dibatasi ≤ 0,25× saat rezim HEADWIND) memangkas kerugian ekor secara signifikan dibanding pendekatan long/short simetris.

## Dampak Pasar

Saat veto RQ-03 aktif, eksposur long agresif pada BTCUSD/ETHUSD ditahan (0×) hingga Pilar F Z pulih > −0,50 DAN G3 Δ13W ≥ −$150B; saat bebas veto, ukuran posisi mengikuti skala vol 40%.

## Referensi

- ΦARK WATCH RQ-03 Crypto Risk Guardrail & Volatility Targeting Audit
- Moreira & Muir (2017), Volatility-Managed Portfolios, Journal of Finance 72(4)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 39 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`active_drivers_shapley`](/id/glossary/active_drivers_shapley/) · [`fast_daily_bias`](/id/glossary/fast_daily_bias/) · [`morning_digest`](/id/glossary/morning_digest/) · [`metals_defensive_overlay`](/id/glossary/metals_defensive_overlay/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)
