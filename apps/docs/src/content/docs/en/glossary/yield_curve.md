---
title: "US Treasury Yield Curve (Full O/N to 30Y Spectrum)"
description: "Full US Treasury term structure from overnight/bills (EFFR, 1.5M, 3M) through belly and long end (2Y, 7Y, 10Y, 20Y, 30Y), decomposed into Real Yields (TIPS), Breakeven Inflation, and ACM Term Premia."
sidebar:
  label: "yield_curve"
---

- **Glossary Key**: `yield_curve`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Full US Treasury term structure from overnight/bills (EFFR, 1.5M, 3M) through belly and long end (2Y, 7Y, 10Y, 20Y, 30Y), decomposed into Real Yields (TIPS), Breakeven Inflation, and ACM Term Premia.

## Formula & Specification

```text
Nominal(t) ≈ Real_TIPS(t) + Breakeven(t) = Expected_Rate_Path(t) + ACM_Term_Premium(t)
```

## Analytical Foundation

Each curve segment encodes a distinct transmission channel: front-end (EFFR, 1.5M–3M, 2Y) prices 0–24m FOMC policy (Engstrom & Sharpe, 2019), the belly (5Y–10Y) anchors global discount rates for equities, mortgages, and gold, and the long end (20Y–30Y) prices fiscal supply and duration risk (Adrian–Crump–Moench, 2013). The engine weights 2Y & 10Y−3M in Pillar A and 10Y TIPS & ACM 10Y in Pillar B for highest cross-cycle signal power while exposing every tenor transparently.

## Market Impact

Bear steepening (10Y–30Y rising faster than 2Y) pressures duration, gold, and growth stocks; rapid post-inversion bull steepening often signals recession transition and aggressive dovish repricing.

## References

- Fisher (1930) Nominal-Real Decomposition
- Engstrom & Sharpe (2019, Financial Analysts Journal 75(4))
- Adrian, Crump & Moench (2013, JFE — NY Fed ACM Term Premia)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
