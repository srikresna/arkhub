---
title: "Sector Rotation & Investment Clock (11 GICS Sectors)"
description: "Maps all 11 US GICS sector ETFs (XLB to XLRE) against SPY using bounded RRG-style RS-Ratio and RS-Momentum coordinates, an equal-weighted Cyclical-versus-Defensive basket Z-score, and Dalio 4-Quadrant Investment Clock alignment."
sidebar:
  label: "sector_rotation_clock"
---

- **Term Key**: `sector_rotation_clock`
- **Domain**: `finra`
- **Layer Stage**: `local`

## Definition

Maps all 11 US GICS sector ETFs (`XLB`, `XLC`, `XLE`, `XLF`, `XLI`, `XLK`, `XLP`, `XLRE`, `XLU`, `XLV`, `XLY`) against `SPY` using bounded RRG-style `RS-Ratio` and `RS-Momentum` coordinates, an equal-weighted Cyclical-versus-Defensive basket Z-score, and Dalio 4-Quadrant Investment Clock alignment (`DISPLAY_ONLY`).

## Formula & Specification

$$
\begin{aligned}
\text{RS-Ratio}_{i,t} &= \operatorname{clip}\!\left(100 + 2 \cdot z_{60d}(P_{i,t}/P_{\text{SPY},t}),\; 90,\; 110\right) \\
\text{RS-Momentum}_{i,t} &= \operatorname{clip}\!\left(100 + 2 \cdot z_{20d}(\Delta_{20d}\text{RS-Ratio}_{i,t}),\; 90,\; 110\right)
\end{aligned}
$$

## Analytical Foundation

Greetham (2004) mapped GICS sector leadership to four growth-versus-inflation phases (`GOLDILOCKS`, `REFLATION`, `STAGFLATION`, `DEFLATION`). However, Stangl, Jacobsen & Visaltanachoti (2009) showed that standalone textbook sector rotation generates only `1.1%` to `2.3%` per year net outperformance even under perfect turning-point foresight. Pairing quadrant mapping with live RRG relative strength and the 252-day Cyclical/Defensive Z-score grounds sector rotation in observable market leadership.

## Market Impact

Rising `clock_alignment_pct` alongside `CYCLICAL_LEAD` breadth confirms risk-on expansion across `ES1`, `NQ1`, and industrial metals; deteriorating `RS-Momentum` in `XLK`/`XLY` combined with `DEFENSIVE_LEAD` warns of late-cycle rotation into `XLU`, `XLP`, and `XLV`.

## References

- Greetham, T. (2004), The Investment Clock: Making Money from Macro, Merrill Lynch Global Asset Allocation
- Stangl, J., Jacobsen, B. & Visaltanachoti, N. (2009), Sector Rotation over Business-Cycles, Managerial Finance 35(10)
- S&P Dow Jones Indices, Global Industry Classification Standard (GICS)

## Related Models & Terms

- **Model Specification**: [Macro Frameworks (I-106): Sector Rotation, G8 Fiscal Divergence & Dollar Smile](/models/macro-frameworks-i106/)
- **Related Glossary Terms**: [`sector_rotation_pe`](/glossary/sector_rotation_pe/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`ndx100_breadth`](/glossary/ndx100_breadth/) · [`regime_score`](/glossary/regime_score/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_equity)
