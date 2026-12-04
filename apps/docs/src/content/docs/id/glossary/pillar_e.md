---
title: "Pilar E: Net Liquidity & Reserve Impulse (15%)"
description: "Mengukur aliran likuiditas dolar riil 13-mingguan dari Fed Net Liquidity (WALCL − TGA − ON RRP) bersama perubahan cadangan bank di The Fed (WRESBAL)."
sidebar:
  label: "pillar_e"
---

- **Kode Istilah**: `pillar_e`
- **Domain**: `macro`
- **Tahap Lapis**: `local`

## Definisi

Mengukur aliran likuiditas dolar riil 13-mingguan dari Fed Net Liquidity (WALCL − TGA − ON RRP) bersama perubahan cadangan bank di The Fed (WRESBAL).

## Formula & Spesifikasi

$$
0.60\cdot z(\Delta 13w(WALCL - TGA - RRP\times 1000), 260w) + 0.40\cdot z(\Delta 13w(WRESBAL), 260w)
$$

## Landasan Analitik

Neraca bruto The Fed (WALCL) saja menyesatkan karena kenaikan saldo kas pemerintah (TGA) dan fasilitas ON RRP menyedot likuiditas pasar 1-banding-1 meski neraca The Fed diam. Riset Federal Reserve Board oleh Lopez-Salido & Vissing-Jorgensen (2023/2025) membuktikan cadangan bank (WRESBAL) dan fluktuasi TGA menentukan kelangkaan likuiditas serta lonjakan spread pasar uang (seperti Sept 2019). Horizon aliran 13 minggu (1 kuartal) menyaring noise tanggal pajak jangka pendek.

## Dampak Pasar

Impuls positif Net Liquidity & Reserves adalah bahan bakar utama BTCUSD, ETHUSD, dan saham beta tinggi; penyusutan berkelanjutan (QT + TGA rebuild) mempersempit ruang reli risiko.

## Referensi

- Lopez-Salido & Vissing-Jorgensen (2023/2025, Federal Reserve Board / NBER, SSRN 4371999)
- Vissing-Jorgensen (2025, FRBSF: Fluctuations in the Treasury General Account)

## Model & Istilah Terkait

- **Spesifikasi Model**: [Kompas Utama v2 & Kuadran Dalio](/id/models/master-compass/)
- **Istilah Glosarium Terkait**: [`regime_score`](/id/glossary/regime_score/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/) · [`pillar_a`](/id/glossary/pillar_a/) · [`pillar_b`](/id/glossary/pillar_b/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass)
