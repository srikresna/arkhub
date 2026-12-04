---
title: "COMEX Registered vs Eligible Stocks & EIA Weekly Energy Inventories"
description: "Physical commodity supply-tightness indicators pairing CME Group COMEX daily warehouse metal stocks (distinguishing Registered metal warranted for immediate futures delivery from Eligible metal meeting exchange specifications without active delivery warrants across Gold, Silver, and Copper) with US Energy Information Administration (EIA) weekly petroleum and natural gas storage balances."
sidebar:
  label: "comex_registered_eligible"
---

- **Term Key**: `comex_registered_eligible`
- **Domain**: `etf_flows`
- **Layer Stage**: `raw`

## Definition

Physical commodity supply-tightness indicators pairing CME Group COMEX daily warehouse metal stocks (distinguishing Registered metal warranted for immediate futures delivery from Eligible metal meeting exchange specifications without active delivery warrants across Gold, Silver, and Copper) with US Energy Information Administration (EIA) weekly petroleum and natural gas storage balances.

## Formula & Specification

$$
RegShare = Registered / (Registered + Eligible) \quad \cdot \quad Coverage = OI_{Front} / (Registered / ContractSize) \quad \cdot \quad \Delta Inv_{5Y} = Inv_{t} - Median_{5Y}(w)
$$

## Analytical Foundation

Under the theory of storage (Kaldor, 1939; Working, 1949; Gorton, Hayashi & Rouwenhorst, 2013), physical inventory levels govern convenience yields and futures curve backwardation. A falling COMEX Registered share or rising Open Interest-to-Registered coverage ratio flags physical delivery tightness even when total Eligible bullion appears ample, while EIA weekly inventory draws relative to 5-year seasonal medians directly reprice crude and refined product term structures.

## Market Impact

Persistent declines in COMEX Registered stocks alongside rising front-month delivery notices tighten metals basis and reinforce upside convexity in XAUUSD, XAGUSD, and HG1; unexpected EIA crude and Cushing draws relative to 5-year seasonal medians support WTI (CL1) and Brent (BZ1) backwardation.

## References

- CME Group COMEX Daily Metal Depository Stocks Reports (Gold, Silver, Copper)
- US Energy Information Administration (EIA), Weekly Petroleum Status Report & Natural Gas Storage Report
- Gorton, Hayashi & Rouwenhorst (2013), The Fundamentals of Commodity Futures Returns, Review of Finance 17(1)

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & Calibration](/models/impact-matrix/)
- **Related Glossary Terms**: [`etf_flows`](/glossary/etf_flows/) · [`etf_issuers_legend`](/glossary/etf_issuers_legend/) · [`sovereign_physical_flows`](/glossary/sovereign_physical_flows/) · [`ofac_shadow_fleet`](/glossary/ofac_shadow_fleet/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_etf)
