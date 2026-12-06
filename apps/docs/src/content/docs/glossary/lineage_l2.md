---
title: "Level L2: Component Recipe, Weights & Signs"
description: "Official series feeding L1 with role (z, state, display), exact weight, directional sign (+1 / −1), and rolling lookback window."
sidebar:
  label: "lineage_l2"
---

- **Term Key**: `lineage_l2`
- **Domain**: `audit`
- **Layer Stage**: `local`

## Definition

Official series feeding L1 with role (z, state, display), exact weight, directional sign (+1 / −1), and rolling lookback window.

## Formula & Specification

$$
Contribution_i = (w_i / denominator\_w) \quad \cdot \quad sign_i \quad \cdot \quad z_i
$$

## Analytical Foundation

Explicitly recording role, weight, sign, and denominator_w prevents silent weighting drift and keeps attribution exact when an individual input series is delayed.

## Market Impact

Shows which exact macro series drove today's pillar score shift.

## Related Models & Terms

- **Model Specification**: [Anti Look-Ahead Protocol (Strict PIT)](/backtest/protocol/)
- **Related Glossary Terms**: [`lineage_l1`](/glossary/lineage_l1/) · [`lineage_l3`](/glossary/lineage_l3/) · [`lineage_l4`](/glossary/lineage_l4/) · [`djks_event_jump`](/glossary/djks_event_jump/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=quant_events_audit)
