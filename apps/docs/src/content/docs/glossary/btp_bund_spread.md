---
title: "Eurozone Sovereign Risk Spreads (BTP−Bund & OAT−Bund 10Y)"
description: "Ten-year yield differential of Italian BTP and French OAT sovereign bonds over German Bunds in basis points, serving as the primary barometer of Eurozone fiscal fragmentation risk."
sidebar:
  label: "btp_bund_spread"
---

- **Term Key**: `btp_bund_spread`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Ten-year yield differential of Italian BTP and French OAT sovereign bonds over German Bunds in basis points, serving as the primary barometer of Eurozone fiscal fragmentation risk.

## Formula & Specification

$$
BTP\_Bund\_10Y (bp) = (IT\_10Y - DE\_10Y) \times  100 \quad \cdot \quad OAT\_Bund\_10Y (bp) = (FR\_10Y - DE\_10Y) \times  100
$$

## Analytical Foundation

Because Eurozone sovereigns share a common currency without unified fiscal debt issuance, fiscal stress prices directly into BTP−Bund and OAT−Bund spreads. Under ECB fragmentation monitoring (Transmission Protection Instrument), rapid 60-day z-score widening above +1.5σ to +2σ flags European sovereign stress ahead of bank-equity and EURUSD spillovers.

## Market Impact

Sharp BTP−Bund or OAT−Bund widening pressures EURUSD, European financials, and global risk appetite while bidding safe-haven USD, CHF, and gold.

## References

- European Central Bank (ECB) Transmission Protection Instrument (TPI) Framework
- De Santis (2012, ECB Working Paper No. 1419: The Euro Area Sovereign Debt Crisis)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_rates)
