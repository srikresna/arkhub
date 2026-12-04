---
title: "NY Fed Primary Dealer UST Capacity & Settlement Fails"
description: "Weekly Federal Reserve Bank of New York FR 2004 telemetry tracking Primary Dealer net outright US Treasury positions (coupons, bills, TIPS, and FRNs), gross Treasury financing volumes, and Treasury delivery settlement fails to diagnose broker-dealer intermediation bottlenecks under Supplementary Leverage Ratio (SLR) balance-sheet constraints."
sidebar:
  label: "primary_dealer_capacity"
---

- **Term Key**: `primary_dealer_capacity`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Weekly Federal Reserve Bank of New York FR 2004 telemetry tracking Primary Dealer net outright US Treasury positions (coupons, bills, TIPS, and FRNs), gross Treasury financing volumes, and Treasury delivery settlement fails to diagnose broker-dealer intermediation bottlenecks under Supplementary Leverage Ratio (SLR) balance-sheet constraints.

## Formula & Specification

$$
z_{Dealer} = (NetUST_{t} - \mu _{156w}) / \sigma _{156w} \quad \cdot \quad FailsRatio = Fails_{UST} / (Financing_{UST} + \varepsilon)
$$

## Analytical Foundation

Under post-2008 leverage constraints (Duffie, 2020; He, Nagel & Song, 2022), primary dealers warehouse Treasury issuance surges on constrained balance sheets before distributing duration to end-investors. Elevated net coupon inventories paired with rising settlement fails signal collateral scarcity or balance-sheet congestion impairing Treasury market depth.

## Market Impact

Simultaneous dealer inventory saturation (z > +1.5σ) and surging Treasury settlement fails increase auction tail risk, widen swap spreads, lift MOVE bond volatility, and tighten financial conditions across risk assets.

## References

- Federal Reserve Bank of New York, FR 2004 Primary Dealer Statistics
- Duffie (2020), Still the World's Safe Haven? Redesigning the US Treasury Market After the COVID-19 Crisis, Brookings Hutchins Center
- He, Nagel & Song (2022), Treasury Inconvenience Yields During the COVID-19 Crisis, Journal of Financial Economics 143(1)

## Related Models & Terms

- **Model Specification**: [Layers 1B & 2B: Daily Pulse & Shapley R²](/models/daily-pulse-shapley/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_fiscal)
