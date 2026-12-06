---
title: "Cross-Asset 30-ETF Flow Tracker, Top-10 Concentration & SLV Shadow Calibration"
description: "Monitors AUM, NAV, daily and 5-day creation/redemption flows across 30 major cross-asset ETFs, Top-10 constituent weight concentration in SPY and QQQ, and the 14-day SLV shadow calibration benchmark."
sidebar:
  label: "etf_concentration_flows"
---

- **Term Key**: `etf_concentration_flows`
- **Domain**: `etf_flows`
- **Layer Stage**: `local`

## Definition

Monitors AUM, NAV, daily and 5-day creation/redemption flows across 30 major cross-asset ETFs, Top-10 constituent weight concentration in SPY and QQQ, and the 14-day SLV shadow calibration benchmark.

## Formula & Specification

$$
Flow\_1d\_USD \approx  \Delta Shares\_Outstanding \times  NAV \quad \cdot \quad Top10\_Share = \Sigma _{i=1..10} Weight_i(\%)
$$

## Analytical Foundation

Primary-market share creation and redemption multiplied by NAV quantifies institutional capital allocation across equities, Treasuries, credit, commodities, and crypto. Tracking SPY/QQQ Top-10 weights measures mega-cap index concentration risk, while the 14-day SLV shadow window validates flow divergence against physical trust benchmarks before full promotion.

## Market Impact

Broad 5-day inflows across equity, credit, and metals ETFs reinforce risk-on momentum; elevated Top-10 concentration amplifies ES1/NQ1 sensitivity to mega-cap earnings shocks.

## References

- ICI & SEC ETF Primary-Market Creation/Redemption Reporting Standards
- S&P 500 & Nasdaq-100 Index Concentration Analytics

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`etf_flows`](/glossary/etf_flows/) · [`etf_issuers_legend`](/glossary/etf_issuers_legend/) · [`sovereign_physical_flows`](/glossary/sovereign_physical_flows/) · [`ofac_shadow_fleet`](/glossary/ofac_shadow_fleet/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_etf)
