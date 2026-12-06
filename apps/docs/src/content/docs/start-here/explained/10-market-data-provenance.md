---
title: "10: EOD Market Data Provenance & Catalyst Foundation"
description: "Zero-to-one macro education guide explaining end-of-day market data provenance, multi-provider price cross-validation, news & global event tracking, equity breadth, and crypto derivatives telemetry."
sidebar:
  order: 11
---

This foundation records verified end-of-day market evidence, news catalysts, equity breadth, and derivatives structure before any narrative is formed. Following the system's EOD-first architecture ([Decision I-072](/governance/decisions/)), retired 5-minute intraday price bars are no longer used; every analytical signal rests on clean daily settlements and periodic session snapshots.

## 1. End-of-Day Price Provenance & Cross-Validation

Daily closing prices across all **39 IMPACT instruments** (14 core metals, energy, US equity indices, FX majors, and crypto + 25 G8 FX pairs) are collected from multiple independent Tier-1 and Tier-2 market feeds for cross-validation and failover:

- **Strict Instrument Identity**: Fallback providers are accepted only when the symbol represents the exact same underlying contract or spot benchmark; cash indices never silently overwrite futures series.
- **Deterministic Deduplication**: When multiple sources report the same trading date, the analytical layer selects a single deterministic closing value according to provider priority while keeping parallel source records for anomaly auditing.
- **Anomaly Quarantine**: Large cross-provider price discrepancies or corrupted prints are quarantined automatically so bad quotes never contaminate z-scores, correlations, or IMPACT scores.
- **UTC Storage & WIB Display**: All market timestamps are normalized to UTC at ingestion and displayed in WIB with automatic US Daylight Saving Time (EDT/EST) awareness.

## 2. Curated Market News & Global Event Intelligence

Catalyst tracking combines targeted financial news with global geopolitical event telemetry:

- **Curated Financial News**: Financial Modeling Prep (FMP) and EODHD provide general macro headlines alongside instrument-targeted coverage for Bitcoin, Ethereum, S&P 500, Nasdaq, crude oil, and gold. Refreshes run every 15 minutes from the London open (08:00 London time) through the US market close (16:00 New York time), adjusting automatically for daylight saving time, and hourly outside active sessions.
- **Provenance & Novelty Tracking**: Every news item preserves its headline, canonical link, summary, tagged symbols, publication timestamp, source attribution, topic cluster, relevance, and novelty score so cross-source confirmation remains auditable.
- **GDELT 2.0 Global Event Feed**: Official GDELT Event, Mentions, and Global Knowledge Graph (GKG) feeds update every 15 minutes to capture geopolitical developments, entities, locations, and coverage tone. Media tone measures textual sentiment — never a standalone price-direction forecast. If an official export file is delayed, the system retries recent 15-minute windows independently and logs feed gaps transparently without substituting unrelated sources.

## 3. S&P 500 Constituent Equity Breadth

Broad equity participation is measured directly from individual S&P 500 member quotes rather than sector ETF proxies:

- **Session Cadence**: Updated every 15 minutes during the London–US overlap and hourly outside it.
- **Metrics Captured**: Advancing issues, declining issues, unchanged stocks, percentage advancing, equal-weight return versus capitalization-weighted return (`EW − CW` spread), and constituent dispersion.
- **Coverage Gate**: Any snapshot covering fewer than 450 index constituents is rejected as incomplete rather than publishing misleading breadth readings.

## 4. Crypto Derivatives & Liquidation Telemetry (OKX)

Perpetual swap positioning for Bitcoin and Ethereum provides real-time leverage and crowding context for Layer 2 and the [Positioning Divergence](/quant/seasonality-gli-divergence/) workbench:

- **Core Derivatives Metrics**: Open interest, perpetual funding rates, mark-to-index basis, top-of-book order-book imbalance, and rolling trade flow are refreshed regularly from OKX public market data.
- **Normalized Contract Sizing**: Active swap contract specifications are updated daily so liquidation and volume sizes are normalized cleanly into consistent USD equivalents alongside raw exchange units.
- **Honest Scope Boundaries**: Exchange liquidation streams reflect recent public forced-liquidation prints rather than total global platform volume; they serve as partial crowding evidence rather than complete market turnover. When OKX data is temporarily unavailable, the series is marked stale transparently rather than silently substituted with another venue.

## 5. Related References & Terminal Links

- **Governance**: [Tier 0–2 Data Catalog (1,200+ Series)](/governance/data-catalog/) · [Active Decisions (I-072 & A-013)](/governance/decisions/)
- **Live Terminal**: [Open Data Catalog in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=catalog)
