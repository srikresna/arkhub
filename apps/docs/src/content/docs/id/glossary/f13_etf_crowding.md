---
title: "Kepadatan Kepemilikan Institusional & Opsi 13F ETF (Put/Call Ratio)"
description: "Mengukur rasio nilai posisi Put terhadap Call (Put/Call Value Ratio) dan persentase kepemilikan institusional pada ETF indeks, obligasi, dan komoditas utama (SPY, QQQ, IWM, TLT, HYG, GLD, SLV, IBIT) dari pelaporan wajib kuartalan SEC Form 13F."
sidebar:
  label: "f13_etf_crowding"
---

- **Kode Istilah**: `f13_etf_crowding`
- **Domain**: `etf_flows`
- **Tahap Lapis**: `local`

## Definisi

Mengukur rasio nilai posisi Put terhadap Call (Put/Call Value Ratio) dan persentase kepemilikan institusional pada ETF indeks, obligasi, dan komoditas utama (SPY, QQQ, IWM, TLT, HYG, GLD, SLV, IBIT) dari pelaporan wajib kuartalan SEC Form 13F.

## Formula & Spesifikasi

$$
PCR\_13F = Total\_Put\_Value\_USD / Total\_Call\_Value\_USD \quad \cdot \quad Inst\_Own_\% = Inst\_Shares / Shares\_Outstanding \times  100\%
$$

## Landasan Analitik

Manajer investasi institusional dengan dana kelolaan di atas $100 juta wajib melaporkan kepemilikan saham, ETF, serta opsi Call dan Put secara kuartalan melalui SEC Form 13F. Rasio nilai Put/Call yang ekstrem tinggi mencerminkan proteksi lindung nilai institusional yang padat, sementara rasio sangat rendah menandakan konsensus bullish tanpa proteksi.

## Dampak Pasar

Kepadatan Put ekstrem pada SPY/QQQ/HYG sering menandai perlindungan downside yang sudah jenuh; kepemilikan institusional yang meningkat pada GLD/IBIT mengonfirmasi adopsi struktural jangka menengah.

## Referensi

- US Securities and Exchange Commission (SEC) Form 13F Institutional Investment Manager Holdings

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`etf_flows`](/id/glossary/etf_flows/) · [`etf_issuers_legend`](/id/glossary/etf_issuers_legend/) · [`sovereign_physical_flows`](/id/glossary/sovereign_physical_flows/) · [`ofac_shadow_fleet`](/id/glossary/ofac_shadow_fleet/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_etf)
