---
title: "Pillar D: Broad Economic Growth & Labor (15%)"
description: "Broad US real-economy composite combining the 85-indicator Chicago Fed CFNAI (3M avg), the real-time Sahm Rule recession indicator, and weekly jobless claims (ICSA/CCSA)."
sidebar:
  label: "pillar_d"
---

- **Term Key**: `pillar_d`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Broad US real-economy composite combining the 85-indicator Chicago Fed CFNAI (3M avg), the real-time Sahm Rule recession indicator, and weekly jobless claims (ICSA/CCSA).

## Formula & Specification

$$
0.45\cdot z(CFNAIMA3, 60m) + 0.20\cdot -z(SAHMREALTIME, 60m) + 0.20\cdot -z(ICSA, 260w) + 0.15\cdot -z(CCSA, 260w)
$$

## Analytical Foundation

Jobless claims alone miss industrial and consumption turns. Chicago Fed CFNAI-MA3 (Stock & Watson dynamic factor model, 45%) aggregates 85 indicators across production, employment, consumption/housing, and orders/inventories. The Sahm Rule (Sahm, 2019, 20%) catches recession onset in real time ahead of lagged NBER dating, while weekly ICSA/CCSA (35%) provide high-frequency updates.

## Market Impact

Positive CFNAI and dormant Sahm readings support earnings, equities, copper, and crude oil; Sahm ≥ 0.50 or CFNAI < −0.70 signals cyclical contraction.

## References

- Stock & Watson (1999) / Chicago Fed National Activity Index (CFNAI, 85 indicators)
- Claudia Sahm (2019, Brookings Hamilton Project: Sahm Rule)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
