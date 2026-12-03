---
title: "US 10Y Real Yield — TIPS (FRED:DFII10)"
description: "10-year US Treasury Inflation-Protected Security (TIPS) real yield measuring risk-free purchasing-power return above CPI inflation."
sidebar:
  label: "us10y_real"
---

- **Glossary Key**: `us10y_real`
- **Domain**: `macro`
- **Layer Stage**: `raw`

## Definition

10-year US Treasury Inflation-Protected Security (TIPS) real yield measuring risk-free purchasing-power return above CPI inflation.

## Formula & Specification

```text
DFII10 ≈ DGS10 − T10YIE · Pilar B: 40% −z(Δ60d DFII10) + 30% −z(DFII10) + 30% −z(Δ60d ACMTP10)
```

## Analytical Foundation

Unlike nominal yields, DFII10 measures the true opportunity cost of holding non-yielding stores of value (Gold, Silver, BTC) and the real discount rate for long-duration equities. Erb & Harvey (2013) and AQR (Ilmanen et al., 2014) document real-yield shocks as the dominant macro factor for gold and duration.

## Market Impact

Inverse transmission (sign −1): rising DFII10 is the primary headwind for XAUUSD, XAGUSD, NQ1, and BTC; falling DFII10 is the strongest catalyst for precious metals and growth assets.

## References

- Erb & Harvey (2013, Financial Analysts Journal — The Golden Dilemma)
- Ilmanen, Maloney & Ross (2014, AQR / JPM 40(3))

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
