---
title: "OFR Cleared Bilateral DVP Repo (Rate & Volume)"
description: "Overnight cleared bilateral US Treasury repo rate (REPO-DVP_AR_OO-P) and total daily volume (REPO-DVP_TV_TOT-P) settled via FICC Delivery-versus-Payment (DVP), published officially by the US Treasury Office of Financial Research (OFR)."
sidebar:
  label: "ofr_dvp_repo"
---

- **Term Key**: `ofr_dvp_repo`
- **Domain**: `macro`
- **Layer Stage**: `raw`

## Definition

Overnight cleared bilateral US Treasury repo rate (REPO-DVP_AR_OO-P) and total daily volume (REPO-DVP_TV_TOT-P) settled via FICC Delivery-versus-Payment (DVP), published officially by the US Treasury Office of Financial Research (OFR).

## Formula & Specification

$$
OFR\_DVP\_Spread\_bp = (OFR:REPO\_DVP\_RATE - FRED:IORB) \times  100 \quad \cdot \quad Volume = OFR:REPO\_DVP\_VOL / 10^9 (\$B)
$$

## Analytical Foundation

The cleared bilateral DVP segment is where dealers and leveraged funds finance specific Treasury collateral and basis positions. Collateral scarcity and dealer balance-sheet constraints frequently surface in DVP repo rates ahead of tri-party repo or aggregate SOFR.

## Market Impact

OFR DVP − IORB widening ≥ +12 bp signals dealer balance-sheet strain and cross-asset deleveraging risk.

## References

- Office of Financial Research (OFR) Short-Term Funding Monitor (data.financialresearch.gov)

## Related Models & Terms

- **Model Specification**: [Layers 1B & 2B: Daily Pulse & Shapley R²](/models/daily-pulse-shapley/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_plumbing)
