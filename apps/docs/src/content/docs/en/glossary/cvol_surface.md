---
title: "CME CVOL Surface (ATM Vol · Skew · UpVar/DnVar · Convexity)"
description: "Official CME Group 30-day implied volatility indices across Rates, Metals, Energy, and FX options decomposing total variance into Upside Variance (UpVar), Downside Variance (DnVar), Skew, and tail Convexity."
sidebar:
  label: "cvol_surface"
---

- **Glossary Key**: `cvol_surface`
- **Domain**: `futures_flow`
- **Layer Stage**: `local`

## Definition

Official CME Group 30-day implied volatility indices across Rates, Metals, Energy, and FX options decomposing total variance into Upside Variance (UpVar), Downside Variance (DnVar), Skew, and tail Convexity.

## Formula & Specification

```text
Skew = UpVar − DnVar · Convexity = CVOL / ATM (>1.0 = premi ekor gemuk / fat tails)
```

## Analytical Foundation

Unlike equity-only VIX, CME's model-free CVOL framework extracts variance directly from listed options on Treasuries, Metals, Energy, and FX. Positive skew (UpVar > DnVar) indicates call-side upside panic, while negative skew signals heavier downside put hedging.

## Market Impact

Strong call skew in GCVL/CLVL confirms upside hedging demand; rising Convexity and Treasury CVOL signal cross-asset volatility stress.

## References

- CME Group Volatility Index (CVOL) Whitepaper & Methodology

---

[← Back to Glossary Index](/en/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)
