---
title: "OFAC Sanctioned Shadow Fleet (Tanker Count & Gross Tonnage)"
description: "Official tracking of vessels and crude/product tankers designated on the US Treasury OFAC SDN sanctions list, measuring total sanctioned vessels, tanker counts, gross tonnage (million GT), 4-week additions, and breakdowns by sanctions program and flag state."
sidebar:
  label: "ofac_shadow_fleet"
---

- **Term Key**: `ofac_shadow_fleet`
- **Domain**: `etf_flows`
- **Layer Stage**: `local`

## Definition

Official tracking of vessels and crude/product tankers designated on the US Treasury OFAC SDN sanctions list, measuring total sanctioned vessels, tanker counts, gross tonnage (million GT), 4-week additions, and breakdowns by sanctions program and flag state.

## Formula & Specification

$$
\Delta Vessels\_4w = Total\_Vessels_t - Total\_Vessels_{t-28d} \quad \cdot \quad Tanker\_GT\_M = \Sigma (GrossTonnage\_Tankers) / 10^6
$$

## Analytical Foundation

OFAC SDN designations targeting crude and product tankers (Iran, Russia, Venezuela programs) remove compliant shipping capacity from global trade, lengthen voyage distances, raise freight rates, and widen physical energy supply risk premia.

## Market Impact

Sharp 4-week jumps in sanctioned tankers and gross tonnage tighten physical oil shipping logistics and support bullish supply-risk premia in CL1 and BZ1.

## References

- US Department of the Treasury Office of Foreign Assets Control (OFAC) SDN Vessel Designations

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`etf_flows`](/glossary/etf_flows/) · [`etf_issuers_legend`](/glossary/etf_issuers_legend/) · [`sovereign_physical_flows`](/glossary/sovereign_physical_flows/) · [`f13_etf_crowding`](/glossary/f13_etf_crowding/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_etf)
