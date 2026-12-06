---
title: "Level L3: Raw Official Observations & Vintage"
description: "Exact raw numeric observations from official agencies (FRED, NY Fed, Chicago Fed, Treasury, BLS) with release timestamp and revision vintage."
sidebar:
  label: "lineage_l3"
---

- **Term Key**: `lineage_l3`
- **Domain**: `audit`
- **Layer Stage**: `raw`

## Definition

Exact raw numeric observations from official agencies (FRED, NY Fed, Chicago Fed, Treasury, BLS) with release timestamp and revision vintage.

## Formula & Specification

```text
As-Of Point-in-Time Filter: release_date ≤ as_of_date
```

## Analytical Foundation

US macro releases undergo revisions months later. Storing first-print vintages prevents look-ahead bias in historical backtests (audit I-051) so tests mirror real-time trading knowledge.

## Market Impact

Verifies whether score shifts stem from fresh data surprises or retroactive revisions.

## References

- Croushore & Stark (2001, Journal of Econometrics: Real-Time Data Set for Macroeconomists)

## Related Models & Terms

- **Model Specification**: [Anti Look-Ahead Protocol (Strict PIT)](/backtest/protocol/)
- **Related Glossary Terms**: [`lineage_l1`](/glossary/lineage_l1/) · [`lineage_l2`](/glossary/lineage_l2/) · [`lineage_l4`](/glossary/lineage_l4/) · [`djks_event_jump`](/glossary/djks_event_jump/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_events_audit)
