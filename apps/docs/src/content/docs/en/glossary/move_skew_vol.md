---
title: "ICE BofA MOVE (Bond Vol), CBOE SKEW & Cross-Asset Volatility"
description: "Tracks US Treasury implied bond volatility (ICE BofA MOVE), S&P 500 left-tail crash pricing (CBOE SKEW), and cross-asset implied volatility across Nasdaq (VXN), Gold (GVZ), and Crude Oil (OVX)."
sidebar:
  label: "move_skew_vol"
---

- **Glossary Key**: `move_skew_vol`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Tracks US Treasury implied bond volatility (ICE BofA MOVE), S&P 500 left-tail crash pricing (CBOE SKEW), and cross-asset implied volatility across Nasdaq (VXN), Gold (GVZ), and Crude Oil (OVX).

## Formula & Specification

```text
MOVE = Opsi Treasury 2Y/5Y/10Y/30Y (bp) · SKEW > 145 = Tail Hedging Berat · VXN/VIX = Premi Vol Tech
```

## Analytical Foundation

US Treasuries anchor global repo collateral; spiking MOVE (>115) raises haircuts and triggers cross-asset de-risking before VIX reacts. CBOE SKEW isolates left-tail crash pricing, while VXN/GVZ/OVX localize tech, gold, and crude stress.

## Market Impact

Surging MOVE signals collateral/rate-vol stress across gold, equities, and USDJPY; SKEW ≥ 148 flags heavy institutional tail hedging.

## References

- ICE BofA MOVE Index Methodology
- CBOE SKEW Index Whitepaper (2011)
- CBOE Cross-Asset Volatility Indices (VXN, GVZ, OVX)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
