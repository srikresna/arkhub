---
title: "ETF Net Flows (Spot BTC, ETH, GLD, SLV)"
description: "Daily net institutional creation/redemption cash flows across spot ETFs (BlackRock IBIT, Fidelity FBTC, ARK 21Shares ARKB, Bitwise BITB, VanEck HODL, GLD, SLV)."
sidebar:
  label: "etf_flows"
---

- **Term Key**: `etf_flows`
- **Domain**: `etf_flows`
- **Layer Stage**: `local`

## Definition

Daily net institutional creation/redemption cash flows across spot ETFs (BlackRock IBIT, Fidelity FBTC, ARK 21Shares ARKB, Bitwise BITB, VanEck HODL, GLD, SLV).

## Formula & Specification

$$
Flow\_5d = \Sigma _{t=0..4} NetFlow\_USD(t)
$$

## Analytical Foundation

Spot ETFs require direct physical/spot creation or redemption by Authorized Participants. Rolling 5-day sums filter single-day noise and capture structural wealth-management demand.

## Market Impact

Persistent 5-day inflows anchor medium-term uptrends; consecutive outflows deepen drawdowns.

## References

- Authorized Participant Primary-Market Creation/Redemption Mechanics

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`etf_issuers_legend`](/glossary/etf_issuers_legend/) · [`sovereign_physical_flows`](/glossary/sovereign_physical_flows/) · [`ofac_shadow_fleet`](/glossary/ofac_shadow_fleet/) · [`f13_etf_crowding`](/glossary/f13_etf_crowding/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_etf)
