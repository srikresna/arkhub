---
title: "Dalio Quadrant (Growth × Inflation)"
description: "Bridgewater / Ray Dalio 4-regime map crossing Real Growth (Pillar D) against signed Inflation Heat (Pillar C heat_z): Disinflationary Growth (Goldilocks), Reflation, Stagflation, and Deflationary Contraction."
sidebar:
  label: "dalio_quadrant"
---

- **Term Key**: `dalio_quadrant`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Bridgewater / Ray Dalio 4-regime map crossing Real Growth (Pillar D) against signed Inflation Heat (Pillar C heat_z): Disinflationary Growth (Goldilocks), Reflation, Stagflation, and Deflationary Contraction.

## Formula & Specification

$$
X = Pillar D (CFNAI + Sahm + Claims) \quad \cdot \quad Y = signed heat\_z(Core PCE - 2\%, MCT - 2\%, Trim PCE - 2\%)
$$

## Analytical Foundation

Unlike Pillar C's stability score which uses |π − 2%| (since both overheating and deflation hurt risk stability), the Dalio Y-axis uses signed heat_z (+ = hot inflation above 2%, − = disinflation/deflation) so Deflationary Contraction is never misplotted in the upper half. The X-axis uses the 85-indicator CFNAI + Sahm + Claims composite to avoid weekly noise flips.

## Market Impact

Disinflationary Growth favors growth equities/crypto/bonds; Reflation favors commodities and gold; Stagflation hurts stocks and bonds while gold/energy/cash hold up; Deflationary Contraction favors sovereign duration and safe-haven FX.

## References

- Bridgewater All Weather Framework
- Ilmanen, Maloney & Ross (2014, JPM 40(3))
- Neville, Draaisma, Funnell, Harvey & Van Hemert (2021, Man AHL / JPM)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/) · [`pillar_c`](/glossary/pillar_c/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_compass)
