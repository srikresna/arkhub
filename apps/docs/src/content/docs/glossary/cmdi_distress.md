---
title: "NY Fed Corporate Market Distress Index (CMDI)"
description: "Comprehensive US corporate bond market functioning index (0 to 1 scale) integrating primary-market issuance and secondary-market spreads, liquidity, and pricing dislocations across headline Market, Investment Grade (IG), and High Yield (HY)."
sidebar:
  label: "cmdi_distress"
---

- **Term Key**: `cmdi_distress`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Comprehensive US corporate bond market functioning index (0 to 1 scale) integrating primary-market issuance and secondary-market spreads, liquidity, and pricing dislocations across headline Market, Investment Grade (IG), and High Yield (HY).

## Formula & Specification

$$
CMDI \in  [0, 1] \quad \cdot \quad Pillar F: 35\% \times  -z(EODHD:CMDI, 520w / 10y)
$$

## Analytical Foundation

Unlike license-truncated 3-year FRED HY OAS, NY Fed CMDI (Boyarchenko et al., Staff Report 957, rev. 2024) spans back to 2005 including GFC and COVID. It captures primary-market issuance freezes before secondary spreads blow out, anchoring 35% of Pillar F on a 10-year z-score window.

## Market Impact

Low CMDI (< 0.25) confirms healthy corporate funding pipelines; surges above 0.40–0.50 signal systemic credit dislocation and cross-asset RISK-OFF deleveraging.

## References

- Boyarchenko, Crump, Kovner & Shachar (2021; rev. Sept 2024, NY Fed Staff Report No. 957)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
