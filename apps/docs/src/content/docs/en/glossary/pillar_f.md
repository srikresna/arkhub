---
title: "Pillar F — Credit Distress, FCI & Vol Stress (15%)"
description: "Measures cross-cycle systemic financial stress over a 10-year window using Chicago Fed ANFCI (105 variables), NY Fed Corporate Market Distress Index (CMDI), and VIX/VIX3M volatility term structure."
sidebar:
  label: "pillar_f"
---

- **Glossary Key**: `pillar_f`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Measures cross-cycle systemic financial stress over a 10-year window using Chicago Fed ANFCI (105 variables), NY Fed Corporate Market Distress Index (CMDI), and VIX/VIX3M volatility term structure.

## Formula & Specification

```text
0.45·−z(ANFCI, 520w) + 0.35·−z(NYFED:CMDI, 520w) + 0.20·−z(VIX/VIX3M, 1260d)
```

## Analytical Foundation

FRED HY OAS is license-truncated to 3 years without a credit crisis, distorting stress calibration. Pillar F v2 replaces it with Chicago Fed ANFCI (Brave & Butters, 2011, 45%, 105 financial variables orthogonalized to macro growth to avoid double-counting Pillar D), NY Fed CMDI (Boyarchenko et al., 2024, 35%, primary+secondary bond market functioning since 2005 including GFC & COVID), and VIX/VIX3M term structure (20%) for acute hedging backwardation.

## Market Impact

Spiking ANFCI/CMDI or VIX/VIX3M > 1.0 (backwardation) is a hard RISK-OFF alarm: cut leverage, avoid catching falling knives, and expect wider gap risk.

## References

- Brave & Butters (2011, Chicago Fed Economic Perspectives; 2024 Chicago Fed Insights — ANFCI)
- Boyarchenko, Crump, Kovner & Shachar (2021; rev. Sept 2024, NY Fed Staff Report No. 957 — CMDI)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
