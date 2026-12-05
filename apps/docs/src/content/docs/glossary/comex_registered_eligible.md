---
title: "COMEX Registered vs Eligible Stocks & EIA Weekly Energy Inventories"
description: "Physical commodity supply-tightness indicators pairing CME Group COMEX daily warehouse metal stocks (distinguishing Registered metal warranted for immediate futures delivery from Eligible metal meeting exchange specifications without active delivery warrants across Gold, Silver, and Copper) with 6 live US Energy Information Administration (EIA API v2) weekly petroleum and natural gas storage series (reported in MBBL = thousand barrels for petroleum and BCF for natural gas)."
sidebar:
  label: "comex_registered_eligible"
---

- **Term Key**: `comex_registered_eligible`
- **Domain**: `futures_flow`
- **Layer Stage**: `raw`

## Definition

Physical commodity supply-tightness indicators pairing CME Group COMEX daily warehouse metal stocks (distinguishing Registered metal warranted for immediate futures delivery from Eligible metal meeting exchange specifications without active delivery warrants across Gold, Silver, and Copper) with 6 live US Energy Information Administration (EIA API v2) weekly petroleum and natural gas storage series (reported in MBBL = thousand barrels for petroleum and BCF for natural gas).

## Formula & Specification

$$
RegShare = Registered / (Registered + Eligible) \quad \cdot \quad Total = Registered + Eligible \quad \cdot \quad \Delta Inv_{WoW} = Inv_{t} - Inv_{t-1} (1 MBBL = 1000 bbl)
$$

## Analytical Foundation

Under the theory of storage (Kaldor, 1939; Working, 1949; Gorton, Hayashi & Rouwenhorst, 2013), physical inventory levels govern convenience yields and futures curve backwardation. A falling COMEX Registered share flags physical delivery tightness even when total Eligible bullion appears ample, while weekly EIA week-over-week draws and builds across commercial crude, Cushing, gasoline, distillates, Strategic Petroleum Reserve (SPR, WCSSTUS1), and natural gas directly reprice energy term structures.

## Market Impact

Persistent declines in COMEX Registered stocks tighten metals basis and reinforce upside convexity in XAUUSD, XAGUSD, and HG1; weekly EIA commercial crude and Cushing draws (negative WoW = oil-bullish) support WTI (CL1) and Brent (BZ1) backwardation.

## References

- CME Group COMEX Daily Metal Depository Stocks Reports (Gold, Silver, Copper)
- US Energy Information Administration (EIA API v2), Weekly Petroleum Status Report & Natural Gas Storage Report
- Gorton, Hayashi & Rouwenhorst (2013), The Fundamentals of Commodity Futures Returns, Review of Finance 17(1)

## Related Models & Terms

- **Model Specification**: [Physical Commodities & Energy Desk](/desks/physical-commodities/)
- **Related Glossary Terms**: [`futures_flow`](/glossary/futures_flow/) · [`cvol_surface`](/glossary/cvol_surface/) · [`cme_options_walls`](/glossary/cme_options_walls/) · [`cme_rnsk_basis_momentum`](/glossary/cme_rnsk_basis_momentum/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_commodities)
