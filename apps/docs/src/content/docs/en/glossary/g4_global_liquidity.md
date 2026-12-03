---
title: "Global Central Bank Liquidity in USD (Fed + ECB + BoJ)"
description: "USD-normalized aggregate balance sheet of major central banks (Fed, ECB, and Bank of Japan) converted via official H.10 FX rates (DEXUSEU, DEXJPUS), tracked via its 13-week dollar impulse."
sidebar:
  label: "g4_global_liquidity"
---

- **Glossary Key**: `g4_global_liquidity`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

USD-normalized aggregate balance sheet of major central banks (Fed, ECB, and Bank of Japan) converted via official H.10 FX rates (DEXUSEU, DEXJPUS), tracked via its 13-week dollar impulse.

## Formula & Specification

```text
Global_Liq_USD($B) = WALCL/1000 + (ECBASSETSW × DEXUSEU)/1000 + (JPNASSETS × 100 / DEXJPUS)/1000
```

## Analytical Foundation

Global risk assets respond to combined cross-border central bank balance sheets in USD terms, including FX translation effects from EUR and JPY. Because daily PBoC total assets are not ingested, the composite explicitly reports G3 (Fed+ECB+BoJ) USD liquidity alongside PBoC gold reserve overlays.

## Market Impact

Positive 13-week impulses (> +$150B) fuel BTC, ETH, gold, and global equities; contractions (< −$150B) tighten global risk appetite.

## References

- CrossBorder Capital Global Liquidity Framework
- BIS Global Liquidity Indicators (GLI)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
