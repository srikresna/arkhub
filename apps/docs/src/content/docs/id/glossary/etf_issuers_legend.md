---
title: "Daftar Ticker Penerbit ETF Spot (IBIT · FBTC · ARKB · BITB · HODL)"
description: "Bitcoin ETF AS: IBIT (BlackRock), FBTC (Fidelity), ARKB (ARK 21Shares), BITB (Bitwise), HODL (VanEck), BRRR (CoinShares/Valkyrie), BTCW (WisdomTree), EZBC (Franklin Templeton), GBTC & BTC (Grayscale). Ether ETF: ETHA (BlackRock), FETH (Fidelity), ETHW (Bitwise), ETHE & ETH (Grayscale). Logam: GLD (SPDR Gold), SLV (iShares Silver)."
sidebar:
  label: "etf_issuers_legend"
---

- **Kode Istilah**: `etf_issuers_legend`
- **Domain**: `etf_flows`
- **Tahap Lapis**: `local`

## Definisi

Bitcoin ETF AS: IBIT (BlackRock), FBTC (Fidelity), ARKB (ARK 21Shares), BITB (Bitwise), HODL (VanEck), BRRR (CoinShares/Valkyrie), BTCW (WisdomTree), EZBC (Franklin Templeton), GBTC & BTC (Grayscale). Ether ETF: ETHA (BlackRock), FETH (Fidelity), ETHW (Bitwise), ETHE & ETH (Grayscale). Logam: GLD (SPDR Gold), SLV (iShares Silver).

## Formula & Spesifikasi

$$
Net Issuer Flow\_30d = \Sigma _{t=0..29} NetFlow\_USD(issuer, t)
$$

## Landasan Analitik

Memisahkan aliran dana masuk dari produk biaya rendah berjangka institusional (IBIT, FBTC, BITB, ARKB, HODL) terhadap penarikan produk legacy berbiaya tinggi (GBTC, ETHE) untuk melihat apakah akumulasi institusional bersih benar-benar terjadi atau sekadar rotasi antar-penerbit.

## Dampak Pasar

Penyerapan konsisten pada IBIT/FBTC/BITB/HODL yang melebihi arus keluar GBTC menciptakan pembeli struktural non-leverage yang menahan koreksi spot.

## Referensi

- Farside Investors US Spot Bitcoin/Ethereum ETF Flow Table
- SEC Form S-1 ETF Prospectuses

## Model & Istilah Terkait

- **Spesifikasi Model**: [Matriks 14 Aset IMPACT & I-075](/id/models/impact-matrix/)
- **Istilah Glosarium Terkait**: [`etf_flows`](/id/glossary/etf_flows/) · [`sovereign_physical_flows`](/id/glossary/sovereign_physical_flows/) · [`ofac_shadow_fleet`](/id/glossary/ofac_shadow_fleet/) · [`f13_etf_crowding`](/id/glossary/f13_etf_crowding/)

---

[← Kembali ke Indeks Glosarium](/id/glossary/) · [Buka di Terminal ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_etf)
