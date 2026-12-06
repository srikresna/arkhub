---
title: "DJKS Options-Implied Event Jump (σ_J) & 0.798σ Expected Move"
description: "Model-free Dubinsky–Johannes–Kaeck–Seeger (DJKS) variance-difference estimator isolating scheduled macro release jump volatility (σ_J) from adjacent implied-volatility tenors (CBOE VIX1D/VIX9D versus VIX for ES1, and Deribit 7D versus 30D ATM IV for BTCUSD and ETHUSD), converted into an expected absolute event move √(2/π)·σ_J ≈ 0.798·σ_J alongside the 252-day pre-event IV percentile."
sidebar:
  label: "djks_event_jump"
---

- **Term Key**: `djks_event_jump`
- **Domain**: `audit`
- **Layer Stage**: `local`

## Definition

Model-free Dubinsky–Johannes–Kaeck–Seeger (DJKS) variance-difference estimator isolating scheduled macro release jump volatility (σ_J) from adjacent implied-volatility tenors (CBOE VIX1D/VIX9D versus VIX for ES1, and Deribit 7D versus 30D ATM IV for BTCUSD and ETHUSD), converted into an expected absolute event move √(2/π)·σ_J ≈ 0.798·σ_J alongside the 252-day pre-event IV percentile.

## Formula & Specification

$$
\sigma _J = \sqrt{max(0, (\sigma _1^2 - \sigma _2^2} / (1/T\_1 - 1/T\_2))) \quad \cdot \quad E[|r\_J|] = \sqrt{2/π} \quad \cdot \quad \sigma _J \approx  0.798 \quad \cdot \quad \sigma _J
$$

## Analytical Foundation

Dubinsky, Johannes, Kaeck & Seeger (2019, Review of Financial Studies) show that front-tenor implied variance elevation ahead of scheduled announcements isolates option-implied jump variance cleanly. Pairing σ_J with the pre-event IV percentile (Hu, Pan, Wang & Zhu, 2022) distinguishes fully priced uncertainty buildup from underpriced macro event risk.

## Market Impact

When 0.798·σ_J and pre-event IV percentile are elevated (> P80), in-line prints frequently trigger volatility crush and rapid mean reversion; conversely, compressed σ_J ahead of CPI or FOMC catalysts raises gap-risk if actual surprises breach ±1σ.

## References

- Dubinsky, Johannes, Kaeck & Seeger (2019), Option Pricing of Earnings Announcement Risks, Review of Financial Studies 32(2)
- Hu, Pan, Wang & Zhu (2022), Premium for Heightened Uncertainty: Explaining Pre-Announcement Market Returns, Journal of Financial Economics 145(3)

## Related Models & Terms

- **Model Specification**: [Anti Look-Ahead Protocol (Strict PIT)](/backtest/protocol/)
- **Related Glossary Terms**: [`lineage_l1`](/glossary/lineage_l1/) · [`lineage_l2`](/glossary/lineage_l2/) · [`lineage_l3`](/glossary/lineage_l3/) · [`lineage_l4`](/glossary/lineage_l4/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_events_audit)
