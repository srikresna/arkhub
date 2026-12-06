---
title: "Federal Reserve Excess Bond Premium (EBP · Gilchrist–Zakrajšek)"
description: "Pure risk-appetite component of US corporate bond spreads after stripping out expected default risk, paired with its implied 12-month recession probability published by the Federal Reserve Board since 1973."
sidebar:
  label: "fed_ebp"
---

- **Term Key**: `fed_ebp`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Pure risk-appetite component of US corporate bond spreads after stripping out expected default risk, paired with its implied 12-month recession probability published by the Federal Reserve Board since 1973.

## Formula & Specification

$$
GZ\_Spread = Expected\_Default\_Risk + EBP \quad \cdot \quad Recession Warning: EBP \ge  +0.50 pp
$$

## Analytical Foundation

Gilchrist & Zakrajšek (2012, AER) demonstrated that EBP isolates financial intermediary risk-bearing capacity and outperforms raw credit spreads and term spreads in forecasting US recessions 12 months ahead, with uninterrupted history back to 1973.

## Market Impact

EBP surging above +0.50 pp is a high-conviction credit contraction and risk-off alarm; negative EBP reflects ample credit risk appetite.

## References

- Gilchrist & Zakrajšek (2012, American Economic Review 102(4): Credit Spreads and Business Cycle Fluctuations)
- Favara et al. (2016, Federal Reserve FEDS Notes: Recession Risk and the Excess Bond Premium)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
