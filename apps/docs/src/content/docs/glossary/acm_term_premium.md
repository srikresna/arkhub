---
title: "NY Fed ACM Term Premium (1Y · 2Y · 5Y · 10Y)"
description: "Extra risk compensation (%) demanded by bond investors to lock capital into longer maturities rather than rolling short-term rates, estimated by the NY Fed 5-factor Adrian–Crump–Moench affine term-structure model."
sidebar:
  label: "acm_term_premium"
---

- **Term Key**: `acm_term_premium`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Extra risk compensation (%) demanded by bond investors to lock capital into longer maturities rather than rolling short-term rates, estimated by the NY Fed 5-factor Adrian–Crump–Moench affine term-structure model.

## Formula & Specification

$$
Yield(n) = Risk\_Neutral\_Expected\_Path(n) + ACMTP(n) \quad \cdot \quad n \in  {1Y, 2Y, 5Y, 10Y}
$$

## Analytical Foundation

Adrian, Crump & Moench (2013, NY Fed) separate Treasury yield moves into expected FOMC policy rates versus fiscal/duration risk compensation (term premium). Pillar B weights 60-day ACMTP10 shocks at 30% to capture fiscal supply and duration stress explicitly.

## Market Impact

Surging ACM Term Premia (fiscal bear steepening) compress long-duration equity valuations and raise bond volatility even when the Fed holds policy rates steady.

## References

- Adrian, Crump & Moench (2013, Journal of Financial Economics 110(1))
- Kim & Wright (2005, Federal Reserve Board: THREEFYTP10 cross-check)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_curve)
