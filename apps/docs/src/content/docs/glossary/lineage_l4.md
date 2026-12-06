---
title: "Level L4: Official Source Freshness Audit"
description: "Audit trail recording the latest official source update timestamp, recorded observation count, and freshness status against each agency's release cadence."
sidebar:
  label: "lineage_l4"
---

- **Term Key**: `lineage_l4`
- **Domain**: `audit`
- **Layer Stage**: `raw`

## Definition

Audit trail recording the latest official source update timestamp, recorded observation count, and freshness status against each agency's release cadence.

## Formula & Specification

```text
Freshness Check: now_utc − last_verified_update ≤ release_cadence
```

## Analytical Foundation

In quantitative macro analysis, silent staleness is more dangerous than missing data because outdated figures appear valid. L4 verifies official source freshness before sizing risk.

## Market Impact

If L4 flags a release delay, verify the parent pillar before sizing risk.

## Related Models & Terms

- **Model Specification**: [Anti Look-Ahead Protocol (Strict PIT)](/backtest/protocol/)
- **Related Glossary Terms**: [`lineage_l1`](/glossary/lineage_l1/) · [`lineage_l2`](/glossary/lineage_l2/) · [`lineage_l3`](/glossary/lineage_l3/) · [`djks_event_jump`](/glossary/djks_event_jump/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_events_audit)
