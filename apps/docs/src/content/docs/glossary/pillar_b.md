---
title: "Pillar B: Real Yield & Term Premium (20%)"
description: "Tracks 10Y TIPS real-yield pressure across both 60-day rate-of-change and structural level, combined with NY Fed ACM 10Y Term Premium shocks."
sidebar:
  label: "pillar_b"
---

- **Term Key**: `pillar_b`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Tracks 10Y TIPS real-yield pressure across both 60-day rate-of-change and structural level, combined with NY Fed ACM 10Y Term Premium shocks.

## Formula & Specification

$$
0.40\cdot -z(\Delta 60d(DFII10), 1260d) + 0.30\cdot -z(DFII10, 1260d) + 0.30\cdot -z(\Delta 60d(ACMTP10), 1260d)
$$

## Analytical Foundation

A pure 5-year DFII10 level z-score suffers permanent negative bias when the window includes ZIRP (−1%). AQR research (Ilmanen et al., 2014) shows real-yield changes drive cross-asset returns far more than static levels. Adding 30% 60-day ACM Term Premium shock (Adrian, Crump & Moench, 2013) isolates fiscal/duration risk premia from policy expectations.

## Market Impact

Surging real yields and term premia are the #1 headwind for gold, silver, Nasdaq, and BTC; falling real-yield momentum is gold's strongest tailwind.

## References

- Ilmanen, Maloney & Ross (2014, AQR / JPM 40(3))
- Adrian, Crump & Moench (2013, Journal of Financial Economics 110(1))
- Erb & Harvey (2013, Financial Analysts Journal)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_c`](/glossary/pillar_c/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
