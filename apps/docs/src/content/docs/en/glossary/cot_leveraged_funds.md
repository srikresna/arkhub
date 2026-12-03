---
title: "COT — Leveraged Funds (Hedge Funds)"
description: "Hedge funds, CTAs, and active leveraged speculators in CFTC TFF financial futures."
sidebar:
  label: "cot_leveraged_funds"
---

- **Glossary Key**: `cot_leveraged_funds`
- **Domain**: `cot`
- **Layer Stage**: `raw`

## Definition

Hedge funds, CTAs, and active leveraged speculators in CFTC TFF financial futures.

## Formula & Specification

```text
Crowding Flag: |z_156w(Net % OI)| > 2.0
```

## Analytical Foundation

Unlike Asset Managers, Leveraged Funds run tighter leverage and stop-loss constraints. When 3-year net % OI exceeds ±2σ, marginal flow capacity thins and forced squeeze risk rises sharply.

## Market Impact

Extreme Leveraged Fund crowding (|z| > 2) diverging from Asset Managers flags sharp squeeze risk.

## References

- CFTC TFF Classification
- Brunnermeier & Pedersen (2009) Funding Liquidity

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
