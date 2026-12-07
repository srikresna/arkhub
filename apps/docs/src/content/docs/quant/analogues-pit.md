---
title: "Historical Regime Archive (1973–2026) & Regime Analogues"
description: "Explore five decades of point-in-time macro regimes and match today's 6-Pillar state against historical episodes using Mahalanobis Distance, Cosine Similarity, Relevance-Based Prediction (RBP), and empirical forward return fans."
sidebar:
  order: 1
---

The **Historical Regime Archive & Regime Analogues** workbench places today's macroeconomic environment inside more than five decades of verified Point-in-Time (PIT) history (`1973–2026`). Rather than relying on cherry-picked historical narratives, the engine measures quantitative similarity across the full six-dimensional [Master Compass v2](/models/master-compass/) state vector (`Pillars A–F`) and projects empirical forward return distributions from the closest matching eras.

[Open Regime Analogues in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_analogues)

## 1. Point-in-Time Historical Regime Archive (1973–2026)

Every historical date in the archive records the six standardized pillar scores `z = (z_A, z_B, z_C, z_D, z_E, z_F)`, the composite Regime Score, and the signed [Dalio Quadrant](/models/master-compass/) coordinates (`X = Pillar D Real Growth`, `Y = Signed Inflation Heat`) using strictly causal data available on that day.

- **Zero Look-Ahead Construction**: Macroeconomic series subject to revisions use ALFRED first-print vintages where available and enforce official publication lags otherwise, ensuring historical regime dates match what an investor could actually observe in real time.
- **Full-Cycle Coverage**: Spans the 1970s stagflation shocks, the early-1980s Volcker tightening, the 1994 bond shock, the 2000–2002 dot-com unwind, the 2008 global financial crisis, the 2020 pandemic liquidity surge, the 2022–2023 inflation tightening cycle, and the 2024–2026 regime.
- **Interactive Scenario Inspection**: Analysts can inspect today's live 6-Pillar vector or input a custom hypothetical 6-Pillar macro scenario (bounded to the six core pillars) to test how markets historically behaved under a specific combination of policy, real yields, inflation, growth, liquidity, and credit stress.

```mermaid
flowchart LR
  CUR["Current or Custom 6-Pillar Vector<br/>(z_A, z_B, z_C, z_D, z_E, z_F)"] --> MET["Similarity Metric Engine<br/>Mahalanobis | Cosine | RBP"]
  ARC["1973-2026 PIT Archive<br/>Strictly Causal Macro States"] --> MET
  MET --> TOP["De-Clustered Top Historical Analogues<br/>Minimum Separation Window"]
  TOP --> FAN["Forward Return Fan (20D / 60D)<br/>Median, P10-P90 Envelope & Hit Rate"]
```

## 2. Three Complementary Similarity Metrics

No single distance measure captures every dimension of macro similarity. The workbench provides three institutional metrics so analysts can verify whether historical matches remain consistent across methods.

### Mahalanobis Distance (Covariance-Adjusted Proximity)

Mahalanobis distance measures how far two 6-Pillar vectors sit apart after accounting for both the variance of each pillar and the historical covariance structure between pillars (`Σ`). Correlated macro pillars are never double-counted.

$$
d_M(x_t, x_\tau) = \sqrt{(x_t - x_\tau)^{\top} \Sigma^{-1} (x_t - x_\tau)}
$$

- **Best used when**: Matching both magnitude and joint cross-pillar alignment (for example, distinguishing a high-inflation tightening shock from a deflationary credit crunch).
- **Interpretation**: Smaller `d_M` indicates a tighter statistical match to today's macro configuration.

### Cosine Similarity (Directional Alignment)

Cosine similarity measures the angle between two 6-Pillar vectors regardless of their absolute amplitude, isolating pure directional pattern matching.

$$
\cos(x_t, x_\tau) = \frac{x_t \cdot x_\tau}{\|x_t\|\,\|x_\tau\|} \in [-1, +1]
$$

- **Best used when**: Comparing the *shape* of a macro regime (which pillars are supportive vs restrictive) across eras with different baseline volatility.
- **Interpretation**: Values close to `+1.0` denote nearly identical pillar sign patterns; values near `0` denote orthogonal macro regimes; values near `−1.0` denote mirror-opposite regimes.

### Relevance-Based Prediction (RBP)

Following Czasonis, Kritzman & Turkington (2022), Relevance-Based Prediction combines **similarity** to today's state with the **informativeness** (unusualness relative to the long-run mean `μ`) of each historical observation. Ordinary, mid-cycle dates carry less predictive weight than distinct macro regimes that genuinely resemble today.

$$
r(x_t, x_\tau) = \operatorname{sim}(x_t, x_\tau) + \operatorname{info}(x_\tau), \qquad \operatorname{sim}(x_t, x_\tau) = -(x_t - x_\tau)^{\top} \Sigma^{-1} (x_t - x_\tau), \qquad \operatorname{info}(x_\tau) = (x_\tau - \mu)^{\top} \Sigma^{-1} (x_\tau - \mu)
$$

Historical observations with positive relevance above the threshold receive normalized weights to produce a transparent, non-parametric weighted expectation and dispersion envelope across all 14 tracked assets.

## 3. De-Clustering & Forward Return Fan

Adjacent trading days inside the same historical month share nearly identical macro pillars. Without de-clustering, a naive nearest-neighbor search would return ten consecutive days from the same crisis week instead of ten distinct historical episodes.

- **Episode Separation**: Top analogues enforce a minimum calendar separation between selected episodes so each match represents an independent historical regime.
- **Forward Return Fan (`20D` and `60D`)**: For every matched episode, the workbench compiles subsequent business-day asset returns across metals, energy, US equity indices, FX majors, and crypto, displaying the **median path**, **P25–P75 interquartile band**, **P10–P90 tail envelope**, and **directional hit rate**.
- **Risk Calibration**: When the P10–P90 fan is wide despite a positive median, historical precedent signals high outcome dispersion, favoring smaller position sizes or tighter risk budgets rather than aggressive directional bets.

## 4. Related References & Terminal Links

- **Glossary**: [`regime_analogues`](/glossary/regime_analogues/) · [`regime_score`](/glossary/regime_score/) · [`dalio_quadrant`](/glossary/dalio_quadrant/)
- **Model Foundations**: [Master Compass v2 & Dalio Quadrant](/models/master-compass/) · [Anti Look-Ahead Protocol (Strict PIT)](/backtest/protocol/)
- **Live Tool**: [Launch Historical Regime Archive & Analogues ↗](https://watch.srikresna.tech/?page=quant_analogues)
