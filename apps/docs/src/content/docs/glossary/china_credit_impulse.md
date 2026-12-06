---
title: "BIS China Credit Impulse (WS_TC) & OECD Composite Leading Indicators (terminal inspection tool)"
description: "Global industrial-cycle and commodity-demand indicators pairing Bank for International Settlements China private non-financial credit-to-GDP (WS_TC v2.0, whose second difference Δ² defines the credit impulse under a strict +90-day PIT lag) with monthly OECD Composite Leading Indicators (terminal inspection tool) across the US, China, UK, Japan, G20, and Eurozone (G4E)."
sidebar:
  label: "china_credit_impulse"
---

- **Term Key**: `china_credit_impulse`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Global industrial-cycle and commodity-demand indicators pairing Bank for International Settlements China private non-financial credit-to-GDP (WS_TC v2.0, whose second difference Δ² defines the credit impulse under a strict +90-day PIT lag) with monthly OECD Composite Leading Indicators (terminal inspection tool) across the US, China, UK, Japan, G20, and Eurozone (G4E).

## Formula & Specification

$$
CreditImpulse_{CN,t} = \Delta _4(CreditGDP_t) - \Delta _4(CreditGDP_{t-1}) \quad \cdot \quad CLI_{100} = Trend-Restored Amplitude-Adjusted Cycle
$$

## Analytical Foundation

Biggs, Mayer & Pick (2010) establish that real aggregate demand and fixed-asset investment respond to changes in new credit flow (credit impulse, the second derivative of credit-to-GDP) rather than debt levels alone. Because China accounts for over half of global copper and industrial-metals demand, turns in China's credit impulse paired with OECD terminal inspection tool inflections around 100 lead industrial commodities and cyclical FX by 2–3 quarters.

## Market Impact

An inflection higher in China's credit impulse alongside rising OECD terminal inspection tool CHN and G20 creates a structural tailwind for copper (HG1), silver (XAGUSD), energy, and cyclical FX; simultaneous contraction weighs on industrial metals and supports defensive USD strength.

## References

- Bank for International Settlements (BIS), Total Credit Statistics (WS_TC v2.0)
- OECD Main Economic Indicators, Composite Leading Indicators (DF_CLI)
- Biggs, Mayer & Pick (2010), Credit and Economic Recovery: Demystifying Phoenix Miracles, SSRN 1595980

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
