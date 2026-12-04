---
title: "US 10Y Real Yield: TIPS (FRED:DFII10)"
description: "10-year US Treasury Inflation-Protected Security (TIPS) real yield measuring risk-free purchasing-power return above CPI inflation."
sidebar:
  label: "us10y_real"
---

- **Term Key**: `us10y_real`
- **Domain**: `macro`
- **Layer Stage**: `raw`

## Definition

10-year US Treasury Inflation-Protected Security (TIPS) real yield measuring risk-free purchasing-power return above CPI inflation.

## Formula & Specification

$$
DFII10 \approx  DGS10 - T10YIE \quad \cdot \quad Pillar B: 40\% -z(\Delta 60d DFII10) + 30\% -z(DFII10) + 30\% -z(\Delta 60d ACMTP10)
$$

## Analytical Foundation

Unlike nominal yields, DFII10 measures the true opportunity cost of holding non-yielding stores of value (Gold, Silver, BTC) and the real discount rate for long-duration equities. Erb & Harvey (2013) and AQR (Ilmanen et al., 2014) document real-yield shocks as the dominant macro factor for gold and duration.

## Market Impact

Inverse transmission (sign −1): rising DFII10 is the primary headwind for XAUUSD, XAGUSD, NQ1, and BTC; falling DFII10 is the strongest catalyst for precious metals and growth assets.

## References

- Erb & Harvey (2013, Financial Analysts Journal: The Golden Dilemma)
- Ilmanen, Maloney & Ross (2014, AQR / JPM 40(3))

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
