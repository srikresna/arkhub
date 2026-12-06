---
title: "Anti Look-Ahead Protocol (Strict PIT)"
description: "Point-in-time evaluation methodology: ALFRED first-print vintages, official publication lags, Newey-West HAC, block bootstrap, BH-FDR, and D=0 vs D+1 checks."
---

## Evaluation Scope & PIT Coverage

| Dimension | Verified Value |
|---|---|
| Evaluation Mode | Strict Point-in-Time (Zero Look-Ahead) |
| Long History Span | `1973-01-01` .. `2026-12-01` (**13,535** business days) |
| Phase 1+2 Overlap Span | `2026-09-02` .. `2026-12-01` (**61** business days) |
| ALFRED First-Print Observations | **52,835** |
| Lag-Modeled Observations | **201,422** |
| Bootstrap Resamples | `D=0`: **500×** · `D+1`: **200×** (seed `42`) |

## Core Statistical Gates

```mermaid
flowchart LR
  RAW["Official Releases<br/>ALFRED First-Print + Lag Gate"] --> ASOF["As-Of Market Snapshot<br/>release_ts <= eval_ts"]
  ASOF --> EXEC["Execution Horizons<br/>D=0 Close & D+1 Lagged"]
  EXEC --> GATES["Statistical Gates<br/>Newey-West HAC + Block Bootstrap<br/>+ BH-FDR (q < 0.05)"]
  GATES --> CLASS["Verdict Classification<br/>CONFIRMED_EDGE | IMPROVED | NOISE"]
```

$$
\widehat{\operatorname{Var}}_{\text{HAC}} = \hat{\gamma}_0 + 2\sum_{\ell=1}^{L}\left(1 - \frac{\ell}{L+1}\right)\hat{\gamma}_\ell, \qquad q_{(i)} = \min_{k \ge i}\left(\frac{m}{k}\,p_{(k)}\right)
$$

### Strict As-Of Point-in-Time (PIT) Join

```text
official release timestamp ≤ t (52.835 first-print ALFRED) | ts + official publication lag schedule ≤ t (201.422 lag-modeled)
```

On evaluation date t, only prints actually published on or before t are visible. Future revisions never leak, and historical prices are deterministically deduplicated (D-026) excluding quarantined anomaly records.

**Reference:** Federal Reserve Bank of St. Louis ALFRED Vintages · D-005 · D-026

### Newey-West HAC t-stat & p-value

```text
Var_HAC = γ_0 + 2 Σ_{l=1..L} (1 − l/(L+1)) · γ_l, bandwidth L = H (horizon 5d/20d/60d)
```

Corrects autocorrelation and heteroskedasticity induced by overlapping forward returns so p-values are never artificially inflated.

**Reference:** Newey & West (1987), Econometrica 55(3)

### Circular Block Bootstrap (500× D=0 · 200× D+1)

```text
Resample contiguous blocks of length b ≈ H over 500 draws to test Sharpe & mean return against fat tails
```

Resamples contiguous date blocks to preserve volatility clustering and fat tails while testing whether Sharpe exceeds random chance.

**Reference:** Politis & Romano (1992; 1994), Journal of the American Statistical Association

### Non-Overlapping Subsample

```text
Subsample every H-th business day (step = 5, 20, or 60) → zero return overlap
```

Samples strictly every H-th trading day with zero return overlap as an independent check alongside HAC.

**Reference:** Hodrick (1992), Review of Financial Studies

### Spearman Rank IC & Benjamini-Hochberg FDR

```text
IC = ρ_s(signal_t, R_{t,H}) | BH-FDR q_(i) = min_{k≥i} (m/k · p_(k))
```

Non-parametric rank correlation measures monotonic predictive power, while BH-FDR controls false discovery rates across simultaneous multi-asset and multi-driver tests.

**Reference:** Benjamini & Hochberg (1995), JRSS-B 57(1) · Grinold & Kahn (2000)

### Drop-One Ablation (ΔSharpe) & D=0 vs D+1 Execution Sensitivity

```text
ΔSharpe_k = Sharpe_full − Sharpe_{without k} (on driver k presence mask) | R_{t,H} = (P_{t+lag+H} − P_{t+lag}) / P_{t+lag}
```

Measures each driver's marginal Sharpe contribution strictly on active presence days, and reruns every strategy entering 1 trading day later (D+1) to rule out close-execution illusions.

**Reference:** ΦARK WATCH I-074 & I-075 Calibration Protocol

## Official Publication Lag Schedule

For macro series without ALFRED first-print vintages, the point-in-time evaluation enforces `observation_date + publication_lag <= evaluation_date` so future releases never leak into historical tests.

| Series ID | Enforced Lag |
|---|---:|
| `GLOBAL:BIS_CREDIT_GAP_US` | 240 days |
| `NYFED:HLW_RSTAR` | 150 days |
| `FRED:DRTSCILM` | 135 days |
| `FRED:GDPNOW` | 120 days |
| `FRED:CFNAIMA3` | 60 days |
| `FRED:DALLAS_TRIM_12M` | 60 days |
| `FRED:PCEPILFE` | 60 days |
| `FRED:NEWORDER` | 56 days |
| `FEDBOARD:EBP` | 45 days |
| `FEDBOARD:EBP_RECPROB` | 45 days |
| `FEDBOARD:GZ_SPREAD` | 45 days |
| `FRED:CPIAUCSL` | 45 days |
| `FRED:SAHMREALTIME` | 37 days |
| `CLEVE:EXPINF_1Y` | 35 days |
| `FRED:JPNASSETS` | 35 days |
| `NYFED:MCT` | 35 days |
| `EODHD:CMDI` | 21 days |
| `FEDBOARD:FCIG_1YR` | 20 days |
| `FEDBOARD:FCIG_3YR` | 20 days |
| `FRED:CCSA` | 12 days |
| `FRED:TOTBKCR` | 8 days |
| `FRED:TOTLL` | 8 days |
| `FRED:DEXJPUS` | 7 days |
| `FRED:DEXUSEU` | 7 days |
| `GEO:GPRD` | 7 days |
| `FRED:ANFCI` | 5 days |
| `FRED:ICSA` | 5 days |
| `FRED:ECBASSETSW` | 4 days |
| `FRED:DEXCHUS` | 3 days |
| `EODHD:FS_EFFR_SOFR` | 1 day |
| `EODHD:FS_EFFR_TARGET_MID` | 1 day |
| `EODHD:FS_OBFR_EFFR` | 1 day |
| `EODHD:FS_SOFR_TARGET_LOWER` | 1 day |
| `EODHD:FS_TARGET_UPPER_SOFR` | 1 day |
| `EODHD:FS_TGCR_BGCR` | 1 day |
| `FISCAL:TGA_DAILY` | 1 day |
| `FRED:BAMLH0A0HYM2` | 1 day |
| `FRED:COMPOUT` | 1 day |
| `FRED:DCPF3M` | 1 day |
| `FRED:DFF` | 1 day |
| `FRED:DTWEXBGS` | 1 day |
| `FRED:RRPONTSYD` | 1 day |
| `FRED:SOFR` | 1 day |
| `FRED:WALCL` | 1 day |
| `FRED:WRESBAL` | 1 day |
| `GLOBAL:POLICY_BOJ` | 1 day |
| `GLOBAL:YIELD_2Y_DE` | 1 day |
| `GLOBAL:YIELD_2Y_UK` | 1 day |
| `NYFED:ACMTP10` | 1 day |
| `OFR:FSI_TOTAL` | 1 day |
| `CBOE:SKEW` | 0 days |
| `CBOE:VIX6M` | 0 days |
| `CBOE:VIX9D` | 0 days |
| `FRED:DFII10` | 0 days |
| `FRED:DGS10` | 0 days |
| `FRED:DGS2` | 0 days |
| `FRED:DPCREDIT` | 0 days |
| `FRED:ECBDFR` | 0 days |
| `FRED:GVZCLS` | 0 days |
| `FRED:IORB` | 0 days |
| `FRED:OVXCLS` | 0 days |
| `FRED:T10Y3M` | 0 days |
| `FRED:VIXCLS` | 0 days |
| `FRED:VXNCLS` | 0 days |
| `FRED:VXVCLS` | 0 days |
| `GLOBAL:POLICY_BOE` | 0 days |
| `GLOBAL:YIELD_2Y_JP` | 0 days |
| `NYFED:SRF_TOTAL` | 0 days |
| `YAHOO:MOVE` | 0 days |

[Inspect Live Walk-Forward Signal Audit in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)
