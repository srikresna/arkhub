---
title: "Level L4 — Direct Provider Fetch Audit Log"
description: "Operational audit trail recording exact server fetch timestamp, rows ingested, latency (ms), and HTTP status."
sidebar:
  label: "lineage_l4"
---

- **Glossary Key**: `lineage_l4`
- **Domain**: `audit`
- **Layer Stage**: `raw`

## Definition

Operational audit trail recording exact server fetch timestamp, rows ingested, latency (ms), and HTTP status.

## Formula & Specification

```text
Freshness Check: now_utc − last_ok_fetch_ts ≤ cadence_sla
```

## Analytical Foundation

In production quant systems, silent staleness is more dangerous than missing data because stale figures appear valid. L4 verifies pipeline operational health before capital decisions.

## Market Impact

If L4 flags errors or staleness, verify the parent pillar before sizing risk.

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
