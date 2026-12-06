---
title: "Extended Equity Breadth (S&P 500 vs Nasdaq-100 · >50/200 DMA · 52W H/L)"
description: "Compares internal market participation between S&P 500 and Nasdaq-100: percentage of constituents above 50-day and 200-day moving averages, 52-week highs/lows, Top-10 market-cap share, and consolidated US exchange breadth."
sidebar:
  label: "ndx100_breadth"
---

- **Term Key**: `ndx100_breadth`
- **Domain**: `finra`
- **Layer Stage**: `local`

## Definition

Compares internal market participation between S&P 500 and Nasdaq-100: percentage of constituents above 50-day and 200-day moving averages, 52-week highs/lows, Top-10 market-cap share, and consolidated US exchange breadth.

## Formula & Specification

$$
Spread\_SPX\_NDX = \%Above200DMA(SP500) - \%Above200DMA(NDX100) \quad \cdot \quad Net\_HL = New\_52W\_Highs - New\_52W\_Lows
$$

## Analytical Foundation

Multi-horizon participation (>50 DMA for tactical momentum, >200 DMA for structural regime health, and 52-week Highs/Lows for trend expansion) distinguishes broad bull markets from fragile mega-cap-only advances.

## Market Impact

Readings above 60% over the 200 DMA with positive net 52W highs sustain ES1/NQ1 trends; negative divergence between NDX100 leadership and broad S&P 500 breadth signals rotation or short-term pullback risk.

## References

- Zweig (1986) Winning on Wall Street: Market Breadth & Participation Indicators
- Nasdaq-100 & S&P 500 Constituent Market Breadth Analytics

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`finra_short`](/glossary/finra_short/) · [`sector_rotation_pe`](/glossary/sector_rotation_pe/) · [`constituent_dix`](/glossary/constituent_dix/) · [`buyback_blackout`](/glossary/buyback_blackout/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_equity)
