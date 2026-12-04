---
title: "Arus Lintas Batas Mingguan MoF Jepang & Basis Moneter BoJ"
description: "Indikator neraca modal dan kebijakan moneter Jepang berfrekuensi tinggi dari laporan Weekly International Transactions in Securities Kementerian Keuangan Jepang (MoF) yang mencatat pembelian bersih atau repatriasi obligasi dan ekuitas luar negeri oleh institusi Jepang (dalam ¥100 juta / ¥B), dipadukan dengan suku bunga call overnight tanpa agunan serta pertumbuhan tahunan Basis Moneter Bank of Japan (BoJ)."
sidebar:
  label: "mof_jp_weekly_flows"
---

- **Kode Istilah**: `mof_jp_weekly_flows`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Indikator neraca modal dan kebijakan moneter Jepang berfrekuensi tinggi dari laporan Weekly International Transactions in Securities Kementerian Keuangan Jepang (MoF) yang mencatat pembelian bersih atau repatriasi obligasi dan ekuitas luar negeri oleh institusi Jepang (dalam ¥100 juta / ¥B), dipadukan dengan suku bunga call overnight tanpa agunan serta pertumbuhan tahunan Basis Moneter Bank of Japan (BoJ).

## Formula & Spesifikasi

$$
NetOutflow_{4w} = \Sigma _{w=t-3}^{t} (Bonds_{Out,w} + Equities_{Out,w}) \quad \cdot \quad \Delta MB_{YoY} = (MB_{t} / MB_{t-12}) - 1
$$

## Landasan Analitik

Perusahaan asuransi jiwa, dana pensiun, dan bank perwalian Jepang merupakan basis investor kreditor bersih global terbesar di pasar US Treasury dan obligasi pemerintah Eropa. Ketika imbal hasil obligasi asing setelah biaya lindung nilai FX menjadi kurang menarik dibanding JGB domestik akibat normalisasi kebijakan BoJ atau pelebaran biaya hedging cross-currency, penjualan bersih obligasi asing mingguan MoF (outward negatif) menandai repatriasi modal struktural ke JPY.

## Dampak Pasar

Likuidasi bersih obligasi asing multi-pekan oleh institusi Jepang (outward negatif = repatriasi) bersama perlambatan pertumbuhan Basis Moneter BoJ memberi tekanan naik pada yield US Treasury tenor panjang dan memperkuat JPY, sehingga menciptakan headwind bagi posisi carry trade berdaya ungkit dan aset risiko global.

## Referensi

- Ministry of Finance Japan (MoF), Weekly Reports on International Transactions in Securities
- Bank of Japan (BoJ), Monetary Base & Uncollateralized Overnight Call Rate Statistics
- Bank for International Settlements (BIS) Quarterly Review (2024), Yen Carry Trades and Cross-Border Institutional Rebalancing

## Model & Istilah Terkait

- **Spesifikasi Model**: [Diagnostik Struktural (BSADF & BIS-105)](/id/quant/diagnostics-2025/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_global)
