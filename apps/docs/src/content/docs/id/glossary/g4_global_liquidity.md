---
title: "Likuiditas Bank Sentral Global dalam USD (Fed + ECB + BoJ)"
description: "Agregat total neraca bank sentral utama dunia (The Fed, European Central Bank, dan Bank of Japan) yang seluruhnya dikonversi ke Dolar AS harian menggunakan kurs spot resmi H.10 (DEXUSEU & DEXJPUS), diukur momentum 13-mingguannya."
sidebar:
  label: "g4_global_liquidity"
---

- **Kode Istilah**: `g4_global_liquidity`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Agregat total neraca bank sentral utama dunia (The Fed, European Central Bank, dan Bank of Japan) yang seluruhnya dikonversi ke Dolar AS harian menggunakan kurs spot resmi H.10 (DEXUSEU & DEXJPUS), diukur momentum 13-mingguannya.

## Formula & Spesifikasi

$$
Global\_Liq\_USD(\$B) = WALCL/1000 + (ECBASSETSW \times  DEXUSEU)/1000 + (JPNASSETS \times  100 / DEXJPUS)/1000
$$

## Landasan Analitik

Pasar modal modern terhubung secara global: arus modal lintas negara tidak hanya merespons neraca The Fed, tetapi juga ekspansi/kontraksi neraca ECB & BoJ serta efek translasi kurs Dolar AS (saat EUR/JPY melemah tajam, nilai USD neraca ECB/BoJ ikut menyusut). Karena neraca total PBoC tidak tersedia harian di tabel kita, komposit ini disajikan jujur sebagai G3 (Fed+ECB+BoJ) USD + overlay cadangan emas PBoC.

## Dampak Pasar

Impuls 13-mingguan > +$150B menjadi bahan bakar kuat bagi BTCUSD, ETHUSD, XAUUSD, dan indeks ekuitas global; kontraksi < −$150B memperketat selera risiko.

## Referensi

- CrossBorder Capital Global Liquidity Framework
- BIS Global Liquidity Indicators (GLI)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_global)
