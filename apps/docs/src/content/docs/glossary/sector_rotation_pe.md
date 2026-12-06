---
title: "11-Sector GICS Rotation, Cyclical vs Defensive Spread & Equity Risk Premium"
description: "Tracks 1D/5D/20D performance and P/E multiples across all 11 US GICS sectors, the 20-day cyclical-versus-defensive return spread and z-score, Tech-versus-Value P/E spread, and S&P 500 Equity Risk Premium over 10Y TIPS real yields."
sidebar:
  label: "sector_rotation_pe"
---

- **Term Key**: `sector_rotation_pe`
- **Domain**: `finra`
- **Layer Stage**: `local`

## Definition

Tracks 1D/5D/20D performance and P/E multiples across all 11 US GICS sectors, the 20-day cyclical-versus-defensive return spread and z-score, Tech-versus-Value P/E spread, and S&P 500 Equity Risk Premium over 10Y TIPS real yields.

## Formula & Specification

$$
Cyc\_Def\_20d = Mean(Cyclicals\_20d) - Mean(Defensives\_20d) \quad \cdot \quad SPX\_ERP = (100 / SPX\_PE) - DFII10
$$

## Analytical Foundation

Internal GICS sector rotation frequently turns ahead of headline index levels as institutional portfolios shift between cyclicals (Industrials, Financials, Discretionary, Energy, Materials) and defensives (Utilities, Staples, Health Care). Comparing S&P 500 earnings yield against 10Y TIPS real yields (DFII10) measures real equity risk compensation over risk-free duration.

## Market Impact

Strong positive Cyclical-vs-Defensive z-scores confirm risk-on expansion across ES1/YM1/HG1; compressed ERP alongside defensive leadership warns of growth-multiple vulnerability.

## References

- S&P Dow Jones Indices Global Industry Classification Standard (GICS)
- Damodaran (2024, NYU Stern: Equity Risk Premiums Determinants and Estimation)

## Related Models & Terms

- **Model Specification**: [14-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`finra_short`](/glossary/finra_short/) · [`ndx100_breadth`](/glossary/ndx100_breadth/) · [`constituent_dix`](/glossary/constituent_dix/) · [`buyback_blackout`](/glossary/buyback_blackout/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_equity)
