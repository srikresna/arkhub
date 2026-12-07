---
title: "IMF Fiscal Impulse & Cyclically Adjusted Primary Balance (CAPB)"
description: "Measures discretionary annual fiscal stimulus or consolidation across 10 major advanced economies using the negated change in the IMF World Economic Outlook Cyclically Adjusted Primary Balance (−ΔCAPB), strictly separating historical actuals from next-year forecasts."
sidebar:
  label: "imf_fiscal_impulse_capb"
---

- **Term Key**: `imf_fiscal_impulse_capb`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Measures discretionary annual fiscal stimulus or consolidation across 10 major advanced economies (`USA`, `DEU`, `FRA`, `ITA`, `GBR`, `JPN`, `CAN`, `AUS`, `CHE`, `NZL`) using the negated change in the IMF World Economic Outlook Cyclically Adjusted Primary Balance (`-ΔCAPB`, `GGCBP_G01_PGDP_PT`), strictly separating historical actuals (`<= 2026`) from next-year forecasts (`2027F`).

## Formula & Specification

$$
\begin{aligned}
\text{Fiscal Impulse}_t &= -\bigl(\text{CAPB}_t - \text{CAPB}_{t-1}\bigr) \\
\text{IntBurden}_t &= \max\!\left(0,\; \text{PrimaryBalance}_t - \text{FiscalBalance}_t\right)
\end{aligned}
$$

## Analytical Foundation

Headline budget deficits fluctuate automatically with the business cycle as tax revenues fall and transfer spending rises during downturns. Following Blanchard (1990) and the IMF Fiscal Monitor, removing both cyclical output-gap effects and net interest payments yields the CAPB (`% of potential GDP`). Negating its annual change isolates active policy thrust: positive impulse (`>= +0.35 pp`) indicates `EXPANSIONARY` stimulus, while negative impulse (`<= -0.35 pp`) indicates `CONSOLIDATION`. Auerbach & Gorodnichenko (2012) show fiscal output multipliers are state-dependent and materially larger in recessions than at full employment.

## Market Impact

Positive US fiscal impulse widening relative to G7 peers (`us_minus_g7_impulse_pp > 0`) during a tight labor market lifts nominal demand, supports higher real yields and ACM term premia, and slows central bank easing; synchronized consolidation eases duration supply pressure.

## References

- Blanchard, O. (1990), Suggestions for a New Set of Fiscal Indicators, OECD Economics Department Working Papers No. 79
- Auerbach, A. J. & Gorodnichenko, Y. (2012), Measuring the Output Responses to Fiscal Policy, AEJ: Economic Policy 4(2)
- International Monetary Fund (IMF), World Economic Outlook & Fiscal Monitor DataMapper API (`GGCBP_G01_PGDP_PT`)

## Related Models & Terms

- **Model Specification**: [Macro Frameworks (I-106): Sector Rotation, G8 Fiscal Divergence & Dollar Smile](/models/macro-frameworks-i106/)
- **Related Glossary Terms**: [`twin_deficits_g8`](/glossary/twin_deficits_g8/) · [`acm_term_premium`](/glossary/acm_term_premium/) · [`net_liquidity`](/glossary/net_liquidity/) · [`pillar_e`](/glossary/pillar_e/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_fiscal)
