---
title: "G10 Sovereign Yield Curves, Carry Spreads & BIS Real Property Prices"
description: "Tracks 2Y and 10Y sovereign government bond yields across G10 economies (US, Germany, Japan, UK, Australia, Canada, Switzerland, Italy, France), 2Y/10Y carry differentials (including US−AU and US−CA), and BIS real residential property price YoY growth."
sidebar:
  label: "global_sovereign_yields"
---

- **Term Key**: `global_sovereign_yields`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Tracks 2Y and 10Y sovereign government bond yields across G10 economies (US, Germany, Japan, UK, Australia, Canada, Switzerland, Italy, France), 2Y/10Y carry differentials (including US−AU and US−CA), and BIS real residential property price YoY growth.

## Formula & Specification

$$
Spread\_bp = (Yield\_A - Yield\_B) \times  100 \quad \cdot \quad z\_60d = (Spread_t - \mu_{60d}) / \sigma_{60d}
$$

## Analytical Foundation

Cross-country G10 sovereign yield differentials govern FX carry flows, international monetary transmission, and global funding costs. Pairing 2Y carry spreads (US−AU for AUDUSD, US−CA for USDCAD) with 10Y sovereign spreads (US−DE, US−JP, US−UK, BTP−Bund, OAT−Bund) and BIS real property prices captures rate transmission through housing cycles.

## Market Impact

Widening US 2Y spreads over Australia or Canada weigh on AUDUSD and lift USDCAD; contracting BIS real property prices signal tighter rate transmission onto household balance sheets.

## References

- Clarida & Waldman (2008, NBER: Is Bad News About Inflation Good News for the Exchange Rate?)
- Bank for International Settlements (BIS) Selected Residential Property Prices Statistics

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_rates)
