---
title: "Sahm Rule Recession Trigger (< 0.50 pp)"
description: "Real-time US recession onset gauge triggered when the 3-month moving average of the U-3 unemployment rate rises at least 0.50 percentage points above its lowest 3-month average in the prior 12 months."
sidebar:
  label: "sahm_rule"
---

- **Term Key**: `sahm_rule`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Real-time US recession onset gauge triggered when the 3-month moving average of the U-3 unemployment rate rises at least 0.50 percentage points above its lowest 3-month average in the prior 12 months.

## Formula & Specification

$$
SAHM_t = MA3(UNRATE)_t - min_{k=1..12}(MA3(UNRATE)_{t-k}) \quad \cdot \quad Trigger \ge  0.50 pp
$$

## Analytical Foundation

Created by Claudia Sahm (2019, Brookings Hamilton Project) to solve NBER's 6–18 month recession-dating lag. Because labor-market deteriorations become self-reinforcing once unemployment rises 0.50 pp above its 12-month trough, Pillar D assigns it a 20% weight plus an explicit RECESSION_WARN state override.

## Market Impact

Readings below 0.30 confirm labor resilience; approaches toward 0.40–0.50 trigger defensive rotations out of cyclicals/high-beta into sovereign duration and hedges.

## References

- Claudia Sahm (2019, Brookings Hamilton Project: Direct Stimulus Payments to Individuals)
- FRED Real-Time Sahm Rule Recession Indicator (SAHMREALTIME)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
