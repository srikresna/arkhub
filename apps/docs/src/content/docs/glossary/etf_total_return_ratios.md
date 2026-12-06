---
title: "Cross-Asset Total-Return Ratios (7 Institutional ETF Pairs)"
description: "Seven relative-strength ratios computed on dividend- and coupon-adjusted total-return ETF prices to gauge credit risk appetite, cyclical rotation, equity breadth, semiconductor leadership, regional bank stress, and gold-miner operating leverage."
sidebar:
  label: "etf_total_return_ratios"
---

- **Term Key**: `etf_total_return_ratios`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Seven relative-strength ratios computed on dividend- and coupon-adjusted total-return ETF prices to gauge credit risk appetite, cyclical rotation, equity breadth, semiconductor leadership, regional bank stress, and gold-miner operating leverage.

## Formula & Specification

$$
R_t = AdjClose(Num)_t / AdjClose(Den)_t \quad \cdot \quad z\_252d = (R_t - \mu_{252d}) / \sigma_{252d} \quad \cdot \quad Pct\_252d = rank(R_t, 252d)
$$

## Analytical Foundation

Computing ratios on unadjusted ETF prices introduces downward drift in fixed-income pairs (HYG, IEF, LQD, TLT) due to monthly coupon distributions; adjusted total-return series remove distribution distortion. The seven cross-asset pairs (HYG/IEF high-yield credit, LQD/TLT investment-grade credit vs long duration, XLY/XLP cyclical vs defensive consumption, RSP/SPY equal-weight breadth, SMH/SPY semiconductor leadership, KRE/XLF regional bank stress, and GDX/GLD gold-miner leverage) are standardized via 60D/252D z-scores and 252D percentiles to classify RISK_ON, NEUTRAL, or RISK_OFF regimes.

## Market Impact

Broad strength across credit (HYG/IEF, LQD/TLT), cyclical leadership (XLY/XLP, SMH/SPY), and breadth (RSP/SPY, KRE/XLF) confirms cross-asset RISK_ON momentum; synchronized breakdowns flag defensive RISK_OFF rotation and tightening credit appetite.

## References

- Ilmanen (2011, Expected Returns: Cross-Asset Risk Premia & Relative Value)
- Fama & French (1993, Journal of Financial Economics: Common Risk Factors in Stock and Bond Returns)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=risk_credit)
