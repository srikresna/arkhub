---
title: "G8 Central Bank Pricing Matrix & Policy Divergence (8 Central Banks)"
description: "Unified short-end rate pricing matrix across all 8 G8 central banks (Fed, ECB, BoE, BoJ, RBA, BoC, SNB, RBNZ), comparing next-meeting implied bps, 12-month priced path, terminal rate, and policy divergence versus the Fed."
sidebar:
  label: "g7_cb_pricing_matrix"
---

- **Term Key**: `g7_cb_pricing_matrix`
- **Domain**: `macro`
- **Layer Stage**: `main`

## Definition

Unified short-end rate pricing matrix across all 8 G8 central banks (Fed, ECB, BoE, BoJ, RBA, BoC, SNB, RBNZ), comparing next-meeting implied bps, 12-month priced path, terminal rate, and policy divergence versus the Fed.

## Formula & Specification

$$
-ln DF(T_k) = \Sigma _j (n_{k,j}/B) \quad \cdot \quad f_j \quad \cdot \quad Policy\_Div\_vs\_Fed\_bp = Priced\_12M\_CB - Priced\_12M\_Fed
$$

## Analytical Foundation

Each central bank is bootstrapped in its native money-market convention: FedWatch and ECB €STR OIS, BoE SONIA OIS in continuous log-DF space (avoiding the +8–12bp compounding trap), BoJ JSDA TRR ACT/365 with GC-repo specialness flagging, RBA F1/F17 zero-coupon with swap-spread caveat, BoC Valet CORRA/2Y GoC, SNB forward SARON H2–H5 (excluding backward compound H6–H8), and RBNZ OCR/BKBM & NZD Swap curves in continuous log-DF space.

## Market Impact

Shifts in 12M priced policy divergence across the 8 G8 central banks are the primary structural driver of major FX trends (EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, NZDUSD) and all G8 crosses.

## References

- Bank of England Yield Curve & OIS Methodology
- ECB €STR Forward Curve Bootstrapping
- Reserve Bank of Australia Statistical Tables F1 & F17
- Reserve Bank of New Zealand (RBNZ) OCR, BKBM & NZD Swap Curve Statistics

## Related Models & Terms

- **Model Specification**: [Decision Architecture, GEX/CTA, Fair-Value & CRO Risk](/quant/decision-derivatives-cro/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=macro_rates)
