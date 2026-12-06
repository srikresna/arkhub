---
title: "ICI Weekly Combined Mutual Fund & ETF Flows"
description: "Estimasi arus dana bersih mingguan gabungan reksa dana dan ETF AS resmi dari Investment Company Institute ($M) yang dipecah ke ekuitas domestik, ekuitas global, obligasi kena pajak, obligasi daerah, hybrid, dan komoditas."
sidebar:
  label: "ici_weekly_flows"
---

- **Kode Istilah**: `ici_weekly_flows`
- **Domain**: `flow`
- **Tahap Lapis**: `raw`

## Definisi

Estimasi arus dana bersih mingguan gabungan reksa dana dan ETF AS resmi dari Investment Company Institute ($M) yang dipecah ke ekuitas domestik, ekuitas global, obligasi kena pajak, obligasi daerah, hybrid, dan komoditas.

## Formula & Spesifikasi

$$
Net\_Flow\_Weekly(\$M) = Est\_Weekly\_MF\_Flow + Est\_Weekly\_ETF\_Issuance
$$

## Landasan Analitik

Berbeda dari arus ETF harian saja yang sering tersamar oleh rotasi dari mutual fund ke ETF, laporan gabungan mingguan ICI menangkap permintaan riil rumah tangga dan institusi AS secara utuh (diparsing ketat dari blok tabel mingguan agar tidak bercampur baris bulanan).

## Dampak Pasar

Arus masuk persisten pada Ekuitas Domestik & Obligasi Kena Pajak menopang likuiditas pasif indeks AS, sedangkan penarikan serentak memperingatkan kelelahan permintaan ritel/institusi.

## Referensi

- Investment Company Institute (ICI) Weekly Combined Estimated Long-Term Fund Flows

## Model & Istilah Terkait

- **Spesifikasi Model**: [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_etf)
