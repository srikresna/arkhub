---
title: "US 10Y Nominal Treasury Yield (FRED:DGS10)"
description: "Daily 10-year US Constant Maturity Treasury nominal yield published by the US Treasury / Federal Reserve H.15 and ingested via FRED:DGS10."
sidebar:
  label: "us10y_nominal"
---

- **Term Key**: `us10y_nominal`
- **Domain**: `macro`
- **Layer Stage**: `raw`

## Definition

Daily 10-year US Constant Maturity Treasury nominal yield published by the US Treasury / Federal Reserve H.15 and ingested via FRED:DGS10.

## Formula & Specification

$$
DGS10 = Expected\_Short\_Rate\_10Y + ACMTP10 \approx  DFII10 + T10YIE
$$

## Analytical Foundation

The 10Y Treasury anchors US 30-year mortgages, corporate bond pricing, and global DCF equity discount rates. Importantly, this terminal never relies solely on 10Y: Pillar A tracks 2Y repricing and 10Y−3M slope, Pillar B decomposes 10Y into TIPS real yield and ACM term premium, and the full 1.5M–30Y curve is exposed across panels.

## Market Impact

Rapid DGS10 spikes (> +30 bp over weeks) compress equity multiples and lift USD; orderly declines amid stable growth support equities and gold.

## References

- Federal Reserve Statistical Release H.15: Selected Interest Rates
- US Department of the Treasury Daily Par Yield Curve Methodology

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
