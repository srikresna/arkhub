---
title: "CME CVOL Surface (ATM Vol · Skew · UpVar/DnVar · Convexity)"
description: "Official CME Group 30-day implied volatility indices across Rates, Metals, Energy, and FX options decomposing total variance into Upside Variance (UpVar), Downside Variance (DnVar), Skew, and tail Convexity."
sidebar:
  label: "cvol_surface"
---

- **Term Key**: `cvol_surface`
- **Domain**: `futures_flow`
- **Layer Stage**: `local`

## Definition

Official CME Group 30-day implied volatility indices across Rates, Metals, Energy, and FX options decomposing total variance into Upside Variance (UpVar), Downside Variance (DnVar), Skew, and tail Convexity.

## Formula & Specification

$$
Skew = UpVar - DnVar \quad \cdot \quad Convexity = CVOL / ATM (>1.0 = fat tails)
$$

## Analytical Foundation

Unlike equity-only VIX, CME's model-free CVOL framework extracts variance directly from listed options on Treasuries, Metals, Energy, and FX. Positive skew (UpVar > DnVar) indicates call-side upside panic, while negative skew signals heavier downside put hedging.

## Market Impact

Strong call skew in GCVL/CLVL confirms upside hedging demand; rising Convexity and Treasury CVOL signal cross-asset volatility stress.

## References

- CME Group Volatility Index (CVOL) Whitepaper & Methodology

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`futures_flow`](/glossary/futures_flow/) · [`cme_options_walls`](/glossary/cme_options_walls/) · [`cme_rnsk_basis_momentum`](/glossary/cme_rnsk_basis_momentum/) · [`comex_registered_eligible`](/glossary/comex_registered_eligible/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cme)
