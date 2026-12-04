---
title: "ICE BofA MOVE (Bond Vol), CBOE SKEW & Cross-Asset Volatility"
description: "Tracks US Treasury implied bond volatility (ICE BofA MOVE), S&P 500 left-tail crash pricing (CBOE SKEW), and cross-asset implied volatility across Nasdaq (VXN), Gold (GVZ), and Crude Oil (OVX)."
sidebar:
  label: "move_skew_vol"
---

- **Term Key**: `move_skew_vol`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Tracks US Treasury implied bond volatility (ICE BofA MOVE), S&P 500 left-tail crash pricing (CBOE SKEW), and cross-asset implied volatility across Nasdaq (VXN), Gold (GVZ), and Crude Oil (OVX).

## Formula & Specification

$$
MOVE = 2Y/5Y/10Y/30Y Treasury Options (bp) \quad \cdot \quad SKEW > 145 = Heavy Tail Hedging \quad \cdot \quad VXN/VIX = Tech Vol Premium
$$

## Analytical Foundation

US Treasuries anchor global repo collateral; spiking MOVE (>115) raises haircuts and triggers cross-asset de-risking before VIX reacts. CBOE SKEW isolates left-tail crash pricing, while VXN/GVZ/OVX localize tech, gold, and crude stress.

## Market Impact

Surging MOVE signals collateral/rate-vol stress across gold, equities, and USDJPY; SKEW ≥ 148 flags heavy institutional tail hedging.

## References

- ICE BofA MOVE Index Methodology
- CBOE SKEW Index Whitepaper (2011)
- CBOE Cross-Asset Volatility Indices (VXN, GVZ, OVX)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
