---
title: "US Treasury TIC Foreign Official vs Private Capital Flows"
description: "Monthly US Treasury International Capital (TIC) dataset tracking total foreign holdings of US Treasury securities (including major holders such as Japan and China) and decomposing net cross-border US securities purchases into Foreign Official Institutions (central banks and sovereign wealth funds) versus Foreign Private Investors (asset managers, banks, and hedge funds)."
sidebar:
  label: "tic_capital_flows"
---

- **Term Key**: `tic_capital_flows`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Monthly US Treasury International Capital (TIC) dataset tracking total foreign holdings of US Treasury securities (including major holders such as Japan and China) and decomposing net cross-border US securities purchases into Foreign Official Institutions (central banks and sovereign wealth funds) versus Foreign Private Investors (asset managers, banks, and hedge funds).

## Formula & Specification

$$
NetUST_{Foreign} = NetUST_{Official} + NetUST_{Private} \quad \cdot \quad Ratio_{Priv/Off} = NetUST_{Private,12M} / |NetUST_{Official,12M}|
$$

## Analytical Foundation

Distinguishing official reserve-management flows from price-sensitive private capital is essential for evaluating US external deficit financing (Warnock & Warnock, 2009; Bertaut & Judson, 2022). Official selling for FX intervention or reserve diversification can be absorbed by private carry inflows during calm periods, whereas simultaneous official and private outflows expose the US dollar and long-end Treasury curve to abrupt repricing.

## Market Impact

Sustained foreign official Treasury redemptions alongside slowing private foreign inflows widen US term premia, weaken structural DXY support, and reinforce sovereign reserve rotation into gold.

## References

- US Department of the Treasury, Treasury International Capital (TIC) System & Major Foreign Holders
- Bertaut & Judson (2022), Estimating US Cross-Border Securities Flows: Ten Years of the TIC SLT, Federal Reserve FEDS Notes
- Warnock & Warnock (2009), International Capital Flows and US Interest Rates, Journal of International Money and Finance 28(6)

## Related Models & Terms

- **Model Specification**: [Structural Diagnostics (BSADF & BIS-105)](/quant/diagnostics-2025/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_global)
