---
title: "Global Central Bank Liquidity in USD (Fed + ECB + BoJ)"
description: "USD-normalized aggregate balance sheet of major central banks (Fed, ECB, and Bank of Japan) converted via official H.10 FX rates (DEXUSEU, DEXJPUS), tracked via its 13-week dollar impulse."
sidebar:
  label: "g4_global_liquidity"
---

- **Term Key**: `g4_global_liquidity`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

USD-normalized aggregate balance sheet of major central banks (Fed, ECB, and Bank of Japan) converted via official H.10 FX rates (DEXUSEU, DEXJPUS), tracked via its 13-week dollar impulse.

## Formula & Specification

$$
Global\_Liq\_USD(\$B) = WALCL/1000 + (ECBASSETSW \times  DEXUSEU)/1000 + (JPNASSETS \times  100 / DEXJPUS)/1000
$$

## Analytical Foundation

Global risk assets respond to combined cross-border central bank balance sheets in USD terms, including FX translation effects from EUR and JPY. Because daily PBoC total assets are not ingested, the composite explicitly reports G3 (Fed+ECB+BoJ) USD liquidity alongside PBoC gold reserve overlays.

## Market Impact

Positive 13-week impulses (> +$150B) fuel BTC, ETH, gold, and global equities; contractions (< −$150B) tighten global risk appetite.

## References

- CrossBorder Capital Global Liquidity Framework
- BIS Global Liquidity Indicators (GLI)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_global)
