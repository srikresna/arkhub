---
title: "Fed Net Liquidity (WALCL − TGA − ON RRP)"
description: "Effective dollar liquidity ($B) circulating in financial markets after subtracting the Treasury General Account (TGA) and Overnight Reverse Repo (ON RRP) balances from Federal Reserve total assets (WALCL)."
sidebar:
  label: "net_liquidity"
---

- **Term Key**: `net_liquidity`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Effective dollar liquidity ($B) circulating in financial markets after subtracting the Treasury General Account (TGA) and Overnight Reverse Repo (ON RRP) balances from Federal Reserve total assets (WALCL).

## Formula & Specification

$$
NetLiq(\$B) = WALCL(\$M)/1000 - TGA(\$M)/1000 - RRP(\$B) \quad \cdot \quad Pillar E: \Delta 13w z-score (260w)
$$

## Analytical Foundation

From the Federal Reserve H.4.1 balance-sheet identity, Bank Reserves ≈ WALCL − Currency − TGA − ON RRP. TGA rebuilds or RRP inflows drain market reserves dollar-for-dollar even when WALCL is static. Fed research (Lopez-Salido & Vissing-Jorgensen, 2023/2025) links reserve supply and TGA swings directly to funding spreads and risk-asset liquidity.

## Market Impact

Positive 13-week Net Liquidity impulses strongly lift BTC, ETH, and Nasdaq; sharp drains (QT plus heavy TGA rebuilds) tighten liquidity and raise high-beta drawdown risk.

## References

- Federal Reserve Statistical Release H.4.1 (Factors Affecting Reserve Balances)
- Lopez-Salido & Vissing-Jorgensen (2023/2025, Federal Reserve Board / NBER)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_global)
