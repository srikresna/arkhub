---
title: "Bitcoin Puell Multiple, Hash Ribbons & % Suplai di Bursa"
description: "Rangkaian metrik siklus penambang dan pasokan on-chain Bitcoin dari CoinMetrics Community: Puell Multiple (nilai penerbitan harian BTC dalam USD dibagi rata-rata bergulir kausal 365 hari), Hash Ribbons (persilangan MA 30H vs MA 60H hashrate jaringan untuk mendeteksi kapitulasi dan pemulihan penambang), serta persentase suplai beredar yang tersimpan di alamat bursa."
sidebar:
  label: "puell_hash_ribbons"
---

- **Kode Istilah**: `puell_hash_ribbons`
- **Domain**: `crypto_deriv`
- **Tahap Lapis**: `local`

## Definisi

Rangkaian metrik siklus penambang dan pasokan on-chain Bitcoin dari CoinMetrics Community: Puell Multiple (nilai penerbitan harian BTC dalam USD dibagi rata-rata bergulir kausal 365 hari), Hash Ribbons (persilangan MA 30H vs MA 60H hashrate jaringan untuk mendeteksi kapitulasi dan pemulihan penambang), serta persentase suplai beredar yang tersimpan di alamat bursa.

## Formula & Spesifikasi

$$
Puell_t = IssUSD_t / MA_{365}(IssUSD)_t \quad \cdot \quad ExSupplyPct_t = (SplyExNtv_t / SplyCur_t) \times  100\%
$$

## Landasan Analitik

Penambang Bitcoin merupakan penjual struktural alami karena menanggung biaya listrik dan perangkat keras dalam mata uang fiat. Ketika Puell Multiple jatuh di bawah 0,6x bersamaan dengan inversi Hash Ribbons (MA30 < MA60), margin penambang tertekan tajam hingga memicu kapitulasi pasokan; pemulihan MA30 menembus di atas MA60 menandai meredanya tekanan jual paksa, sementara penurunan % suplai di bursa mengonfirmasi akumulasi kustodi jangka panjang.

## Dampak Pasar

Puell Multiple rendah (< 0,6x) dengan pemulihan Hash Ribbons dan penurunan persisten suplai bursa secara historis bertepatan dengan fase akumulasi nilai tinggi BTCUSD; Puell > 2,2x disertai lonjakan arus masuk bursa menandakan fase distribusi lanjutan.

## Referensi

- CoinMetrics Community Network Data v4, Issuance, HashRate & Exchange Supply Specifications
- Capriole Investments (2019), Hash Ribbons & Bitcoin Bottoms; Puell (2019), Bitcoin Miner Revenue Cycle

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`crypto_deriv`](/id/glossary/crypto_deriv/) · [`deribit_dvol_skew`](/id/glossary/deribit_dvol_skew/) · [`stablecoin_onchain_mvrv`](/id/glossary/stablecoin_onchain_mvrv/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_crypto)
