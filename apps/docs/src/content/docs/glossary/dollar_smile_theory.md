---
title: "Dollar Smile Theory & USD Global Risk Factor"
description: "Maps the non-linear U-shaped US Dollar regime across two PIT 252-day Z-score axes: US Growth and Rate Exceptionalism (X) versus Global Stress and Offshore USD Funding Squeeze (Y), classifying Left Wing Safe Haven, Trough Global Recovery, and Right Wing US Exceptionalism."
sidebar:
  label: "dollar_smile_theory"
---

- **Term Key**: `dollar_smile_theory`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Maps the non-linear U-shaped US Dollar regime across two strict point-in-time 252-day Z-score axes: US Growth and Rate Exceptionalism (`X`) versus Global Risk-Off Stress and Offshore USD Funding Squeeze (`Y`), classifying live conditions into `LEFT_WING_SAFE_HAVEN`, `TROUGH_GLOBAL_RECOVERY`, or `RIGHT_WING_US_EXCEPTIONALISM` (`DISPLAY_ONLY`).

## Formula & Specification

$$
\begin{aligned}
X_t &= \text{mean}\!\left(z_{252d}(\text{US-G7 2Y}),\; z_{252d}(\text{ESI Spread}),\; z_{252d}(\text{Policy Diff}),\; z_{252d}(\text{CLI Diff})\right) \\
Y_t &= \text{mean}\!\left(z_{252d}(\text{OFR FSI}),\; z_{252d}(\text{VIX/MOVE}),\; z_{252d}(\text{HY OAS}),\; z_{252d}(-\text{XCCY}_{3M})\right)
\end{aligned}
$$

## Analytical Foundation

Stephen Jen (2001, 2005) showed that the US Dollar strengthens in two opposite macroeconomic states: severe global crisis (`Y >= +0.75`, Left Wing) and superior US growth and yield differentials (`Y < +0.75` and `X > +0.35`, Right Wing), while weakening during synchronized global recoveries (`Trough`). BIS research by Avdjiev, Du, Koch & Shin (2016/2019, BIS WP 592) and Avdjiev, Bruno, Koch & Shin (2019, BIS WP 695) linked broad USD appreciation (`DTWEXBGS`) directly to bank leverage constraints, negative CIP cross-currency basis spreads, and global risk-taking contractions.

## Market Impact

Left Wing stress (`Y >= +0.75`) drives broad USD and funding-currency (`JPY`, `CHF`) strength alongside equity and crypto drawdowns; Trough recovery (`Y < +0.75`, `X <= +0.35`) weakens USD and supports metals, crypto, and pro-cyclical G8/EM FX; Right Wing exceptionalism (`X > +0.35`) supports USD and US large-cap equities while pressuring low-yielding FX peers and gold.

## References

- Jen, S. (2001, 2005), The Dollar Smile Theory, Morgan Stanley Global Currency Research
- Avdjiev, S., Du, W., Koch, C. & Shin, H. S. (2016; 2019), The Dollar, Bank Leverage and Deviations from Covered Interest Parity, BIS Working Papers No. 592
- Avdjiev, S., Bruno, V., Koch, C. & Shin, H. S. (2019), The Dollar Exchange Rate as a Global Risk Factor: Evidence from Investment, BIS Working Papers No. 695

## Related Models & Terms

- **Model Specification**: [Macro Frameworks (I-106): Sector Rotation, G8 Fiscal Divergence & Dollar Smile](/models/macro-frameworks-i106/)
- **Related Glossary Terms**: [`xccy_basis`](/glossary/xccy_basis/) · [`ofr_stfm_fsi`](/glossary/ofr_stfm_fsi/) · [`lustig_verdelhan_dol_carry`](/glossary/lustig_verdelhan_dol_carry/) · [`relative_esi_spread`](/glossary/relative_esi_spread/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_rates)
