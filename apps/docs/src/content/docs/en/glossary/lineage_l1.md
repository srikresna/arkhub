---
title: "Level L1 — Computed Signal & State"
description: "Final computed composite Z-score and discrete regime state synthesized from L2 inputs."
sidebar:
  label: "lineage_l1"
---

- **Glossary Key**: `lineage_l1`
- **Domain**: `audit`
- **Layer Stage**: `main`

## Definition

Final computed composite Z-score and discrete regime state synthesized from L2 inputs.

## Formula & Specification

```text
L1 = Σ(w_i · s_i · clip(z_i, ±3)) / Σw_i
```

## Analytical Foundation

Glass-Box L1→L4 separation guarantees every top-level composite score can be bit-for-bit reconstructed from its underlying inputs.

## Market Impact

Positive scores support risk assets (RISK-ON); negative scores act as headwinds (RISK-OFF).

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
