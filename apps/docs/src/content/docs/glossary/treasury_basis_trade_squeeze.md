---
title: "US Treasury Cash-Futures Basis Trade Squeeze"
description: "Structural fragility gauge tracking forced-unwind risk in leveraged hedge-fund US Treasury cash-futures basis trades (crowded CFTC Leveraged Funds net shorts across ZT/ZF/ZN/ZB/UB hedged against cash Treasuries financed in FICC DVP repo), triggered by spikes in the DVP − SOFR funding spread, MOVE bond volatility surges, and Primary Dealer balance-sheet congestion."
sidebar:
  label: "treasury_basis_trade_squeeze"
---

- **Term Key**: `treasury_basis_trade_squeeze`
- **Domain**: `macro`
- **Layer Stage**: `local`

## Definition

Structural fragility gauge tracking forced-unwind risk in leveraged hedge-fund US Treasury cash-futures basis trades (crowded CFTC Leveraged Funds net shorts across ZT/ZF/ZN/ZB/UB hedged against cash Treasuries financed in FICC DVP repo), triggered by spikes in the DVP − SOFR funding spread, MOVE bond volatility surges, and Primary Dealer balance-sheet congestion.

## Formula & Specification

$$
SqueezeRisk = f( z_{COT,LevShort}(ZT..UB), DVP - SOFR, MOVE, NetUST_{Dealer} ) \quad \cdot \quad Flag_{QE} \in  {0, 1}
$$

## Analytical Foundation

Relative-value hedge funds intermediate asset-manager futures demand by shorting Treasury futures against highly leveraged cash Treasuries funded in cleared bilateral repo (Barth, Kahn & Mann, 2023). When DVP − SOFR repo spreads spike outside quarter-end window-dressing dates or MOVE volatility lifts CME margin calls, forced basis-trade liquidation triggers disorderly long-end yield jumps.

## Market Impact

Basis-trade squeeze activation coincides with disorderly 10Y/30Y yield spikes that break bond hedging efficacy (TLT selling off alongside ES1 equities), widen credit spreads, and elevate cross-asset liquidation volatility across gold and crypto.

## References

- Barth, Kahn & Mann (2023), Recent Developments in Hedge Funds' Treasury Futures and Repo Positions, Federal Reserve FEDS Notes
- Office of Financial Research (OFR), Cleared Bilateral DVP Repo & Sponsored Repo Telemetry
- CFTC Traders in Financial Futures (TFF), Leveraged Funds Treasury Contracts

## Related Models & Terms

- **Model Specification**: [Treasury Plumbing & Vol Desk](/desks/treasury-plumbing/)
- **Related Glossary Terms**: [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/) · [`pillar_a`](/glossary/pillar_a/) · [`pillar_b`](/glossary/pillar_b/)

---

[← Back to Glossary Index](/glossary/) · [Open in ΦARK WATCH Terminal ↗](https://watch.srikresna.tech/?page=desk_plumbing)
