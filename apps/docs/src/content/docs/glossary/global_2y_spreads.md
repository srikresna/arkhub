---
title: "Global 2Y Sovereign Yield Differentials (US–DE · US–JP · US–UK)"
description: "Two-year sovereign yield spreads comparing US Treasuries (DGS2) against Euro Area AAA/Bund (ECB), Japan JGB (MOF), and UK Gilt (BoE): the primary macro driver of G10 FX pairs."
sidebar:
  label: "global_2y_spreads"
---

- **Term Key**: `global_2y_spreads`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Two-year sovereign yield spreads comparing US Treasuries (DGS2) against Euro Area AAA/Bund (ECB), Japan JGB (MOF), and UK Gilt (BoE): the primary macro driver of G10 FX pairs.

## Formula & Specification

$$
Spread\_2Y (bp) = (US\_2Y - Foreign\_2Y) \times  100 \quad \cdot \quad \Delta 20d\_bp captures central-bank policy repricing
$$

## Analytical Foundation

Two-year sovereign yields price 8–16 central bank meetings ahead. Across institutional FX desks, 2Y yield differential shifts (US−DE, US−JP, US−UK) exhibit the tightest empirical co-movement with G10 currency trends.

## Market Impact

Widening US−DE 2Y pressures EURUSD; widening US−JP 2Y lifts USDJPY; narrowing spreads weigh on the US Dollar.

## References

- Clarida & Waldman (2008) Exchange Rates & Policy Expectations
- ECB Yield Curve, Japan MOF JGB & Bank of England GLC Official Curves

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
