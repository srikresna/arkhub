---
title: "Private Bank Credit & Lending Standards (SLOOS & H.8)"
description: "Tracks net percentage of US banks tightening C&I lending standards (SLOOS DRTSCILM) alongside year-over-year growth in total commercial bank credit and loans (Fed H.8)."
sidebar:
  label: "bank_credit_sloos"
---

- **Term Key**: `bank_credit_sloos`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Tracks net percentage of US banks tightening C&I lending standards (SLOOS DRTSCILM) alongside year-over-year growth in total commercial bank credit and loans (Fed H.8).

## Formula & Specification

$$
SLOOS = \%Tightening - \%Easing \quad \cdot \quad H.8 YoY = (TOTBKCR_t / TOTBKCR_{t-52w} - 1) \times  100\%
$$

## Analytical Foundation

Lown & Morgan (2006, JMCB) proved SLOOS bank tightening leads real loan contraction, HY credit spread widening, and US recessions by 2–4 quarters.

## Market Impact

SLOOS tightening above +20% with slowing H.8 loan growth pressures cyclicals and HY credit; easing standards support expansion.

## References

- Lown & Morgan (2006, Journal of Money, Credit and Banking: The Credit Cycle and the Business Cycle)
- Federal Reserve H.8 Assets and Liabilities of Commercial Banks

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
