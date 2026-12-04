---
title: "Fed Net Liquidity (WALCL − TGA − ON RRP)"
description: "Jumlah likuiditas dolar bersih (dalam miliar USD) yang efektif beredar di sistem perbankan & pasar modal setelah mengeluarkan saldo kas Departemen Keuangan (TGA) dan dana parkir fasilitas Reverse Repo (ON RRP) dari total aset neraca The Fed (WALCL)."
sidebar:
  label: "net_liquidity"
---

- **Kode Istilah**: `net_liquidity`
- **Domain**: `macro`
- **Tahap Lapis**: `main`

## Definisi

Jumlah likuiditas dolar bersih (dalam miliar USD) yang efektif beredar di sistem perbankan & pasar modal setelah mengeluarkan saldo kas Departemen Keuangan (TGA) dan dana parkir fasilitas Reverse Repo (ON RRP) dari total aset neraca The Fed (WALCL).

## Formula & Spesifikasi

$$
NetLiq(\$B) = WALCL(\$M)/1000 - TGA(\$M)/1000 - RRP(\$B) \quad \cdot \quad Pillar E: \Delta 13w z-score (260w)
$$

## Landasan Analitik

Identitas akuntansi neraca The Fed (H.4.1) menyatakan Cadangan Bank ≈ Aset The Fed (WALCL) − Uang Kartal − TGA − ON RRP. Jika Departemen Keuangan menerbitkan obligasi dan menumpuk kas di TGA (atau money-market fund memarkir dana di ON RRP), uang tunai langsung terserap dari sistem perbankan meski WALCL tidak berubah. Riset Federal Reserve Board (Lopez-Salido & Vissing-Jorgensen, 2023/2025) menunjukkan cadangan bank & variasi TGA menggerakkan tekanan funding pasar uang dan selera risiko lintas aset.

## Dampak Pasar

Ekspansi 13-mingguan Net Liquidity menjadi pendorong kuat BTCUSD, ETHUSD, dan indeks Nasdaq; kontraksi tajam (QT + rebuild TGA besar) mempersempit likuiditas dan memicu koreksi aset beta tinggi.

## Referensi

- Federal Reserve Statistical Release H.4.1 (Factors Affecting Reserve Balances)
- Lopez-Salido & Vissing-Jorgensen (2023/2025, Federal Reserve Board / NBER)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_global)
