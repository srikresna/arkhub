---
title: "Regime-Conditional Macro Surprise Matrix (ρ_SB × COT_Z × JK × HAR-RV-J)"
description: "Strictly causal PIT macro surprise evaluation across 10 major release families (CPI, Core CPI, NFP, Core PCE, FOMC, ISM Manufacturing, ISM Services, Retail Sales, Jobless Claims, and GDP) conditioning return sensitivity on the 60-day rolling Stock–Bond correlation (ρ_SB), pre-event CFTC COT crowding (|z| ≥ 1.5), Jarociński–Karadi D0 yield-retention continuation versus fade rates, and HAR-RV-J jump decay ratios."
sidebar:
  label: "regime_conditional_surprise"
---

- **Term Key**: `regime_conditional_surprise`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Strictly causal PIT macro surprise evaluation across 10 major release families (CPI, Core CPI, NFP, Core PCE, FOMC, ISM Manufacturing, ISM Services, Retail Sales, Jobless Claims, and GDP) conditioning return sensitivity on the 60-day rolling Stock–Bond correlation (ρ_SB), pre-event CFTC COT crowding (|z| ≥ 1.5), Jarociński–Karadi D0 yield-retention continuation versus fade rates, and HAR-RV-J jump decay ratios.

## Formula & Specification

$$
S_k(t) = (Actual_t - Consensus_t) / \sigma _{k, \le t-1} \quad \cdot \quad Regime(\rho _{SB}) = {INFLATION\_RATES if \rho _{SB} > 0.1; GROWTH if \rho _{SB} < -0.1}
$$

## Analytical Foundation

Boyd, Hu & Jagannathan (2005) and Cieslak & Pang (2021) demonstrate that identical macro surprises flip equity sign across Stock–Bond correlation regimes: under positive ρ_SB (inflation/rates regime), hot prints hurt both equities and bonds, whereas under negative ρ_SB (growth regime), firm growth lifts equities. HAR-RV-J decomposition (Andersen, Bollerslev & Diebold, 2007) tracks how rapidly jump volatility decays post-release.

## Market Impact

Macro surprises colliding with crowded COT positioning (|z| ≥ 1.5) show elevated fade rates when D0 yield retention stalls, whereas regime-aligned surprises with persistent HAR-RV-J variance tend to extend across D+1 through D+5.

## References

- Boyd, Hu & Jagannathan (2005), The Stock Market's Reaction to Unemployment News: Why Bad News Is Usually Good for Stocks, Journal of Finance 60(2)
- Cieslak & Pang (2021), Common Shocks in Stocks and Bonds, Journal of Financial Economics 142(2)
- Andersen, Bollerslev & Diebold (2007), Roughing It Up: Including Jump Components in the Measurement, Modeling, and Forecasting of Return Volatility, Review of Economics and Statistics 89(4)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
