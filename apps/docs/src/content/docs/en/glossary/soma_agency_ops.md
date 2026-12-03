---
title: "Fed SOMA Agency MBS, Desk Outright Ops & 7D Net Issuance"
description: "Tracks the non-Treasury side of the Fed balance sheet (Agency MBS/CMBS), NY Fed Desk outright operations, and trailing 7-day US Treasury marketable net issuance."
sidebar:
  label: "soma_agency_ops"
---

- **Glossary Key**: `soma_agency_ops`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Tracks the non-Treasury side of the Fed balance sheet (Agency MBS/CMBS), NY Fed Desk outright operations, and trailing 7-day US Treasury marketable net issuance.

## Formula & Specification

```text
Net_Issuance_7D = Σ Marketable_Issues_7D − Σ Marketable_Redemptions_7D ($B)
```

## Analytical Foundation

Quantitative tightening combines Treasury roll-offs with Agency MBS runoffs. Simultaneously, net marketable Treasury issuance absorbs private cash into TGA and congests Primary Dealer balance sheets (Vissing-Jorgensen, 2025).

## Market Impact

Heavy net Treasury issuance paired with SOMA/MBS runoff drains private liquidity and pressures duration and risk assets.

## References

- NY Fed System Open Market Account (SOMA) & Outright Operations Reports
- US Treasury Daily Treasury Statement (DTS)
- Vissing-Jorgensen (2025, FRBSF)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
