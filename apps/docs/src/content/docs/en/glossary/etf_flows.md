---
title: "ETF Net Flows (Spot BTC, ETH, GLD, SLV)"
description: "Daily net institutional creation/redemption cash flows across spot ETFs (BlackRock IBIT, Fidelity FBTC, ARK 21Shares ARKB, Bitwise BITB, VanEck HODL, GLD, SLV)."
sidebar:
  label: "etf_flows"
---

- **Glossary Key**: `etf_flows`
- **Domain**: `etf_flows`
- **Layer Stage**: `local`

## Definition

Daily net institutional creation/redemption cash flows across spot ETFs (BlackRock IBIT, Fidelity FBTC, ARK 21Shares ARKB, Bitwise BITB, VanEck HODL, GLD, SLV).

## Formula & Specification

```text
Flow_5d = Σ_{t=0..4} NetFlow_USD(t)
```

## Analytical Foundation

Spot ETFs require direct physical/spot creation or redemption by Authorized Participants. Rolling 5-day sums filter single-day noise and capture structural wealth-management demand.

## Market Impact

Persistent 5-day inflows anchor medium-term uptrends; consecutive outflows deepen drawdowns.

## References

- Authorized Participant Primary-Market Creation/Redemption Mechanics

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
