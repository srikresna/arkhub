---
title: "IMF COFER FX Reserve Shares & IRFCL Central Bank Gold"
description: "International Monetary Fund (IMF) sovereign reserve-allocation datasets combining quarterly Currency Composition of Official Foreign Exchange Reserves (COFER, tracking allocated USD, EUR, JPY, GBP, and CNY reserve shares) with monthly International Reserves and Foreign Currency Liquidity (IRFCL) physical central bank gold holdings in metric tonnes across major sovereign buyers."
sidebar:
  label: "imf_cofer_irfcl"
---

- **Term Key**: `imf_cofer_irfcl`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

International Monetary Fund (IMF) sovereign reserve-allocation datasets combining quarterly Currency Composition of Official Foreign Exchange Reserves (COFER, tracking allocated USD, EUR, JPY, GBP, and CNY reserve shares) with monthly International Reserves and Foreign Currency Liquidity (IRFCL) physical central bank gold holdings in metric tonnes across major sovereign buyers.

## Formula & Specification

$$
Share_{USD} = Reserves_{USD} / Reserves_{Allocated} \quad \cdot \quad \Delta Gold_{12M} = \Sigma _{c} (Gold_{c,t} - Gold_{c,t-12})
$$

## Analytical Foundation

Central bank reserve diversification unfolds over multi-year structural horizons shaped by sanctions risk, balance-of-payments hedging, and sovereign portfolio optimization (Arslanalp, Eichengreen & Simpson-Bell, 2022). Monitoring COFER currency shares alongside IRFCL physical gold tonnage across China, India, Poland, and emerging-market central banks quantifies secular non-USD reserve accumulation directly from official statistical filings while tracking country gold valuation bases (mark-to-market vs historical cost).

## Market Impact

Gradual erosion of COFER USD reserve share paired with persistent multi-quarter IRFCL sovereign gold accumulation establishes a structural physical bid under XAUUSD that can decouple gold from traditional US real-yield correlations.

## References

- International Monetary Fund (IMF), Currency Composition of Official Foreign Exchange Reserves (COFER)
- International Monetary Fund (IMF), International Reserves and Foreign Currency Liquidity (IRFCL) SDMX 3.0
- Arslanalp, Eichengreen & Simpson-Bell (2022), The Stealth Erosion of Dollar Dominance and the Rise of Nontraditional Reserve Currencies, IMF Working Paper 22/58

## Related Models & Terms

- **Model Specification**: [Seasonality, GLI Cycle & Divergence](/quant/seasonality-gli-divergence/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_global)
