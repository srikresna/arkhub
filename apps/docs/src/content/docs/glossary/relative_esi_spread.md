---
title: "Relative Economic Surprise Spread (ESI_US − ESI_G7/CN)"
description: "Spread between the US Economic Surprise Index (standardized actual-minus-consensus surprises) and major peer economies (EU, JP, GB, AU, CN, CA, CH), quantifying relative macro data momentum."
sidebar:
  label: "relative_esi_spread"
---

- **Term Key**: `relative_esi_spread`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Spread between the US Economic Surprise Index (standardized actual-minus-consensus surprises) and major peer economies (EU, JP, GB, AU, CN, CA, CH), quantifying relative macro data momentum.

## Formula & Specification

$$
Rel\_ESI(US, X) = ESI\_US - ESI\_X \quad \cdot \quad ESI\_c = \Sigma  w_k \quad \cdot \quad ((Actual_k - Cons_k) / \sigma _k)
$$

## Analytical Foundation

FX pairs and sovereign rate differentials reprice on relative data surprises against consensus rather than absolute levels alone. Partitioning surprise statistics strictly by country preserves clean cross-country comparability.

## Market Impact

Widening ESI_US − ESI_EU supports DXY strength and weighs on EURUSD via 2Y yield spread repricing; sharp narrowing often precedes USD reversals.

## References

- Scotti (2016), Surprise and Uncertainty Indexes, Journal of Monetary Economics

## Related Models & Terms

- **Model Specification**: [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=events_calendar)
