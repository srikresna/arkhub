---
title: "S&P 500 Constituent Equity Breadth (A/D & EW vs CW)"
description: "Measures how broadly S&P 500 constituents participate in an index move, comparing equal-weight returns against mega-cap-dominated cap-weight returns."
sidebar:
  label: "equity_breadth"
---

- **Glossary Key**: `equity_breadth`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Measures how broadly S&P 500 constituents participate in an index move, comparing equal-weight returns against mega-cap-dominated cap-weight returns.

## Formula & Specification

```text
%Adv = Advances / (Advances + Declines + Unchanged) · Spread_EW_CW = (Return_EW − Return_CW) × 10,000 bp
```

## Analytical Foundation

Cap-weighted indices can advance even while most constituents decline due to top-10 concentration. Negative breadth divergences between rising cap-weight indices and narrowing equal-weight participation historically precede fragile drawdowns.

## Market Impact

Broad rallies confirm durable ES1/NQ1/YM1 trends; narrow mega-cap leadership warns of air-pocket pullbacks.

## References

- Zweig (1986) Market Breadth Thrust
- S&P Dow Jones Indices Concentration & Equal-Weight Research

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
