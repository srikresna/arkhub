---
title: "Fed SOMA Agency MBS, Desk Outright Ops & 7D Net Issuance"
description: "Tracks the non-Treasury side of the Fed balance sheet (Agency MBS/CMBS), NY Fed Desk outright operations, and trailing 7-day US Treasury marketable net issuance."
sidebar:
  label: "soma_agency_ops"
---

- **Term Key**: `soma_agency_ops`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Tracks the non-Treasury side of the Fed balance sheet (Agency MBS/CMBS), NY Fed Desk outright operations, and trailing 7-day US Treasury marketable net issuance.

## Formula & Specification

$$
Net\_Issuance\_7D = \Sigma  Marketable\_Issues\_7D - \Sigma  Marketable\_Redemptions\_7D (\$B)
$$

## Analytical Foundation

Quantitative tightening combines Treasury roll-offs with Agency MBS runoffs. Simultaneously, net marketable Treasury issuance absorbs private cash into TGA and congests Primary Dealer balance sheets (Vissing-Jorgensen, 2025).

## Market Impact

Heavy net Treasury issuance paired with SOMA/MBS runoff drains private liquidity and pressures duration and risk assets.

## References

- NY Fed System Open Market Account (SOMA) & Outright Operations Reports
- US Treasury Daily Treasury Statement (DTS)
- Vissing-Jorgensen (2025, FRBSF)

## Related Models & Terms

- **Model Specification**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=liq_fiscal)
