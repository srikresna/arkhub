---
title: "EUR/USD Cross-Currency Basis (CIP Deviation)"
description: "Measures the deviation from Covered Interest Parity (CIP) between synthetic USD funding via EUR/USD futures (6E) and money-market rate curves (SR3 vs ESR). Deep negative readings signal acute offshore USD funding scarcity."
sidebar:
  label: "xccy_basis"
---

- **Glossary Key**: `xccy_basis`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Measures the deviation from Covered Interest Parity (CIP) between synthetic USD funding via EUR/USD futures (6E) and money-market rate curves (SR3 vs ESR). Deep negative readings signal acute offshore USD funding scarcity.

## Formula & Specification

```text
F_CIP = S · (1 + r_US·τ) / (1 + r_EU·τ) · Basis_bp = ((F_6E − F_CIP) / F_CIP) / τ × 10,000
```

## Analytical Foundation

Under Covered Interest Parity, cross-currency basis should sit near zero. Du, Tepper & Verdelhan (2018, JF) proved post-GFC dealer balance-sheet constraints allow deep negative EUR/USD basis swings whenever global offshore USD funding tightens.

## Market Impact

EUR/USD basis below −20 bp signals global dollar scarcity: bullish DXY, bearish EURUSD, and a warning of tighter global risk liquidity.

## References

- Du, Tepper & Verdelhan (2018, Journal of Finance — Deviations from Covered Interest Rate Parity)
- BIS Quarterly Review — FX Swaps and Cross-Currency Basis

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
