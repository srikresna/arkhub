---
title: "Likuiditas Bank Sentral Global dalam USD (Fed + ECB + BoJ)"
description: "Agregat total neraca bank sentral utama dunia (The Fed, European Central Bank, dan Bank of Japan) yang seluruhnya dikonversi ke Dolar AS harian menggunakan kurs spot resmi H.10 (DEXUSEU & DEXJPUS), diukur momentum 13-mingguannya."
sidebar:
  label: "g4_global_liquidity"
---

- **Kunci Glosarium**: `g4_global_liquidity`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Agregat total neraca bank sentral utama dunia (The Fed, European Central Bank, dan Bank of Japan) yang seluruhnya dikonversi ke Dolar AS harian menggunakan kurs spot resmi H.10 (DEXUSEU & DEXJPUS), diukur momentum 13-mingguannya.

## Formula & Spesifikasi

```text
Global_Liq_USD($B) = WALCL/1000 + (ECBASSETSW × DEXUSEU)/1000 + (JPNASSETS × 100 / DEXJPUS)/1000
```

## Landasan Analitik

Pasar modal modern terhubung secara global: arus modal lintas negara tidak hanya merespons neraca The Fed, tetapi juga ekspansi/kontraksi neraca ECB & BoJ serta efek translasi kurs Dolar AS (saat EUR/JPY melemah tajam, nilai USD neraca ECB/BoJ ikut menyusut). Karena neraca total PBoC tidak tersedia harian di tabel kita, komposit ini disajikan jujur sebagai G3 (Fed+ECB+BoJ) USD + overlay cadangan emas PBoC.

## Dampak Pasar

Impuls 13-mingguan > +$150B menjadi bahan bakar kuat bagi BTCUSD, ETHUSD, XAUUSD, dan indeks ekuitas global; kontraksi < −$150B memperketat selera risiko.

## Referensi

- CrossBorder Capital Global Liquidity Framework
- BIS Global Liquidity Indicators (GLI)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)
