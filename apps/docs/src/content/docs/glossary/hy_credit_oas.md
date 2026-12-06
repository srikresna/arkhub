---
title: "High-Yield Credit OAS (FRED:BAMLH0A0HYM2)"
description: "ICE BofA US High-Yield Option-Adjusted Spread (%) measuring the extra yield investors demand over duration-matched US Treasuries to hold sub-investment-grade corporate debt."
sidebar:
  label: "hy_credit_oas"
---

- **Term Key**: `hy_credit_oas`
- **Domain**: `macro`
- **Layer Stage**: `raw`

## Definition

ICE BofA US High-Yield Option-Adjusted Spread (%) measuring the extra yield investors demand over duration-matched US Treasuries to hold sub-investment-grade corporate debt.

## Formula & Specification

$$
HY\_OAS = Yield\_HY\_Index - Treasury\_Spot\_Curve - Call\_Option\_Value
$$

## Analytical Foundation

HY OAS is a high-sensitivity gauge of corporate default risk and private credit conditions. Because ICE BofA's FRED license truncates public history to ~3 years without a true credit crisis (policy D-032), HY OAS is displayed transparently for daily monitoring while Pillar F v2 scores systemic stress on 10-year Chicago Fed ANFCI + NY Fed CMDI (since 2005) + VIX/VIX3M.

## Market Impact

Tight spreads (< 3.5%) reflect healthy credit appetite; rapid widening (+50–100 bp) frequently leads equity/crypto drawdowns and calls for lower leverage.

## References

- ICE BofA US High Yield Index OAS Methodology (FRED:BAMLH0A0HYM2)
- Gilchrist & Zakrajšek (2012, American Economic Review: Credit Spreads and Business Cycle Fluctuations)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
