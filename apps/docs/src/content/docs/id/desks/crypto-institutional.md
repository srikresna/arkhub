---
title: "Meja Kripto Institusional: Permukaan Deribit, Stablecoin & On-Chain"
description: "Meja institusional khusus yang menyatukan permukaan opsi Deribit BTC/ETH (DVOL, skew 25-delta, struktur tenor, VRP 30H), pemisahan ketat Fiat Dry Powder vs USDe sintetis, MVRV Z-score & arus bersih bursa Coin Metrics, serta COT Kripto CME."
sidebar:
  order: 3
---

**Meja Kripto Institusional** menjembatani penentuan harga derivatif institusional, penciptaan likuiditas stablecoin fiat, basis biaya pemegang on-chain, dan posisi futures teregulasi CME untuk Bitcoin dan Ethereum, melengkapi pengaman risiko makro [RQ-03](/id/backtest/studies/rq02-rq03-metals-crypto/).

[Buka Meja Kripto Institusional di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=desk_crypto_inst)

## 1. Telemetri Inti & Seri Kanonik

| Blok Sinyal | Seri Kanonik | Peran Analitik |
|---|---|---|
| **Permukaan Opsi Deribit** | `DERIBIT:BTC_DVOL`, `DERIBIT:BTC_VRP30`, `DERIBIT:BTC_RR25_30D`, `DERIBIT:BTC_SLOPE_30_7`, `DERIBIT:ETH_DVOL` | Menangkap volatilitas tersirat 30H, premi penjual opsi (`DVOL − RV30`), skew arah 25-delta, dan inversi tenor depan |
| **Fiat Dry Powder vs USDe Sintetis** | `STABLE:FIAT_USD_B`, `STABLE:USDE_SHARE_PCT`, `STABLE:USDT_USD_B`, `STABLE:USDC_USD_B`, `STABLE:USDT_PEG_DEV_BP` | Melacak likuiditas fiat murni masuk ke kripto (`USDT + USDC`) sambil mengisolasi leverage basis sintetis (`USDe`) |
| **Valuasi On-Chain Coin Metrics** | `ONCHAIN:BTC_MVRV_Z365`, `ONCHAIN:BTC_EX_NETFLOW_M`, `ONCHAIN:BTC_ACT_ADDR`, `ONCHAIN:ETH_MVRV_Z365` | Mengukur laba/rugi belum terealisasi kolektif terhadap norma 365H serta inventori spot yang berpindah ke bursa |
| **CFTC COT Kripto Teregulasi CME** | `COT:BTC_Z3Y`, `COT:BTC_NET`, `COT:ETH_Z3Y` | Membandingkan posisi basis dana leverage CME melawan arus ETF spot dan on-chain |

## 2. Pemisahan Ketat `USDe` & Rezim Risiko

Disiplin analitik utama pada meja ini adalah **tidak pernah mencampur stablecoin yield sintetis (`USDe`) ke dalam dry powder fiat (`USDT + USDC`)**:

- **Fiat Dry Powder (`STABLE:FIAT_USD_B`)**: Mewakili injeksi kas eksternal bersih ke ekosistem kripto melalui cadangan fiat (`USDT` + `USDC`). Ekspansi 30H yang konsisten menopang permintaan spot organik.
- **Porsi Basis Sintetis (`STABLE:USDE_SHARE_PCT`)**: Tumbuh secara mekanis ketika funding rate perpetual positif tinggi lewat lindung nilai short-perp delta-netral. Saat funding berbalik negatif, penebusan refleksif menyusutkan pasokan sintetis dan tidak berfungsi sebagai dry powder kontra-siklikal.
- **Rezim Guncangan Volatilitas Deribit**: `DVOL` tinggi (`>= 75`) atau inversi struktur tenor depan tajam (`IV 7H > IV 30H`, `SLOPE_30_7 <= −5`) disertai risk-reversal 25-delta 7H sangat negatif (`<= −8`) memperingatkan risiko kaskade likuidasi paksa.

## 3. Referensi Terkait & Alat Live

- **Glosarium**: [`deribit_dvol_skew`](/id/glossary/deribit_dvol_skew/) · [`stablecoin_onchain_mvrv`](/id/glossary/stablecoin_onchain_mvrv/) · [`crypto_deriv`](/id/glossary/crypto_deriv/)
- **Bukti Empiris**: [Studi PIT RQ-02 & RQ-03 (Layer Risiko Kripto)](/id/backtest/studies/rq02-rq03-metals-crypto/)
- **Terminal Live**: [Buka Meja Kripto Institusional ↗](https://watch.srikresna.tech/?page=desk_crypto_inst)
