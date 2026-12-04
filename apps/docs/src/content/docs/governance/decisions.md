---
title: "Active Decisions & Superseded Archive"
description: "Auditable record of active model, data-policy, and analytical methodology decisions alongside superseded and rejected items."
---

## Active Methodology & Data Decisions

### I-083: Layer 1B (Daily Policy & Liquidity Pulse), Layer 2B (Exact Shapley R² + Fast Daily Bias 1–5D), OFR DVP Repo & London–NY Session Refresh

- **Date**: `2026-12-03` · **Category**: `MODEL` · **Status**: `PARTIAL`

**Summary:** Added Tier-0 OFR Short-Term Funding Monitor official data feed (OFR:REPO_DVP_RATE & OFR:REPO_DVP_VOL), Treasury auction offering_amt/total_accepted + FedWatch d5, PDFTR-USTET dealer fails, Layer 1B builders (Daily Policy Pulse + 60d Jarociński–Karadi shock & Daily Liquidity Plumbing + conditional 5bd cash-drain), Layer 2B builders (D=0 Exact Shapley R² + 18d EWMA beta with lag-0 DXY & own-vol exclusion, separated from Fast Daily Bias 1–5D + PIT backtest engine), periodic London–NY session refresh in scheduled market refresh pipeline, and Terminal MACRO/IMPACT UI + bilingual glossary.

**Rationale:** Bridges the daily responsiveness gap between Master Compass v2 (monthly/weekly, 6-Pillar Compass model locked) and 1–5D swing positioning without reintroducing dropped intraday/playbook tables.

**Verification Evidence:** Model validation and consistency checks passed; awaiting full OFR historical coverage and live PIT calibration verification.

### I-078: Crypto PIT Risk Layer (RQ-03), Metals Defensive Overlay (RQ-02) & HMM Rejection (RQ-05)

- **Date**: `2026-12-02` · **Category**: `MODEL` · **Status**: `FIXED`

**Summary:** Deployed crypto_risk_context (20d √252 vol, 40% target-vol scale, Pillar F ≤ −0.5 / G3 < −$150B veto, HEADWIND = cash or ≤ 0.25× short, invalid-input guards) on BTCUSD/ETHUSD and metals_regime_context (DEFLATION ∨ EBP ≥ +0.50, 6-Pillar Compass model untouched, etf_flow/pboc_gold held ≥ 12m) on XAUUSD/XAGUSD in IMPACT Matrix model & terminal interface; completed RQ-05 OOS PIT 3-state GaussianHMM study (2010–2026) and rejected HMM for production.

**Rationale:** Cuts crypto MaxDD from 85–87% to 30–45% without hurting Sharpe, preserves defensive precious-metals context without overfitting G3 timing and closes the HMM queue honestly on empirical PIT evidence.

**Verification Evidence:** Full PIT backtest and lineage verification suites passed; live watch.srikresna.tech snapshots verified.

### I-075: Empirical Weight Calibration & Asymmetric Guards Across 14 IMPACT Assets

- **Date**: `2026-12-02` · **Category**: `MODEL` · **Status**: `FIXED`

**Summary:** Applied 1973–2026 PIT findings to IMPACT Matrix model: raised confirmed-edge weights (g4_liquidity, vxn_ratio, yield_diff_2y_*, cme_options_pcr, cnn_fg, xccy_basis, broad_usd), added 3M fed_fcig impulse in crypto, converted fed_ebp & vix_term to asymmetric guards, and dropped noise drivers.

**Rationale:** 10 primary assets improved simultaneously in 20d Sharpe & IC (NQ1 +0.727→+0.889, ETHUSD +0.548→+0.874, EURUSD +0.076→+0.263 MaxDD 31%→16%). Honest trade-off: YM1 Sharpe eased (+0.418→+0.254) after removing always-long bias, while rank IC improved (+0.014→+0.039).

**Verification Evidence:** All PIT calibration consistency checks passed, PIT parity verified, live analytical archive IMPACT matrix verified 2026-12-02 07:54 UTC.

### I-074: Strict Point-in-Time Anti-Look-Ahead Calibration Backtest Engine (1973–2026)

- **Date**: `2026-12-02` · **Category**: `MODEL` · **Status**: `FIXED`

**Summary:** Built read-only PIT backtest framework with strict as-of joins across 52,835 ALFRED first-print and 201,422 lag-modeled observations, Newey-West HAC, 500× circular block bootstrap, non-overlapping subsamples, BH-FDR, drop-one ablation, and D=0 vs D+1 lag checks.

**Rationale:** Eliminates intuition-only weighting and revision-leaking backtests. Forms the quantitative evidence base for I-075.

**Verification Evidence:** All PIT verification checks passed; verified historical archive audited 1973-01-01..2026-12-01 (13,535 business days).

### I-073: Institutional Data Expansion Phase 1 & Phase 2 (Tier-0 Central Banks)

- **Date**: `2026-12-02` · **Category**: `DATA_POLICY` · **Status**: `FIXED`

**Summary:** Wired all existing Phase 1 tables (Breadth, CVOL, CME Options, ESI, Earnings, SOMA, PBoC/TIC, XCCY, Fed Communications) and added 21 Tier-0 series (Fed Board EBP & FCI-G, BoE IADB/GLC, BoJ/MOF, ECB 2Y, BIS Credit Gap, CBOE SKEW, MOVE, G3 USD Liquidity).

**Rationale:** Deepens global central-bank macro coverage from free official feeds and replaces paid vendor dependency for BoE policy rate.

**Verification Evidence:** 119,713 historical rows landed (21/21 series, 0 empty); live watch.srikresna.tech verified.

### I-072: EOD-First Pivot, Master Compass v2 & Intraday Playbook Removal

- **Date**: `2026-12-01` · **Category**: `PRODUCT` · **Status**: `FIXED`

**Summary:** Removed intraday entry/SL/TP Playbook & 5m candle tables, focusing the product on EOD-first swing context via Master Compass v2 (A–F + Dalio v2), 13-tenor Treasury curves, and 14-asset IMPACT context scores.

**Rationale:** I-036/I-037/I-043 forensics proved structural ~600s futures feed delays and high execution-illusion risk on 5m entry signals. The system's true edge lies in EOD-first macro and institutional flow synthesis.

**Verification Evidence:** 4 legacy historical archive tables & 2 analytical archive tables cleanly dropped; live freshness 17/19 FRESH.

### I-071: Pillar C Sign Semantics Fix: Negative Absolute Deviation |π − 2%|

- **Date**: `2026-11-30` · **Category**: `MODEL` · **Status**: `FIXED`

**Summary:** Changed Pillar C from +zscore(YoY) to −zscore(|π − 2%|) so inflation surging above 2% (or deflating below 2%) pushes Regime Score toward RISK-OFF rather than falsely signaling RISK-ON.

**Rationale:** Above 2% it matches −zscore(YoY) exactly, while during deflationary shocks (2009/2020) it honestly penalizes instability instead of emitting false Risk-On.

**Verification Evidence:** All Pillar C sign-semantics verification checks passed; live C Inflation REACCEL(high) shifted honestly from +0.3896 to −0.3896.

### D-032: 3-Year HY OAS Sample Policy (ICE License Truncation on FRED)

- **Date**: `2026-10-28` · **Category**: `DATA_POLICY` · **Status**: `ACTIVE POLICY`

**Summary:** Accepted ICE's 3-year truncation on FRED:BAMLH0A0HYM2 (2023-08-29+, 756d z/percentile) and adopted ANFCI + CMDI (2005+) + FEDBOARD:EBP (1973+) for deep historical credit stress coverage.

**Rationale:** Prevents overclaiming credit-crisis validity from a benign 3-year window (2023–2026 HY OAS ranged 2.59–4.61% vs GFC 21.8%).

**Verification Evidence:** Pillar F upgraded to ANFCI + CMDI + VIX/VXV; EBP populated historically to 1973.

### D-004: Selection of 3.0% Inflation Early-Warning Threshold (active model parameters)

- **Date**: `2026-09-29` · **Category**: `MODEL` · **Status**: `ACTIVE POLICY`

**Summary:** As-of sweep over 261 first-print CPI months (2005–2026) compared 2.5% (39 episodes), 3.0% (36 episodes, median 3m), and 3.5% (31 episodes, median 2m). Locked 3.0% as the operating baseline.

**Rationale:** Provides meaningful early warning above the 2% mandate before hitting Neville–Harvey's 5% real-damage threshold without excessive whipsaw.

**Verification Evidence:** 261-month historical audit sweep documented in methodology specification D-004.

### D-005: ALFRED First-Print Vintage Pipeline for 9 Class-A Macro Series

- **Date**: `2026-10-02` · **Category**: `DATA_POLICY` · **Status**: `FIXED`

**Summary:** Harvested official first-print vintages (first-print release vintage + official release timestamp, 1990–2026) for PAYEMS, UNRATE, CPIAUCSL, CPILFESL, PCEPILFE, INDPRO, RSAFS, ICSA, and M2SL so backtests see exact day-of-release prints.

**Rationale:** US macro releases undergo heavy subsequent revisions; without first-print vintages, macro backtests leak future information.

**Verification Evidence:** 52,835 first-print observations active in PIT backtest engine.

### D-026: Deterministic Multi-Source Price Deduplication (deduplicated price series)

- **Date**: `2026-09-27` · **Category**: `DATA_POLICY` · **Status**: `FIXED`

**Summary:** Stores EOD prices from FMP, EODHD, and Yahoo in parallel for cross-validation, and resolves reads deterministically via deterministic provider-priority ordering while excluding quarantined anomaly records.

**Rationale:** Prevents duplicate daily return counts while preserving cross-validation and failover across vendors.

**Verification Evidence:** Enforced across IMPACT Matrix model, PIT backtest framework, and deduplicated price series view.

### D-023: Telegram Daily Brief Delivery Paused (Data-First & Terminal-First)

- **Date**: `2026-09-27` · **Category**: `PRODUCT` · **Status**: `ACTIVE POLICY`

**Summary:** Legacy one-way Telegram Daily Brief delivery remains paused while data ingestion, anomaly monitoring, web terminal publishing, and user-configurable Custom Alert Rules (In-App, Telegram, & Discord) plus automated event countdowns run live.

**Rationale:** Centers daily market analysis on the interactive L1→L4 provenance web terminal while replacing static broadcasts with targeted Custom Alert Rules for regime shifts, threshold crossings, and scheduled macro catalysts.

**Verification Evidence:** Active policy in methodology specification.

### A-013: Append-Only Analytical Substrate vs High-Churn Raw Feed Retention Policy

- **Date**: `2026-10-27` · **Category**: `DATA_POLICY` · **Status**: `FIXED`

**Summary:** Codified that historical observations, daily price archive, events, computed signals, and market news intelligence are permanently append-only, whereas high-churn raw feed records (GDELT, raw market news feeds, source freshness audit log, orderbook) rotate with optional compressed historical archive cold archiving.

**Rationale:** Guarantees 100% permanent analytical auditability while preventing tens of millions of high-churn raw feed records from exhausting disk capacity.

**Verification Evidence:** Documented in methodology specification; market news intelligence protected from cascade delete in I-068.

## Superseded, Rejected & Archived Decisions

### I-072-ARCHIVE: Legacy Intraday Playbook, AMT Multi-Anchor & LuxAlgo Trackers Archive

- **Date**: `2026-12-01` · **Status**: `ARCHIVED / SUPERSEDED (I-072)`

Legacy research notes (legacy intraday and multi-anchor notes) and 4 intraday/playbook tables were retired during the EOD-first pivot (I-072) and preserved purely as design history.

### I-073-QUSN628BIS: Rejection of FRED:QUSN628BIS (Verified as Residential Property Prices, Not Credit Gap)

- **Date**: `2026-12-02` · **Status**: `REJECTED / REPLACED (I-073)`

Phase 2 cross-verification proved FRED:QUSN628BIS is US Residential Property Prices rather than BIS Credit-to-GDP Gap. It was rejected in favor of official BIS CSV data (GLOBAL:BIS_CREDIT_GAP_US).

### I-073-EODHD-BOE: BoE Policy Rate Migration: EODHD:POLICY_BOE → Official BoE IADB GLOBAL:POLICY_BOE

- **Date**: `2026-12-02` · **Status**: `SUPERSEDED (I-073)`

Replaced third-party vendor feed EODHD with official Tier-0 Bank of England IADB data for cleaner provenance and lower vendor dependency.
