---
title: "US EIA Weekly Energy Inventories, 5Y Seasonal Band & Cushing OK"
description: "Official weekly physical energy storage telemetry from the US Energy Information Administration (EIA API v2) covering commercial crude (WCESTUS1), the WTI Cushing Oklahoma delivery hub (W_EPC0_SAX_YCUOK_MBBL), Strategic Petroleum Reserve SPR (WCSSTUS1), gasoline (WGTSTUS1), distillates (WDISTUS1), and natural gas (NW2_EPG0_SWO_R48_BCF) with week-over-week changes, 5-year seasonal Z-scores, and 5-year seasonal percentiles."
sidebar:
  label: "eia_weekly_inventory"
---

- **Term Key**: `eia_weekly_inventory`
- **Domain**: `commodities`
- **Layer Stage**: `local`

## Definition

Official weekly physical energy storage telemetry from the US Energy Information Administration (EIA API v2) covering commercial crude (WCESTUS1), the WTI Cushing Oklahoma delivery hub (W_EPC0_SAX_YCUOK_MBBL), Strategic Petroleum Reserve SPR (WCSSTUS1), gasoline (WGTSTUS1), distillates (WDISTUS1), and natural gas (NW2_EPG0_SWO_R48_BCF) with week-over-week changes, 5-year seasonal Z-scores, and 5-year seasonal percentiles.

## Formula & Specification

$$
z_{5Y}(w) = (Stock_t - \mu _{5Y,w}) / \sigma _{5Y,w} \quad \cdot \quad Pctile_{5Y}(w) \in  [0, 100] \quad \cdot \quad Draw (WoW < 0) ⇒ Tightness
$$

## Analytical Foundation

Under the theory of storage (Working, 1949; Gorton, Hayashi & Rouwenhorst, 2013), physical stocks at the WTI Cushing delivery hub and US commercial tanks directly govern convenience yields and energy futures backwardation or contango. Benchmarking against the prior 5 years of same-week seasonal readings removes refinery turnaround and driving-season seasonality to isolate genuine supply shocks.

## Market Impact

Large inventory draws (negative WoW), Cushing stocks nearing operational tank bottoms (≤ 22M bbl), or 5Y seasonal Z ≤ −2.0σ reinforce backwardation and upside in WTI (CL1)/Brent (BZ1); persistent builds weigh on energy prices.

## References

- US Energy Information Administration (EIA API v2), Weekly Petroleum Status Report & Weekly Natural Gas Storage Report
- Gorton, Hayashi & Rouwenhorst (2013), The Fundamentals of Commodity Futures Returns, Review of Finance 17(1)

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=overview)
