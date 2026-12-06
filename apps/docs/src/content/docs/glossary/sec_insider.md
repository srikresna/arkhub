---
title: "SEC Form 4: Corporate Insider Transactions"
description: "Mandatory SEC filings within 2 business days whenever officers or directors buy (code P) or sell (code S) company shares on the open market."
sidebar:
  label: "sec_insider"
---

- **Term Key**: `sec_insider`
- **Domain**: `insider`
- **Layer Stage**: `raw`

## Definition

Mandatory SEC filings within 2 business days whenever officers or directors buy (code P) or sell (code S) company shares on the open market.

## Formula & Specification

```text
Open-Market Buy/Sell Ratio (Code P vs Code S, excluding option grants/10b5-1)
```

## Analytical Foundation

Empirical finance literature (Lakonishok & Lee, 2001, RFS; Cohen, Malloy & Pomorski, 2012, JF) shows insider sales are frequently routine/tax-driven, whereas open-market purchases (especially multi-executive cluster buys) carry informative valuation signals.

## Market Impact

Multi-executive cluster buying reinforces fundamental conviction; aggregate buy/sell ratios gauge corporate risk appetite.

## References

- Lakonishok & Lee (2001, Review of Financial Studies)
- Cohen, Malloy & Pomorski (2012, Journal of Finance: Decoding Inside Information)

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`corporate_macro_cycle`](/glossary/corporate_macro_cycle/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_equity)
