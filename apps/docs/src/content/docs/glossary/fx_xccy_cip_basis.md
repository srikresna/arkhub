---
title: "FX Cross-Currency Basis & Covered Interest Parity (CIP)"
description: "Annualized basis-point deviation between synthetic USD funding implied by CME FX futures/forwards and cash USD money-market rates (SOFR), anchored by Bank of England continuous-compounding SONIA OIS curves for GBPUSD, JSDA Tokyo GC Repo + MoF 1Y/2Y JGB curves for USDJPY, ESTR/Bund curves for EURUSD, and sovereign proxies for AUDUSD."
sidebar:
  label: "fx_xccy_cip_basis"
---

- **Term Key**: `fx_xccy_cip_basis`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Annualized basis-point deviation between synthetic USD funding implied by CME FX futures/forwards and cash USD money-market rates (SOFR), anchored by Bank of England continuous-compounding SONIA OIS curves for GBPUSD, JSDA Tokyo GC Repo + MoF 1Y/2Y JGB curves for USDJPY, ESTR/Bund curves for EURUSD, and sovereign proxies for AUDUSD.

## Formula & Specification

$$
Basis_{CIP} = r_{USD,cash} - [ (1 + r_{f}) \quad \cdot \quad (F / S) - 1 ] \quad \cdot \quad (360 / d) \quad \cdot \quad r_{UK,fwd} = (e^{z\_2 t\_2 - z\_1 t\_1} - 1) / \tau _{FX}
$$

## Analytical Foundation

Under post-Basel III dealer leverage constraints, CIP arbitrage is balance-sheet constrained rather than frictionless (Du, Tepper & Verdelhan, 2018). Anchoring short-end foreign rates to continuous-compounding BoE SONIA OIS and JSDA Tokyo GC Repo eliminates sovereign coupon distortion so deeply negative XCCY bases cleanly isolate offshore USD funding scarcity.

## Market Impact

XCCY basis widening deeper than pair-calibrated thresholds (EURUSD/GBPUSD <= −25 bp, USDJPY <= −45 bp) flags offshore dollar funding stress that strengthens DXY, pressures global risk assets and crypto, and reprices European and Japanese FX-hedged bond demand.

## References

- Du, Tepper & Verdelhan (2018), Deviations from Covered Interest Rate Parity, Journal of Finance 73(3)
- Bank of England, Yield Curves: SONIA Overnight Index Swap (OIS) Spot Curve
- Japan Securities Dealers Association (JSDA), Tokyo Repo Rate (TRR) Statistics

## Related Models & Terms

- **Model Specification**: [Global Dollar & Sovereign Flows Desk](/desks/global-dollar-sovereign/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_global_fx)
