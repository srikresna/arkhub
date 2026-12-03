---
title: "Federal Reserve FCI-G (Financial Conditions Impulse on Growth)"
description: "Official Federal Reserve Board index translating changes across 7 financial variables directly into expected percentage-point headwinds (+) or tailwinds (−) to US real GDP growth over the next year."
sidebar:
  label: "fed_fcig"
---

- **Glossary Key**: `fed_fcig`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Official Federal Reserve Board index translating changes across 7 financial variables directly into expected percentage-point headwinds (+) or tailwinds (−) to US real GDP growth over the next year.

## Formula & Specification

```text
FCI-G > 0 = Kondisi Keuangan Mengerem PDB (Headwind, pp) · FCI-G < 0 = Mendorong PDB (Tailwind, pp)
```

## Analytical Foundation

Built by Ajello et al. (2023, Federal Reserve FEDS Notes) using dynamic FRB/US macro-model multipliers across 7 asset prices (FFR, 10Y UST, 30Y Mortgage, BBB yields, Equities, House Prices, Dollar), yielding explicit GDP-growth impulse units.

## Market Impact

Positive FCI-G readings represent measurable GDP growth drags; negative readings indicate financial conditions actively boosting growth.

## References

- Ajello, Cavallo, Favara, Peterman, Schindler & Sinha (2023, Federal Reserve FEDS Notes — A New Index to Measure U.S. Financial Conditions)

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
