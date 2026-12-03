---
title: "12: Intraday Market Data and Catalyst Foundation"
description: "Zero-to-one macro education guide (12-market-intraday-foundation) explaining indicator structure and ΦARK WATCH models."
sidebar:
  order: 11
---

:::note[Curriculum Note]
This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 14-Asset IMPACT Matrix, and Layers 1B & 2B), see the Active Models & Formulas section.
:::

This foundation stores market evidence before forming a narrative. It does not yet decide why the market moved.

## Five-Minute Prices

Yahoo is the primary source. If it fails, the system uses EODHD then FMP only when the ticker represents the exact same instrument. Cash indices must not replace futures. All timestamps are normalized to UTC, in-progress bars are discarded, and fallback responses are capped at two days.

## News and Events

FMP provides general news, while EODHD provides targeted news on BTC, ETH, SPY, Nasdaq, oil, and gold. The news job runs every 15 minutes from the London open (08:00 London time) until the US market close (16:00 New York time), then reverts to hourly outside that range. The schedule uses London and New York timezones to adjust for DST.

Articles store title, canonical URL, summary, symbols, publish time, source, cluster, relevance, and novelty. Similar articles are still retained so cross-source provenance is not lost.

GDELT Event, Mentions, and GKG 2.0 are collected from official exports every 15 minutes. Event provides incident classification; Mentions stores trails of articles citing an event; GKG stores themes, entities, locations, and coverage tone. Tone is a property of news text, not a price direction signal. Each row's payload is preserved so vendor fields are not lost. If the latest file is not yet available, the collector retries prior 15-minute windows up to a 30-minute limit; failures per feed are logged independently, never silently substituted with another feed.

## Breadth

`SP500_CONSTITUENTS` is computed every 15 minutes during the London–US session range and hourly outside it, from quotes of each index member, not sector ETFs. Snapshots store advances, declines, unchanged, percentage of advancing stocks, equal-weight return, market-cap-weighted return, and per-stock components. Coverage below 450 stocks is treated as a failure.

## Crypto Derivatives

Open interest, funding rate, mark/index price, and REST order book are collected every five minutes from OKX public REST for BTC/ETH perpetuals. Specifications for all active swaps are updated daily and used to normalize liquidation/trade sizes; normalized results are stored separately from raw contract values. BTC/ETH trades and all-swap liquidations are collected continuously via public real-time feed. Raw trade payloads are stored append-only as 10-second gzip batches; per-minute buy/sell flow is stored separately and deduplicated by trade ID. REST fetches up to the latest 500 trades only if WS has been stale for more than one minute. The BTC/ETH real-time feed order book is stored as top-5 samples every five seconds, along with raw snapshots and size/imbalance summaries.

If real-time feed disconnects, the collector reconnects; REST endpoints provide an order book snapshot and recent trade recovery on the next five-minute cycle. REST can only recover a maximum of 500 recent trades per instrument, so larger gaps are not considered complete. OKX states the liquidation feed only provides recent orders and not total platform liquidations; use as partial evidence, not total market volume. There is no cross-provider fallback for OKX liquidations/funding; when OKX fails, data is marked failed/stale, not proxied from another source.
