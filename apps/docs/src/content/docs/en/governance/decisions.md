---
title: "Active Decisions & Superseded Archive"
description: "Auditable record of active model, data-policy, product, and operational decisions alongside superseded and rejected items."
---

## Active Decisions (I-* / D-* / A-* / O-*)

### I-083 — Layer 1B (Daily Policy & Liquidity Pulse), Layer 2B (Exact Shapley R² + Fast Daily Bias 1–5D), OFR DVP Repo & London–NY Session Refresh

- **Date**: `2026-12-03` · **Category**: `MODEL` · **Status**: `PARTIAL` · **Commit**: `local-verified (pending prod deploy)`

**Summary:** Added Tier-0 OFR Short-Term Funding Monitor fetcher (OFR:REPO_DVP_RATE & OFR:REPO_DVP_VOL), Treasury auction offering_amt/total_accepted + FedWatch d5 (migration v41), PDFTR-USTET dealer fails, Layer 1B builders (Daily Policy Pulse + 60d Jarociński–Karadi shock & Daily Liquidity Plumbing + conditional 5bd cash-drain), Layer 2B builders (D=0 Exact Shapley R² + 18d EWMA beta with lag-0 DXY & own-vol exclusion, separated from Fast Daily Bias 1–5D + PIT backtest engine), periodic London–NY session refresh in daemon.py, and Terminal MACRO/IMPACT UI + bilingual glossary.

**Rationale:** Bridges the daily responsiveness gap between Master Compass v2 (monthly/weekly, pillars.py locked) and 1–5D swing positioning without reintroducing dropped intraday/playbook tables.

**Verification Evidence:** Local unit tests (pytest/ruff/pyright/bun test/tsc/vite build) passed; awaiting server deploy, OFR backfill, and live production PIT calibration run.

### I-078 — Crypto PIT Risk Layer (RQ-03), Metals Defensive Overlay (RQ-02), Recharts Deferral & HMM Rejection (RQ-05)

- **Date**: `2026-12-02` · **Category**: `MODEL` · **Status**: `FIXED` · **Commit**: `5a29727 / 17af514 / d44bc7b / 0bc0eaa`

**Summary:** Deployed crypto_risk_context (20d √252 vol, 40% target-vol scale, Pillar F ≤ −0.5 / G3 < −$150B veto, HEADWIND = cash or ≤ 0.25× short, NaN/Inf/≤0 guards) on BTCUSD/ETHUSD and metals_regime_context (DEFLATION ∨ EBP ≥ +0.50, pillars.py untouched, etf_flow/pboc_gold held ≥ 12m) on XAUUSD/XAGUSD in asset_impact.py & ImpactWorkspace.tsx; replaced IMPACT 30d sparkline with distortion-free inline SVG (HTML ticks + non-scaling-stroke) to defer 430 kB vendor-recharts off default tab; completed RQ-05 OOS PIT 3-state GaussianHMM study (2010–2026) and rejected HMM for production.

**Rationale:** Cuts crypto MaxDD from 85–87% to 30–45% without hurting Sharpe, preserves defensive precious-metals context without overfitting G3 timing, drops 430 kB Recharts from IMPACT initial load, and closes the HMM queue honestly on empirical PIT evidence.

**Verification Evidence:** pytest 22/22 passed (+87/87 backtest & lineage), ruff+pyright 0 errors, bun test 23/23 passed, headless Chromium 1440×900 & 390×844 0 console/network errors & 0 vendor-recharts requests on IMPACT, live watch.srikresna.tech & PostgreSQL snapshots verified.

### I-075 — Empirical Weight Calibration & Asymmetric Guards Across 14 IMPACT Assets

- **Date**: `2026-12-02` · **Category**: `MODEL` · **Status**: `FIXED` · **Commit**: `ab6da03`

**Summary:** Applied 1973–2026 PIT findings to asset_impact.py: raised confirmed-edge weights (g4_liquidity, vxn_ratio, yield_diff_2y_*, cme_options_pcr, cnn_fg, xccy_basis, broad_usd), added 3M fed_fcig impulse in crypto, converted fed_ebp & vix_term to asymmetric guards, and dropped noise drivers.

**Rationale:** 10 primary assets improved simultaneously in 20d Sharpe & IC (NQ1 +0.727→+0.889, ETHUSD +0.548→+0.874, EURUSD +0.076→+0.263 MaxDD 31%→16%). Honest trade-off: YM1 Sharpe eased (+0.418→+0.254) after removing always-long bias, while rank IC improved (+0.014→+0.039).

**Verification Evidence:** 28/28 pytest passed, PIT parity verified, live PostgreSQL assets:impact verified 2026-12-02 07:54 UTC.

### I-074 — Strict Point-in-Time Anti-Look-Ahead Calibration Backtest Engine (1973–2026)

- **Date**: `2026-12-02` · **Category**: `MODEL` · **Status**: `FIXED` · **Commit**: `ee31100`

**Summary:** Built read-only arkwatch/qa/calibration_backtest.py with strict as-of joins across 52,835 ALFRED first-print and 201,422 lag-modeled observations, Newey-West HAC, 500× circular block bootstrap, non-overlapping subsamples, BH-FDR, drop-one ablation, and D=0 vs D+1 lag checks.

**Rationale:** Eliminates intuition-only weighting and revision-leaking backtests. Forms the quantitative evidence base for I-075.

**Verification Evidence:** 78/78 unit+E2E tests passed; production DB audited 1973-01-01..2026-12-01 (13,535 business days).

### I-073 — Institutional Data Expansion Phase 1 & Phase 2 (Tier-0 Central Banks)

- **Date**: `2026-12-02` · **Category**: `DATA_POLICY` · **Status**: `FIXED` · **Commit**: `dc8b84b`

**Summary:** Wired all existing Phase 1 tables (Breadth, CVOL, CME Options, ESI, Earnings, SOMA, PBoC/TIC, XCCY, Fed Communications) and added 21 Tier-0 series (Fed Board EBP & FCI-G, BoE IADB/GLC, BoJ/MOF, ECB 2Y, BIS Credit Gap, CBOE SKEW, MOVE, G3 USD Liquidity).

**Rationale:** Deepens global central-bank macro coverage from free official feeds and replaces paid vendor dependency for BoE policy rate.

**Verification Evidence:** 119,713 historical rows landed (21/21 series, 0 empty); live watch.srikresna.tech verified.

### I-072 — EOD-First Pivot, Master Compass v2 & Intraday Playbook Removal

- **Date**: `2026-12-01` · **Category**: `PRODUCT` · **Status**: `FIXED` · **Commit**: `8531551 / ea349a9`

**Summary:** Removed intraday entry/SL/TP Playbook & 5m candle tables, focusing the product on EOD-first swing context via Master Compass v2 (A–F + Dalio v2), 13-tenor Treasury curves, and 14-asset IMPACT context scores.

**Rationale:** I-036/I-037/I-043 forensics proved structural ~600s futures feed delays and high execution-illusion risk on 5m entry signals. The system's true edge lies in EOD-first macro and institutional flow synthesis.

**Verification Evidence:** 4 legacy SQLite tables & 2 PostgreSQL tables cleanly dropped; live freshness 17/19 FRESH.

### I-071 — Pillar C Sign Semantics Fix: Negative Absolute Deviation |π − 2%|

- **Date**: `2026-11-30` · **Category**: `MODEL` · **Status**: `FIXED` · **Commit**: `64a2a70`

**Summary:** Changed Pillar C from +zscore(YoY) to −zscore(|π − 2%|) so inflation surging above 2% (or deflating below 2%) pushes Regime Score toward RISK-OFF rather than falsely signaling RISK-ON.

**Rationale:** Above 2% it matches −zscore(YoY) exactly, while during deflationary shocks (2009/2020) it honestly penalizes instability instead of emitting false Risk-On.

**Verification Evidence:** 33/33 unit tests passed; live C Inflation REACCEL(high) shifted honestly from +0.3896 to −0.3896.

### D-032 — 3-Year HY OAS Sample Policy (ICE License Truncation on FRED)

- **Date**: `2026-10-28` · **Category**: `DATA_POLICY` · **Status**: `ACTIVE POLICY` · **Commit**: `36be5fb`

**Summary:** Accepted ICE's 3-year truncation on FRED:BAMLH0A0HYM2 (2023-08-29+, 756d z/percentile) and adopted ANFCI + CMDI (2005+) + FEDBOARD:EBP (1973+) for deep historical credit stress coverage.

**Rationale:** Prevents overclaiming credit-crisis validity from a benign 3-year window (2023–2026 HY OAS ranged 2.59–4.61% vs GFC 21.8%).

**Verification Evidence:** Pillar F upgraded to ANFCI + CMDI + VIX/VXV; EBP backfilled to 1973.

### D-004 — Selection of 3.0% Inflation Early-Warning Threshold (params_block_c.yaml)

- **Date**: `2026-09-29` · **Category**: `MODEL` · **Status**: `ACTIVE POLICY` · **Commit**: `3e141bf`

**Summary:** As-of sweep over 261 first-print CPI months (2005–2026) compared 2.5% (39 episodes), 3.0% (36 episodes, median 3m), and 3.5% (31 episodes, median 2m). Owner locked 3.0% as the operating baseline.

**Rationale:** Provides meaningful early warning above the 2% mandate before hitting Neville–Harvey's 5% real-damage threshold without excessive whipsaw.

**Verification Evidence:** 261-month server read-only sweep documented in ISSUE.md D-004.

### D-005 — ALFRED First-Print Vintage Pipeline for 9 Class-A Macro Series

- **Date**: `2026-10-02` · **Category**: `DATA_POLICY` · **Status**: `FIXED` · **Commit**: `ec6e620 / ee977c5`

**Summary:** Harvested official first-print vintages (vintage_ts='first' + release_ts, 1990–2026) for PAYEMS, UNRATE, CPIAUCSL, CPILFESL, PCEPILFE, INDPRO, RSAFS, ICSA, and M2SL so backtests see exact day-of-release prints.

**Rationale:** US macro releases undergo heavy subsequent revisions; without first-print vintages, macro backtests leak future information.

**Verification Evidence:** 52,835 first-print observations active in PIT backtest engine.

### D-026 — Deterministic Multi-Source Price Deduplication (instrument_prices_clean)

- **Date**: `2026-09-27` · **Category**: `DATA_POLICY` · **Status**: `FIXED` · **Commit**: `a4222e8`

**Summary:** Stores EOD prices from FMP, EODHD, and Yahoo in parallel for cross-validation, and resolves reads deterministically via provider-priority ROW_NUMBER() while excluding price_quarantine.

**Rationale:** Prevents duplicate daily return counts while preserving cross-validation and failover across vendors.

**Verification Evidence:** Enforced across asset_impact.py, calibration_backtest.py, and instrument_prices_clean view.

### D-023 — Telegram Daily Brief Delivery Paused (Data-First & Terminal-First)

- **Date**: `2026-09-27` · **Category**: `PRODUCT` · **Status**: `ACTIVE POLICY` · **Commit**: `AGENTS.md`

**Summary:** Automated Telegram Daily Brief delivery remains paused (PAUSED_JOBS) while ingestion, anomaly watcher, and web terminal publishing to watch.srikresna.tech run continuously.

**Rationale:** Centers analysis on the interactive L1→L4 provenance web terminal rather than static one-way text digests.

**Verification Evidence:** Active policy in AGENTS.md and daemon PAUSED_JOBS.

### A-013 — Append-Only Analytical Substrate vs High-Churn Payload Retention Policy

- **Date**: `2026-10-27` · **Category**: `DATA_POLICY` · **Status**: `FIXED` · **Commit**: `3c35a35`

**Summary:** Codified that raw_observations, instrument_prices, events, computed_signals, and news_intelligence are permanently append-only, whereas high-churn payload tables (GDELT, raw market_news, fetch_log, orderbook) rotate with optional Parquet cold archiving.

**Rationale:** Guarantees 100% permanent analytical auditability while preventing tens of millions of raw payload rows from exhausting disk capacity.

**Verification Evidence:** Documented in AGENTS.md; news_intelligence protected from cascade delete in I-068.

### D-033 — GDELT Isolation to data/gdelt.db with 1-Day Retention

- **Date**: `2026-11-27` · **Category**: `OPERATIONAL` · **Status**: `ACTIVE POLICY` · **Commit**: `60f6c74`

**Summary:** Isolated the 3 GDELT tables (~85–88% of DB write volume) into a separate data/gdelt.db file with 1-day retention to protect 7200 RPM HDD I/O on core arkwatch.db.

**Rationale:** Shrank arkwatch.db from 42.75 GiB to 2.25 GiB and cut daily purge duration from >8h timeouts to 14 seconds with zero lock contention.

**Verification Evidence:** Live verified 2026-11-29: arkwatch.db 2.25 GiB, gdelt.db 1.43 GiB, purge 14s.

### O-008 — Operational Transparency: OKX IPv6 ISP DNS Status Quo (~60% Pass Rate)

- **Date**: `2026-11-29` · **Category**: `OPERATIONAL` · **Status**: `ACTIVE POLICY` · **Commit**: `ISSUE.md`

**Summary:** Roughly 40% of okx_market REST requests encounter SSLCertVerificationError due to ISP IPv6 DNS redirection alongside 1.1.1.1 IPv4; okx_liquidations WebSocket stays 100% healthy and ~60% of polls succeed every 5–10 minutes.

**Rationale:** Owner accepted the status quo without modifying host networking; documented openly so okx_market fetch_log noise is never mistaken for a code regression.

**Verification Evidence:** Verified via resolvectl & nslookup on production host 2026-11-29.

## Superseded, Rejected & Archived Decisions

### A-014 — Deletion of qa/horizon_backtest.py & qa/horizon_research.py (Hardcoded Figures)

- **Date**: `2026-10-27` · **Status**: `ARCHIVED / DELETED`

Audit discovered both modules hardcoded synthetic n_obs/wins (65/41, 104/64) and ran binomial tests on fabricated counts, creating false FDR claims. Both were permanently deleted and replaced by true PIT calibration_backtest.py (I-074).

### I-072-ARCHIVE — Legacy Intraday Playbook, AMT Multi-Anchor & LuxAlgo Trackers Archive

- **Date**: `2026-12-01` · **Status**: `ARCHIVED / SUPERSEDED (I-072)`

Legacy research notes (amt-multi-anchor-backtest.md, weekly-context/, weekly-scenarios/, luxalgo-market-trackers.md) and 4 intraday/playbook tables were retired during the EOD-first pivot (I-072) and preserved purely as design history.

### I-073-QUSN628BIS — Rejection of FRED:QUSN628BIS (Verified as Residential Property Prices, Not Credit Gap)

- **Date**: `2026-12-02` · **Status**: `REJECTED / REPLACED (I-073)`

Phase 2 cross-verification proved FRED:QUSN628BIS is US Residential Property Prices rather than BIS Credit-to-GDP Gap. It was rejected in favor of official BIS CSV data (GLOBAL:BIS_CREDIT_GAP_US).

### I-073-EODHD-BOE — BoE Policy Rate Migration: EODHD:POLICY_BOE → Official BoE IADB GLOBAL:POLICY_BOE

- **Date**: `2026-12-02` · **Status**: `SUPERSEDED (I-073)`

Replaced third-party vendor feed EODHD with official Tier-0 Bank of England IADB data for cleaner provenance and lower vendor dependency.
