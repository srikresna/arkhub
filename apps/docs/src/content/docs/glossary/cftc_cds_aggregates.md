---
title: "CFTC Corporate Credit Default Swap (CDS) Notional Aggregates (HY & IG)"
description: "Weekly gross and net notional exposure ($B) across High Yield (CDX HY) and Investment Grade (CDX IG) corporate Credit Default Swaps plus top referenced entities from the official CFTC Swaps Report."
sidebar:
  label: "cftc_cds_aggregates"
---

- **Term Key**: `cftc_cds_aggregates`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Weekly gross and net notional exposure ($B) across High Yield (CDX HY) and Investment Grade (CDX IG) corporate Credit Default Swaps plus top referenced entities from the official CFTC Swaps Report.

## Formula & Specification

$$
Total\_Gross\_CDS (\$B) = HY\_Gross\_Notional + IG\_Gross\_Notional \quad \cdot \quad Net\_Risk\_Ratio = Total\_Net / Total\_Gross
$$

## Analytical Foundation

Unlike cash corporate bonds whose secondary liquidity can freeze during stress, CDX IG and HY index swaps serve as the primary institutional vehicle for rapid credit hedging. Tracking CFTC gross and net CDS notional quantifies aggregate default-protection demand and sector-level credit concentration.

## Market Impact

Surging HY CDS gross and net notional signals elevated institutional default hedging, warning of downside pressure across cyclical equities and high-yield credit.

## References

- CFTC Weekly Swaps Report Credit Default Swaps Methodology
- Oehmke & Zawadowski (2017, Review of Financial Studies: The Anatomy of the CDS Market)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=risk_credit)
