---
title: "FX Carry-Crash Veto Gate (RQ-09b · Menkhoff–Brunnermeier)"
description: "Tail-risk protection overlay for G8 carry pairs (AUD/NZD/CAD against JPY/CHF/USD plus USDJPY/USDCHF) that triggers a veto warning whenever global volatility or funding stress spikes (OFR FSI ≥ +2.0, VIX ≥ 28, MOVE ≥ 120, or XCCY USD_SHORTAGE)."
sidebar:
  label: "fx_carry_crash_gate"
---

- **Term Key**: `fx_carry_crash_gate`
- **Domain**: `quant`
- **Layer Stage**: `main`

## Definition

Tail-risk protection overlay for G8 carry pairs (AUD/NZD/CAD against JPY/CHF/USD plus USDJPY/USDCHF) that triggers a veto warning whenever global volatility or funding stress spikes (OFR FSI ≥ +2.0, VIX ≥ 28, MOVE ≥ 120, or XCCY USD_SHORTAGE).

## Formula & Specification

$$
CarryVeto = IsCarryPair(sym) \land  (OFR\_FSI \ge  2.0 \lor  VIX \ge  28 \lor  MOVE \ge  120 \lor  XCCY\_SHORTAGE)
$$

## Analytical Foundation

Brunnermeier, Nagel & Pedersen (2008) and Menkhoff et al. (2012) establish that FX carry returns exhibit severe negative crash skewness ('up the stairs, down the elevator'): surging global volatility and dollar funding stress wipe out months of interest-rate carry within days. Currently flagged DISPLAY_ONLY_RQ09_V2 after the 27-year strict-PIT RQ-09v2 audit completed with 0/25 meeting DSR > 0.95 & q < 0.05.

## Market Impact

When the Carry-Crash gate activates, avoid initiating fresh longs on high-beta carry crosses such as AUDJPY, NZDJPY, or CADJPY even when nominal interest differentials remain wide.

## References

- Brunnermeier, Nagel & Pedersen (2008), Carry Trades and Currency Crashes, NBER Macroeconomics Annual 23
- Menkhoff, Sarno, Schmeling & Schrimpf (2012), Journal of Finance 67(2)

## Related Models & Terms

- **Model Specification**: [G8 FX & Central Banks Desk (I-102)](/desks/g8-fx-central-banks/)
- **Related Glossary Terms**: [`meucci_pca_neff`](/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/glossary/macro_fair_value_z/) · [`rv_pair_matrix`](/glossary/rv_pair_matrix/) · [`nelson_siegel_fx_curve`](/glossary/nelson_siegel_fx_curve/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_global_fx)
