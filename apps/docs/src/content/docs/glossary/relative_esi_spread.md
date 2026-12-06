---
title: "Relative Economic Surprise Spread (22 Global Economies · 21 Spreads vs US)"
description: "Spread between the US Economic Surprise Index (standardized actual-minus-consensus surprises) and 21 global peer economies—spanning 22 economies in total (G8: US, EU, GB, JP, AU, CA, CH, NZ; Asia & EM: CN, ID, IN, KR, SG, BR, MX, ZA, TR; Europe: FR, IT, ES, SE, NO)—quantifying relative macro data momentum."
sidebar:
  label: "relative_esi_spread"
---

- **Term Key**: `relative_esi_spread`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Spread between the US Economic Surprise Index (standardized actual-minus-consensus surprises) and 21 global peer economies—spanning 22 economies in total (G8: US, EU, GB, JP, AU, CA, CH, NZ; Asia & EM: CN, ID, IN, KR, SG, BR, MX, ZA, TR; Europe: FR, IT, ES, SE, NO)—quantifying relative macro data momentum.

## Formula & Specification

$$
Rel\_ESI(US, X) = ESI:US - ESI:X \quad \cdot \quad ESI\_c = \Sigma  w_k \quad \cdot \quad ((Actual_k - Cons_k) / \sigma _k)
$$

## Analytical Foundation

FX pairs and sovereign rate differentials reprice on relative data surprises against consensus rather than absolute levels alone. Partitioning surprise statistics strictly by country across all 22 economies preserves clean comparability across all 21 relative spread series (ESI:US_MINUS_<CC>).

## Market Impact

Widening ESI:US − ESI:X supports DXY strength and weighs on foreign currency pairs via 2Y yield spread repricing; sharp narrowing often precedes USD reversals and G8/EM FX rotations.

## References

- Scotti (2016), Surprise and Uncertainty Indexes, Journal of Monetary Economics

## Related Models & Terms

- **Model Specification**: [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=events_calendar)
