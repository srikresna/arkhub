---
title: "Japan MoF Weekly Cross-Border Flows & BoJ Monetary Base"
description: "High-frequency Japanese capital-account and monetary-policy indicators from the Ministry of Finance (MoF) Weekly International Transactions in Securities report (net Japanese institutional purchases or repatriation of foreign bonds and equities in ¥100M / ¥B) paired with Bank of Japan (BoJ) uncollateralized overnight call rates and Monetary Base year-over-year growth."
sidebar:
  label: "mof_jp_weekly_flows"
---

- **Term Key**: `mof_jp_weekly_flows`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

High-frequency Japanese capital-account and monetary-policy indicators from the Ministry of Finance (MoF) Weekly International Transactions in Securities report (net Japanese institutional purchases or repatriation of foreign bonds and equities in ¥100M / ¥B) paired with Bank of Japan (BoJ) uncollateralized overnight call rates and Monetary Base year-over-year growth.

## Formula & Specification

$$
NetOutflow_{4w} = \Sigma _{w=t-3}^{t} (Bonds_{Out,w} + Equities_{Out,w}) \quad \cdot \quad \Delta MB_{YoY} = (MB_{t} / MB_{t-12}) - 1
$$

## Analytical Foundation

Japanese life insurers, pension funds, and trust banks form the largest global net creditor investor base in US Treasuries and European sovereign debt. When FX-hedged foreign bond yields lose attractiveness relative to domestic JGB yields due to BoJ policy normalization or higher cross-currency hedging costs, sustained MoF weekly foreign bond sales (negative outward flow) signal structural capital repatriation into JPY.

## Market Impact

Multi-week net foreign bond liquidation by Japanese institutions (negative outward = repatriation) alongside decelerating BoJ Monetary Base growth exerts upward pressure on long-end US Treasury yields and strengthens JPY, creating headwinds for leveraged carry trades and global risk assets.

## References

- Ministry of Finance Japan (MoF), Weekly Reports on International Transactions in Securities
- Bank of Japan (BoJ), Monetary Base & Uncollateralized Overnight Call Rate Statistics
- Bank for International Settlements (BIS) Quarterly Review (2024), Yen Carry Trades and Cross-Border Institutional Rebalancing

## Related Models & Terms

- **Model Specification**: [Structural Diagnostics (BSADF & BIS-105)](/quant/diagnostics-2025/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_global)
