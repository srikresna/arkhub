---
title: "Fisher Identity (DGS10 ≈ DFII10 + T10YIE)"
description: "Mathematical identity check verifying that 10Y Nominal Treasury Yield (FRED:DGS10) equals 10Y TIPS Real Yield (FRED:DFII10) plus 10Y Breakeven Inflation (FRED:T10YIE), up to a small residual from TIPS liquidity premia and observation date lag."
sidebar:
  label: "fisher_identity"
---

- **Glossary Key**: `fisher_identity`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Mathematical identity check verifying that 10Y Nominal Treasury Yield (FRED:DGS10) equals 10Y TIPS Real Yield (FRED:DFII10) plus 10Y Breakeven Inflation (FRED:T10YIE), up to a small residual from TIPS liquidity premia and observation date lag.

## Formula & Specification

```text
Δ = DGS10 − (DFII10 + T10YIE) · Valid gate: |Δ| ≤ 0.25 pp
```

## Analytical Foundation

Under Irving Fisher's (1930) decomposition, nominal bond yields equal real return plus inflation compensation. Automating this gate detects unit corruption, scale drift, or desync across FRED Treasury series before they enter Pillars A/B. Small residuals (±1–15 bp) reflect TIPS liquidity premia or 1-day publication lags (D'Amico, Kim & Wei, 2018).

## Market Impact

A DGS10 rise driven by DFII10 (real yield) is a sharp headwind for Gold, Nasdaq, and BTC; a rise driven by T10YIE (breakeven) with flat real yields is far more supportive for gold and commodities.

## References

- Irving Fisher (1930, The Theory of Interest)
- D'Amico, Kim & Wei (2018, JFQA — Tips from TIPS: Inflation Risk & Liquidity Premia)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
