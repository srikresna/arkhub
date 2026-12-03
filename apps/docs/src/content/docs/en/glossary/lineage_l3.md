---
title: "Level L3 — Raw Official Observations & Vintage"
description: "Exact raw numeric observations from official agencies (FRED, NY Fed, Chicago Fed, Treasury, BLS) with release timestamp and revision vintage."
sidebar:
  label: "lineage_l3"
---

- **Glossary Key**: `lineage_l3`
- **Domain**: `audit`
- **Layer Stage**: `raw`

## Definition

Exact raw numeric observations from official agencies (FRED, NY Fed, Chicago Fed, Treasury, BLS) with release timestamp and revision vintage.

## Formula & Specification

```text
As-Of Point-in-Time Filter: release_ts ≤ as_of_date
```

## Analytical Foundation

US macro releases undergo revisions months later. Storing first-print vintages prevents look-ahead bias in historical backtests (audit I-051) so tests mirror real-time trading knowledge.

## Market Impact

Verifies whether score shifts stem from fresh data surprises or retroactive revisions.

## References

- Croushore & Stark (2001, Journal of Econometrics — Real-Time Data Set for Macroeconomists)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
