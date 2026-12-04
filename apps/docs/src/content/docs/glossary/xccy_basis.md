---
title: "EUR/USD Cross-Currency Basis (CIP Deviation)"
description: "Measures the deviation from Covered Interest Parity (CIP) between synthetic USD funding via EUR/USD futures (6E) and money-market rate curves (SR3 vs ESR). Deep negative readings signal acute offshore USD funding scarcity."
sidebar:
  label: "xccy_basis"
---

- **Term Key**: `xccy_basis`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Measures the deviation from Covered Interest Parity (CIP) between synthetic USD funding via EUR/USD futures (6E) and money-market rate curves (SR3 vs ESR). Deep negative readings signal acute offshore USD funding scarcity.

## Formula & Specification

$$
F\_CIP = S \quad \cdot \quad (1 + r\_US\cdot \tau ) / (1 + r\_EU\cdot \tau ) \quad \cdot \quad Basis\_bp = ((F\_6E - F\_CIP) / F\_CIP) / \tau  \times  10,000
$$

## Analytical Foundation

Under Covered Interest Parity, cross-currency basis should sit near zero. Du, Tepper & Verdelhan (2018, JF) proved post-GFC dealer balance-sheet constraints allow deep negative EUR/USD basis swings whenever global offshore USD funding tightens.

## Market Impact

EUR/USD basis below −20 bp signals global dollar scarcity: bullish DXY, bearish EURUSD, and a warning of tighter global risk liquidity.

## References

- Du, Tepper & Verdelhan (2018, Journal of Finance: Deviations from Covered Interest Rate Parity)
- BIS Quarterly Review: FX Swaps and Cross-Currency Basis

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
