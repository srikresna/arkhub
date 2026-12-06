---
title: "Level L1: Computed Signal & State"
description: "Final computed composite Z-score and discrete regime state synthesized from L2 inputs."
sidebar:
  label: "lineage_l1"
---

- **Term Key**: `lineage_l1`
- **Domain**: `audit`
- **Layer Stage**: `main`

## Definition

Final computed composite Z-score and discrete regime state synthesized from L2 inputs.

## Formula & Specification

$$
L1 = \Sigma (w_i \quad \cdot \quad s_i \quad \cdot \quad clip(z_i, ±3)) / \Sigma w_i
$$

## Analytical Foundation

Glass-Box L1→L4 separation guarantees every top-level composite score can be bit-for-bit reconstructed from its underlying inputs.

## Market Impact

Positive scores support risk assets (RISK-ON); negative scores act as headwinds (RISK-OFF).

## Related Models & Terms

- **Model Specification**: [Anti Look-Ahead Protocol (Strict PIT)](/backtest/protocol/)
- **Related Glossary Terms**: [`lineage_l2`](/glossary/lineage_l2/) · [`lineage_l3`](/glossary/lineage_l3/) · [`lineage_l4`](/glossary/lineage_l4/) · [`djks_event_jump`](/glossary/djks_event_jump/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_events_audit)
