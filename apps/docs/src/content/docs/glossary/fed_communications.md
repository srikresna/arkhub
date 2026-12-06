---
title: "Fed Qualitative Communications & Survey Tone"
description: "Quantitative tone scores (−100 dovish/soft to +100 hawkish/tight) extracted from official Federal Reserve narratives: Beige Book, SLOOS, SCOOS, Financial Stability Report, FOMC Minutes, and Press Conferences."
sidebar:
  label: "fed_communications"
---

- **Term Key**: `fed_communications`
- **Domain**: `intel`
- **Layer Stage**: `local`

## Definition

Quantitative tone scores (−100 dovish/soft to +100 hawkish/tight) extracted from official Federal Reserve narratives: Beige Book, SLOOS, SCOOS, Financial Stability Report, FOMC Minutes, and Press Conferences.

## Formula & Specification

$$
Tone \in  [-100, +100] + Structural Bias \in  {-1 Easing/Dovish, 0 Neutral, +1 Tightening/Hawkish}
$$

## Analytical Foundation

Central bank communication research (Hansen & McMahon, 2016) demonstrates that shifts in Beige Book and FOMC Minutes tone frequently lead policy-rate pivots ahead of lagging macro releases.

## Market Impact

Hawkish tone shifts lift 2Y yields and DXY; softer Beige Book and Minutes tone supports bonds, gold, and equities.

## References

- Federal Reserve Board Beige Book, SLOOS, SCOOS, FSR & FOMC Minutes
- Hansen & McMahon (2016, Journal of International Economics)

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`earnings_heavy_week`](/glossary/earnings_heavy_week/) · [`prediction_market_skew`](/glossary/prediction_market_skew/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_rates)
