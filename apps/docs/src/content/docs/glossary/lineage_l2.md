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

```text
Contribution_i = (w_i / denominator_w) · sign_i · z_i
```

## Analytical Foundation

Explicitly recording role, weight, sign, and denominator_w prevents silent weighting drift and keeps attribution exact when an individual input series is delayed.

## Market Impact

Shows which exact macro series drove today's pillar score shift.

---

[← Back to Glossary Index](/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
