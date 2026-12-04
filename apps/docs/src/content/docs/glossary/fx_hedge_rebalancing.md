---
title: "BIS Bulletin 105 FX Hedge-Ratio Rebalancing"
description: "Institutional FX flow diagnostic modeled on BIS Bulletin 105 distinguishing traditional interest-rate differential dollar moves (RATE_DRIVEN) from foreign portfolio hedge-ratio rebalancing (HEDGE_REBALANCING) via ICE-weighted 2Y spreads, VIX, and exact CIP EUR/USD cross-currency basis."
sidebar:
  label: "fx_hedge_rebalancing"
---

- **Term Key**: `fx_hedge_rebalancing`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Institutional FX flow diagnostic modeled on BIS Bulletin 105 distinguishing traditional interest-rate differential dollar moves (RATE_DRIVEN) from foreign portfolio hedge-ratio rebalancing (HEDGE_REBALANCING) via ICE-weighted 2Y spreads, VIX, and exact CIP EUR/USD cross-currency basis.

## Formula & Specification

$$
Spread\_2Y_ICE = 0.693\cdot (US2Y-DE2Y) + 0.164\cdot (US2Y-JP2Y) + 0.143\cdot (US2Y-UK2Y) \quad \cdot \quad b\_CIP = ((((1 + r\_US\cdot \tau )\cdot S / F) - 1)/\tau  - r\_EU)\cdot 10000
$$

## Analytical Foundation

BIS (2025) documented that when US equity volatility rises or the dollar sells off despite wide US rate differentials, non-US institutional investors raise FX hedge ratios by selling USD forward. Exact Covered Interest Parity basis calculation ensures offshore dollar scarcity registers with the right economic sign.

## Market Impact

A HEDGE_REBALANCING flag warns that USD weakness can persist beyond what 2Y rate differentials imply, whereas RATE_DRIVEN confirms conventional rate-carry transmission.

## References

- BIS Bulletin No. 105 (2025), Dollar Weakness and FX Hedging Flows
- Du, Tepper & Verdelhan (2018), Deviations from Covered Interest Rate Parity, Journal of Finance

## Related Models & Terms

- **Model Specification**: [Structural Diagnostics (BSADF & BIS-105)](/quant/diagnostics-2025/)
- **Related Glossary Terms**: [`global_liquidity_cycle`](/glossary/global_liquidity_cycle/) · [`inst_retail_divergence`](/glossary/inst_retail_divergence/) · [`market_seasonality`](/glossary/market_seasonality/) · [`bsadf_explosiveness`](/glossary/bsadf_explosiveness/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_matrix)
