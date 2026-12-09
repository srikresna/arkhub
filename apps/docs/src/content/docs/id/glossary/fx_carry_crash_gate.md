---
title: "Gerbang Proteksi FX Carry-Crash (RQ-09b · Menkhoff–Brunnermeier)"
description: "Lapisan proteksi risiko ekor khusus pasangan carry G8 (AUD/NZD/CAD vs JPY/CHF/USD serta USDJPY/USDCHF) yang menyalakan bendera peringatan saat stres finansial global melonjak (OFR FSI ≥ +2,0, VIX ≥ 28, MOVE ≥ 120, atau XCCY USD_SHORTAGE)."
sidebar:
  label: "fx_carry_crash_gate"
---

- **Kode Istilah**: `fx_carry_crash_gate`
- **Domain**: `quant`
- **Tahap Lapis**: `main`

## Definisi

Lapisan proteksi risiko ekor khusus pasangan carry G8 (AUD/NZD/CAD vs JPY/CHF/USD serta USDJPY/USDCHF) yang menyalakan bendera peringatan saat stres finansial global melonjak (OFR FSI ≥ +2,0, VIX ≥ 28, MOVE ≥ 120, atau XCCY USD_SHORTAGE).

## Formula & Spesifikasi

$$
CarryVeto = IsCarryPair(sym) \land  (OFR\_FSI \ge  2.0 \lor  VIX \ge  28 \lor  MOVE \ge  120 \lor  XCCY\_SHORTAGE)
$$

## Landasan Analitik

Brunnermeier, Nagel & Pedersen (2008) serta Menkhoff et al. (2012) membuktikan bahwa strategi carry FX memiliki kemiringan negatif ekstrem ('naik tangga, jatuh lewat lift'): saat volatilitas lintas aset dan stres pendanaan dolar melonjak, keuntungan carry berbulan-bulan dapat terhapus dalam beberapa hari. Status saat ini DISPLAY_ONLY_RQ09_V2 setelah audit strict-PIT 27 tahun RQ-09v2 selesai dengan 0/25 memenuhi DSR > 0.95 & q < 0.05.

## Dampak Pasar

Saat gerbang Carry-Crash aktif, hindari membuka posisi beli baru pada pasangan carry berbeta tinggi seperti AUDJPY, NZDJPY, atau CADJPY walaupun selisih suku bunga terlihat lebar.

## Referensi

- Brunnermeier, Nagel & Pedersen (2008), Carry Trades and Currency Crashes, NBER Macroeconomics Annual 23
- Menkhoff, Sarno, Schmeling & Schrimpf (2012), Journal of Finance 67(2)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Meja FX G8 & Bank Sentral (I-102)](/id/desks/g8-fx-central-banks/)
- **Istilah Glosarium Terkait**: [`meucci_pca_neff`](/id/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/id/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/id/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/id/glossary/nelson_siegel_fx_curve/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_global_fx)
