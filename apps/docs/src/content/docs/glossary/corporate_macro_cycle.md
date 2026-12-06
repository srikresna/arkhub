---
title: "Corporate Macro Cycle (Altman-Z, EPS Revisions, Buybacks, AI CapEx & Transcript NLP)"
description: "Bottom-up aggregate of S&P 500 corporate balance-sheet health and earnings momentum: non-financial Altman Z-Score distress share, analyst EPS revision diffusion, trailing buyback volume, hyperscaler AI CapEx, Greater China revenue exposure, and bellwether earnings-call transcript NLP tone."
sidebar:
  label: "corporate_macro_cycle"
---

- **Term Key**: `corporate_macro_cycle`
- **Domain**: `insider`
- **Layer Stage**: `local`

## Definition

Bottom-up aggregate of S&P 500 corporate balance-sheet health and earnings momentum: non-financial Altman Z-Score distress share, analyst EPS revision diffusion, trailing buyback volume, hyperscaler AI CapEx, Greater China revenue exposure, and bellwether earnings-call transcript NLP tone.

## Formula & Specification

$$
EPS\_Diffusion = (Up - Down) / Total \times  100\% \quad \cdot \quad Distress_\% = Count(AltmanZ < 1.81) / NonFin\_Sample \times  100\%
$$

## Analytical Foundation

Top-down macro releases lag by 1–3 months, whereas corporate filings and EPS revisions capture margins, solvency, and capital expenditure directly from issuer balance sheets. Altman Z-Score (Altman, 1968) screens non-financial solvency stress, EPS revision diffusion leads earnings-cycle inflections, and transcript theme tracking quantifies management commentary on tariffs, margins, and CapEx.

## Market Impact

Positive EPS revision diffusion paired with strong buybacks and AI CapEx sustains ES1/NQ1 uptrends; rising Altman-Z distress or surging recession/tariff mentions weigh on cyclicals and credit.

## References

- Altman (1968, Journal of Finance: Financial Ratios, Discriminant Analysis and the Prediction of Corporate Bankruptcy)
- Loughran & McDonald (2011, Journal of Finance: Textual Analysis in Financial Disclosures)

## Related Models & Terms

- **Model Specification**: [39-Asset IMPACT Matrix & I-075](/models/impact-matrix/)
- **Related Glossary Terms**: [`sec_insider`](/glossary/sec_insider/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=flow_equity)
