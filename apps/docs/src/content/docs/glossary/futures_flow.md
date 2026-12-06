---
title: "CME Futures Flow (ΔPrice × ΔOpen Interest)"
description: "Four-quadrant daily capital-flow matrix from CME Final VOI crossing settlement price change against Open Interest change."
sidebar:
  label: "futures_flow"
---

- **Term Key**: `futures_flow`
- **Domain**: `futures_flow`
- **Layer Stage**: `local`

## Definition

Four-quadrant daily capital-flow matrix from CME Final VOI crossing settlement price change against Open Interest change.

## Formula & Specification

$$
\Delta P>0 \& \Delta OI>0 = New Longs \quad \cdot \quad \Delta P>0 \& \Delta OI<0 = Short Covering \quad \cdot \quad \Delta P<0 \& \Delta OI>0 = New Shorts \quad \cdot \quad \Delta P<0 \& \Delta OI<0 = Long Liq
$$

## Analytical Foundation

CME Final VOI (post-clearing) across chronological active maturities separates fresh capital creation (rising OI) from position liquidation/covering (falling OI).

## Market Impact

Trends backed by rising Final OI are durable; rallies on falling OI (short covering) fade faster.

## References

- CME Group Daily Volume & Open Interest (VOI) Clearing Standard

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`cvol_surface`](/glossary/cvol_surface/) · [`cme_options_walls`](/glossary/cme_options_walls/) · [`cme_rnsk_basis_momentum`](/glossary/cme_rnsk_basis_momentum/) · [`comex_registered_eligible`](/glossary/comex_registered_eligible/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_cme)
