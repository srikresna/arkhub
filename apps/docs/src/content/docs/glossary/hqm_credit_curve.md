---
title: "US Treasury High Quality Market (HQM) Corporate Bond Curve (1984–Present)"
description: "Official US Treasury High Quality Market (HQM) corporate bond par yield curve (AAA, AA, A rated) across 2Y to 30Y maturities since 1984, paired with its 10Y spread over US Treasuries (DGS10)."
sidebar:
  label: "hqm_credit_curve"
---

- **Term Key**: `hqm_credit_curve`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Official US Treasury High Quality Market (HQM) corporate bond par yield curve (AAA, AA, A rated) across 2Y to 30Y maturities since 1984, paired with its 10Y spread over US Treasuries (DGS10).

## Formula & Specification

$$
HQM\_10Y\_Spread (bp) = (HQM\_PAR\_10Y - DGS10) \times  100 \quad \cdot \quad z\_60d = zscore(HQM\_10Y\_Spread)
$$

## Analytical Foundation

Published by the US Department of the Treasury for pension liability discounting using top-tier AAA/AA/A corporate bond pricing since 1984, the HQM curve provides a 40+ year uninterrupted corporate credit benchmark free from short-window license truncation.

## Market Impact

Widening HQM 10Y−DGS10 spreads signal rising investment-grade funding costs and tighter financial conditions; compression supports equity multiples and corporate issuance.

## References

- US Department of the Treasury High Quality Market (HQM) Corporate Bond Yield Curve Methodology
- Girola (2005, US Treasury Office of Economic Policy: The Treasury Corporate Bond Yield Curve)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=risk_credit)
