---
title: "Pillar E: Net Liquidity & Reserve Impulse (15%)"
description: "Tracks 13-week dollar liquidity impulse via Fed Net Liquidity (WALCL − TGA − ON RRP) alongside actual commercial bank reserve balances (WRESBAL)."
sidebar:
  label: "pillar_e"
---

- **Term Key**: `pillar_e`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Tracks 13-week dollar liquidity impulse via Fed Net Liquidity (WALCL − TGA − ON RRP) alongside actual commercial bank reserve balances (WRESBAL).

## Formula & Specification

$$
0.60\cdot z(\Delta 13w(WALCL - TGA - RRP\times 1000), 260w) + 0.40\cdot z(\Delta 13w(WRESBAL), 260w)
$$

## Analytical Foundation

Gross Fed assets (WALCL) miss dollar-for-dollar liquidity drains from Treasury General Account (TGA) rebuilds and ON RRP take-up. Federal Reserve research by Lopez-Salido & Vissing-Jorgensen (2023/2025) demonstrates that bank reserve supply (WRESBAL) and TGA swings govern reserve scarcity and funding-rate spikes. A 13-week (1-quarter) flow horizon smooths tax-date noise.

## Market Impact

Positive Net Liquidity and Reserve impulses fuel BTC, ETH, and high-beta equities; sustained drains (QT + TGA rebuilds) cap risk-asset upside.

## References

- Lopez-Salido & Vissing-Jorgensen (2023/2025, Federal Reserve Board / NBER, SSRN 4371999)
- Vissing-Jorgensen (2025, FRBSF: Fluctuations in the Treasury General Account)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
