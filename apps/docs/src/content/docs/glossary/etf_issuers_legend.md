---
title: "Spot ETF Issuer Ticker Directory (IBIT · FBTC · ARKB · BITB · HODL)"
description: "US Spot Bitcoin ETFs: IBIT (BlackRock), FBTC (Fidelity), ARKB (ARK 21Shares), BITB (Bitwise), HODL (VanEck), BRRR (CoinShares/Valkyrie), BTCW (WisdomTree), EZBC (Franklin Templeton), GBTC & BTC (Grayscale). Spot Ether ETFs: ETHA (BlackRock), FETH (Fidelity), ETHW (Bitwise), ETHE & ETH (Grayscale). Metals: GLD (SPDR Gold), SLV (iShares Silver)."
sidebar:
  label: "etf_issuers_legend"
---

- **Term Key**: `etf_issuers_legend`
- **Domain**: `etf_flows`
- **Layer Stage**: `local`

## Definition

US Spot Bitcoin ETFs: IBIT (BlackRock), FBTC (Fidelity), ARKB (ARK 21Shares), BITB (Bitwise), HODL (VanEck), BRRR (CoinShares/Valkyrie), BTCW (WisdomTree), EZBC (Franklin Templeton), GBTC & BTC (Grayscale). Spot Ether ETFs: ETHA (BlackRock), FETH (Fidelity), ETHW (Bitwise), ETHE & ETH (Grayscale). Metals: GLD (SPDR Gold), SLV (iShares Silver).

## Formula & Specification

$$
Net Issuer Flow\_30d = \Sigma _{t=0..29} NetFlow\_USD(issuer, t)
$$

## Analytical Foundation

Separates structural wealth-management accumulation in low-fee spot wrappers (IBIT, FBTC, BITB, ARKB, HODL) from legacy high-fee redemptions (GBTC, ETHE) to distinguish net institutional demand from internal fee rotation.

## Market Impact

Sustained IBIT/FBTC/BITB/HODL inflows exceeding GBTC redemptions create unlevered structural spot absorption.

## References

- Farside Investors US Spot Bitcoin/Ethereum ETF Flow Table
- SEC Form S-1 ETF Prospectuses

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`etf_flows`](/glossary/etf_flows/) · [`sovereign_physical_flows`](/glossary/sovereign_physical_flows/) · [`ofac_shadow_fleet`](/glossary/ofac_shadow_fleet/) · [`f13_etf_crowding`](/glossary/f13_etf_crowding/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_etf)
