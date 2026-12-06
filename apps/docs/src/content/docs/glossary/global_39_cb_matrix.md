---
title: "Global 39-Central-Bank Policy Matrix & Rate-Cycle Diffusion Index (BIS WS_CBPOL)"
description: "Unified policy-rate tracker spanning 39 global central banks—all 8 G8 central banks plus 31 Asia/ASEAN (incl. BI, PBOC, RBI, BoK), non-Euro Europe, Latin America, and MEA central banks from BIS WS_CBPOL—tracking 3M/12M rate changes and the net hiking-versus-cutting diffusion index."
sidebar:
  label: "global_39_cb_matrix"
---

- **Term Key**: `global_39_cb_matrix`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Unified policy-rate tracker spanning 39 global central banks—all 8 G8 central banks plus 31 Asia/ASEAN (incl. BI, PBOC, RBI, BoK), non-Euro Europe, Latin America, and MEA central banks from BIS WS_CBPOL—tracking 3M/12M rate changes and the net hiking-versus-cutting diffusion index.

## Formula & Specification

$$
Diffusion\_3M = ((N\_Hiking - N\_Cutting) / N\_Active) \times  100\%
$$

## Analytical Foundation

The Bank for International Settlements policy-rate dataset (BIS WS_CBPOL) provides standardized policy rates across 39 monetary authorities worldwide. Merging daily G8 central-bank feeds with BIS monthly series tracks global monetary synchronization—where positive (+) diffusion marks net tightening/hikes and negative (−) diffusion marks net easing/cuts.

## Market Impact

Deep negative global diffusion (synchronized rate-cutting cycles across G8 and EM) expands global liquidity tailwinds for gold, cyclical equities, and risk assets; sharp positive diffusion spikes tighten global financial conditions.

## References

- Bank for International Settlements (BIS), Central Bank Policy Rates Statistics (WS_CBPOL)
- Rey (2015), Dilemma Not Trilemma: The Global Financial Cycle and Monetary Policy Independence, NBER WP 21162

## Related Models & Terms

- **Model Specification**: [G8 FX & Central Banks Desk (I-102)](/desks/g8-fx-central-banks/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_rates)
