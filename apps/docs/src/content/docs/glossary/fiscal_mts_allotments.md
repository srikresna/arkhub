---
title: "Monthly Treasury Statement (MTS) & Auction Investor Allotments"
description: "US Treasury FiscalData fiscal-pulse monitoring combining Monthly Treasury Statement (MTS) federal receipts, outlays, cumulative budget deficit, and net interest expense with Treasury Auction Investor Class Allotments separating Foreign & International (Indirect), Domestic Investment Funds (Direct), and Primary Dealer absorption across 10Y and 30Y benchmark auctions."
sidebar:
  label: "fiscal_mts_allotments"
---

- **Term Key**: `fiscal_mts_allotments`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

US Treasury FiscalData fiscal-pulse monitoring combining Monthly Treasury Statement (MTS) federal receipts, outlays, cumulative budget deficit, and net interest expense with Treasury Auction Investor Class Allotments separating Foreign & International (Indirect), Domestic Investment Funds (Direct), and Primary Dealer absorption across 10Y and 30Y benchmark auctions.

## Formula & Specification

$$
Deficit_{12M} = \Sigma _{m=t-11}^{t} (Receipts_{m} - Outlays_{m}) \quad \cdot \quad Share_{Indirect} + Share_{Direct} + Share_{Dealer} = 100\%
$$

## Analytical Foundation

Federal budget deficits govern the structural pace of net marketable Treasury supply, while auction investor allotments reveal marginal end-user demand absorption at prevailing yields (Fleming, 2007). Rising Primary Dealer takedown shares alongside declining Indirect participation signal demand fatigue requiring higher term premia to clear duration supply.

## Market Impact

Expanding 12-month fiscal deficits paired with weak Indirect allotments and elevated Dealer takedown steepen the 2s10s/10s30s yield curve via higher ACM term premia, creating headwinds for long-duration equities and supporting fiscal-hedging demand for gold.

## References

- US Department of the Treasury FiscalData, Monthly Treasury Statement (MTS) & Auction Investor Class Allotments
- Fleming (2007), Who Buys Treasury Securities at Auction?, Federal Reserve Bank of New York Current Issues 13(1)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_fiscal)
