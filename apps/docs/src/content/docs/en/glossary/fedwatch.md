---
title: "CME FedWatch — FOMC Rate Probabilities"
description: "Market-implied probabilities (%) of FOMC cuts (Ease), holds (Hold), or hikes (Hike) at upcoming policy meetings."
sidebar:
  label: "fedwatch"
---

- **Glossary Key**: `fedwatch`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Market-implied probabilities (%) of FOMC cuts (Ease), holds (Hold), or hikes (Hike) at upcoming policy meetings.

## Formula & Specification

```text
Implied EFFR = 100 − Price(30-Day Fed Funds Futures) · Binomial meeting tree
```

## Analytical Foundation

Derived directly from CME 30-Day Fed Funds Futures prices backed by institutional balance sheets, updating instantaneously on every macro release.

## Market Impact

Rapid repricing toward Ease supports gold, crypto, and growth equities; repricing toward Hold/Hike strengthens USD and pressures duration.

## References

- CME Group FedWatch Tool Methodology

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
