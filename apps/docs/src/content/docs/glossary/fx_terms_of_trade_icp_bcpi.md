---
title: "Commodity FX Terms of Trade (RBA I2 · BoC BCPI · RBNZ ToT)"
description: "Official export-weighted commodity terms-of-trade indices for G8 commodity currencies: RBA Index of Commodity Prices (I2 Bulk & Total USD for AUD), Bank of Canada Commodity Price Index (BCPI Total & Energy for CAD), and RBNZ Commodity Terms of Trade (for NZD)."
sidebar:
  label: "fx_terms_of_trade_icp_bcpi"
---

- **Term Key**: `fx_terms_of_trade_icp_bcpi`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Official export-weighted commodity terms-of-trade indices for G8 commodity currencies: RBA Index of Commodity Prices (I2 Bulk & Total USD for AUD), Bank of Canada Commodity Price Index (BCPI Total & Energy for CAD), and RBNZ Commodity Terms of Trade (for NZD).

## Formula & Specification

$$
ToT\_Score = clip(PctChg\_90D(ToT) \times  6.0, -100, +100)
$$

## Analytical Foundation

Chen, Rogoff & Rossi (2010) document tight structural linkages between country-specific export commodity prices and commodity-currency exchange rates (AUD, CAD, NZD). Tracking official central-bank baskets captures iron-ore/coal for Australia, energy/metals for Canada, and dairy/agriculture for New Zealand far more accurately than generic spot proxies.

## Market Impact

Broadening 3M and 12M terms-of-trade gains lift fair value for AUD, CAD, and NZD and widen positive macro divergence on crosses such as AUDJPY and CADJPY.

## References

- Chen, Rogoff & Rossi (2010), Quarterly Journal of Economics 125(3)
- Reserve Bank of Australia Table I2; Bank of Canada BCPI; Reserve Bank of New Zealand Commodity Price Index

## Related Models & Terms

- **Model Specification**: [G8 FX & Central Banks Desk (I-102)](/desks/g8-fx-central-banks/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_global_fx)
