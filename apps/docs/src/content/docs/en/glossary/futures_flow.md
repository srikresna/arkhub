---
title: "CME Futures Flow (ΔPrice × ΔOpen Interest)"
description: "Four-quadrant daily capital-flow matrix from CME Final VOI crossing settlement price change against Open Interest change."
sidebar:
  label: "futures_flow"
---

- **Glossary Key**: `futures_flow`
- **Domain**: `futures_flow`
- **Layer Stage**: `local`

## Definition

Four-quadrant daily capital-flow matrix from CME Final VOI crossing settlement price change against Open Interest change.

## Formula & Specification

```text
ΔP>0 & ΔOI>0 = New Longs · ΔP>0 & ΔOI<0 = Short Covering · ΔP<0 & ΔOI>0 = New Shorts · ΔP<0 & ΔOI<0 = Long Liq
```

## Analytical Foundation

CME Final VOI (post-clearing) across chronological active maturities separates fresh capital creation (rising OI) from position liquidation/covering (falling OI).

## Market Impact

Trends backed by rising Final OI are durable; rallies on falling OI (short covering) fade faster.

## References

- CME Group Daily Volume & Open Interest (VOI) Clearing Standard

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
