---
title: "US Money-Market Plumbing & Funding Spreads"
description: "Monitors overnight liquidity friction at the core of the US financial system via reference-rate spreads (SOFR−IORB, EFFR−SOFR, OBFR−EFFR, TGCR−BGCR), Commercial Paper outstanding, Discount Window Primary Credit Rate (DPCREDIT ceiling), and NY Fed Standing Repo Facility (SRF) take-up."
sidebar:
  label: "money_market_plumbing"
---

- **Term Key**: `money_market_plumbing`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Monitors overnight liquidity friction at the core of the US financial system via reference-rate spreads (SOFR−IORB, EFFR−SOFR, OBFR−EFFR, TGCR−BGCR), Commercial Paper outstanding, Discount Window Primary Credit Rate (DPCREDIT ceiling), and NY Fed Standing Repo Facility (SRF) take-up.

## Formula & Specification

```text
Stress Signal: SOFR − IORB ≥ +10 bp · SOFR near DPCREDIT ceiling (≥ −10 bp) · or SRF Take-Up ≥ $5B
```

## Analytical Foundation

As reserves transition from abundant to scarce, secured repo rates (SOFR) climb above IORB toward the Discount Window Primary Credit Rate ceiling (DPCREDIT), collateral spreads widen, and SRF take-up spikes (as in September 2019), warning of funding stress before QT pauses.

## Market Impact

Sudden SOFR−IORB spikes or SRF take-up surges trigger rapid cross-asset de-leveraging.

## References

- NY Fed Reference Rate Distributions & Repo Market Analytics
- Lopez-Salido & Vissing-Jorgensen (2023, Federal Reserve Board)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_plumbing)
