---
title: "ICE BofA MOVE (Bond Vol), CBOE SKEW & Volatilitas Lintas Aset"
description: "Memantau volatilitas tersirat pasar obligasi US Treasury (MOVE), premi asuransi kejatuhan ekstrem saham OTM put (CBOE SKEW), serta volatilitas lintas aset: Nasdaq (VXN), Emas (GVZ), dan Minyak Mentah (OVX)."
sidebar:
  label: "move_skew_vol"
---

- **Kunci Glosarium**: `move_skew_vol`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Memantau volatilitas tersirat pasar obligasi US Treasury (MOVE), premi asuransi kejatuhan ekstrem saham OTM put (CBOE SKEW), serta volatilitas lintas aset: Nasdaq (VXN), Emas (GVZ), dan Minyak Mentah (OVX).

## Formula & Spesifikasi

```text
MOVE = Opsi Treasury 2Y/5Y/10Y/30Y (bp) · SKEW > 145 = Tail Hedging Berat · VXN/VIX = Premi Vol Tech
```

## Landasan Analitik

Obligasi US Treasury adalah kolateral utama pasar repo global. Ketika MOVE melonjak (> 115–120), haircut kolateral meningkat dan memicu pengurangan risiko lintas aset (bahkan ketika VIX masih tenang). CBOE SKEW melengkapi VIX dengan mengukur kecuraman ekor kiri (risiko tail 2–3σ), sedangkan GVZ dan OVX mengukur ketegangan spesifik logam mulia dan energi.

## Dampak Pasar

Lonjakan MOVE adalah peringatan stres likuiditas obligasi bagi XAUUSD, ES1, NQ1, dan USDJPY; SKEW ≥ 148 menandakan institusi sedang memasang proteksi crash.

## Referensi

- ICE BofA MOVE Index Methodology
- CBOE SKEW Index Whitepaper (2011)
- CBOE Cross-Asset Volatility Indices (VXN, GVZ, OVX)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
