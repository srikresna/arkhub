---
title: "Decision Architecture, Dealer GEX, CTA Pivots, Macro Fair-Value & CRO Portfolio Risk"
description: "Unified Daily Action Sheet conflict rulebook, Black-76 Dealer GEX and Zero-Gamma Flip with unsigned-OI proxy honesty, 4-horizon CTA and Vol-Control pivots, Meucci (2009) Correlation PCA N_eff and CRO portfolio risk, strict PIT Rolling Ridge Macro Fair-Value across 16 anchors with ECM decoupling gate, G8 (8 CBs incl. RBNZ) + 39-CB global central bank matrix, and exact Biggs-Mayer-Pick (2010) China Credit Impulse."
sidebar:
  order: 7
---

Signals alone do not produce disciplined swing execution. Traders face recurring structural conflicts: a bullish 20-day macro backdrop colliding with a bearish 1–5 day tactical pullback, an overextended entry near an option gamma wall, or three nominally separate trades that actually carry the same hidden USD or real-yield bet. This workbench unifies **decision resolution**, **derivatives & systematic flow telemetry**, **cross-asset valuation**, **portfolio-level Chief Risk Officer (CRO) risk decomposition**, and **global policy/credit impulses** under one Glass-Box framework.

[Open Daily Action Sheet in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview) · [Open CRO Portfolio Cockpit ↗](https://watch.srikresna.tech/?page=quant_matrix) · [Open GEX & CTA Desk ↗](https://watch.srikresna.tech/?page=flow_cme)

---

## 1. Daily Action Sheet, Conflict Rulebook & Canonical True-ATR Sizing

Every trading session, the **Daily Action Sheet** ranks all tracked swing instruments into four mutually exclusive operational buckets (`TOP_LONGS`, `TOP_SHORTS`, `WAIT_PULLBACK`, `FLAT_VETOED`) using a deterministic **Conflict Rulebook** rather than ad-hoc discretion.

```mermaid
flowchart TD
  IN["Inputs: Master Compass + 20D IMPACT + 1-5D Fast + Divergence + WF Decay + Events"] --> VETO{"Hard Veto Active?<br/>RQ-03 / BIS-1380 / RQ-02 / EBP / Cash-Drain / SOFR"}
  VETO -->|Yes| FLAT["Bucket: FLAT_VETOED<br/>Max Risk Scalar = 0.00x"]
  VETO -->|No| CONF["Conflict & Haircut Stack<br/>Multi-Horizon Alignment · Inst/Retail Div · WF 0.5x · ΔAR Z · 48h σ_J"]
  CONF --> STR{"Price Extended?<br/>|stretch20Atr| >= 2.0 ATR"}
  STR -->|Yes| WAIT["Bucket: WAIT_PULLBACK<br/>Wait for Entry Trigger · Capped Scalar"]
  STR -->|No| DIR{"Directional Conviction"}
  DIR -->|Bullish| LONG["Bucket: TOP_LONGS<br/>Scalar 0.25x..1.00x + Numeric Trigger & Stop"]
  DIR -->|Bearish| SHORT["Bucket: TOP_SHORTS<br/>Scalar 0.25x..1.00x + Numeric Trigger & Stop"]
```

### Key Decision & Sizing Guarantees

- **Explicit Risk Scalar (`0.00×`, `0.25×`, `0.50×`, `0.75×`, `1.00×`)**: Multi-horizon disagreements (20D structural vs 1–5D tactical), walk-forward decay (`UNDERPERFORMING` → `0.50×` haircut), elevated systemic coupling (`ΔAR Z > +1.0σ`), open-book correlation overlap (`ρ > +0.70` → `0.50×` haircut), and `<48h` high-`σ_J` macro events systematically step down risk rather than relying on binary conviction.
- **PIT Conditional Expectancy**: Each ranked row displays strict point-in-time empirical statistics conditioned on `(Asset × Score Bucket × Dalio Quadrant)`: 20-day hit rate, median directional return, 5% tail CVaR, and sample count `N` (falling back transparently to the asset's unconditional bucket when `N < 15`).
- **Canonical Wilder True-Range `ATR(14)` Sizing**: Position sizing uses true OHLC Wilder `ATR(14)` with unified annualization (`√252` for TradFi, `√365` for 7-day crypto) and explicitly flags close-only fallback mode whenever OHLC bars are unavailable. Hard RQ-03 crypto caps (`≤ 1.00×` at 40% target vol, `0.00×` under veto, `≤ 0.25×` headwind short) and RQ-02 precious-metals defensive overlays are enforced uniformly across both the Action Sheet and the Position Sizer.

---

## 2. Black-76 Dealer GEX, Vanna, Charm & Zero-Gamma Flip

Across **16 listed CME options surfaces** (equity indices `ES`/`NQ`, metals `OG`/`SO`/`HXE`/`PO`, energy `LO`, rates `ZN`, crypto `BTC`/`ETH`, plus **6 CME FX options**: `EUU`/`6E`, `JPU`/`6J`, `GBU`/`6B`, `ADU`/`6A`, `CAU`/`6C`, `CHU`/`6S`), the engine solves implied volatility and exact **Black-76** futures-option Greeks per strike:

$$
\begin{aligned}
\Gamma_{\text{B76}} &= \frac{e^{-rT}\,\phi(d_1)}{F\,\sigma\sqrt{T}} \\
\text{Vanna}_{\text{B76}} &= -\frac{e^{-rT}\,\phi(d_1)\,d_2}{\sigma} \\
\text{GEX}_i(F) &= s_i \cdot \Gamma_{\text{B76}} \cdot \text{OI}_i \cdot M \cdot F^2 \cdot 0.01
\end{aligned}
$$

- **Exact Black-76 Charm**: Because futures have zero carry drift under Black-76, Charm has **no `2rT` drift term** and is reported strictly under the convention `dΔ/dt` per calendar day.
- **Zero-Gamma Flip (`F_flip`)**: Evaluated across a 200-point grid spanning `[0.80 · F₀, 1.20 · F₀]` and refined by bisection to `10⁻⁸ · F₀` precision where `NetGEX(F_flip) = 0`. Above `F_flip` (**Positive Gamma**), dealer re-hedging tends to dampen intraday volatility and pin price near OI Call/Put Walls; below `F_flip` (**Negative Gamma**), directional breakouts tend to accelerate.

:::caution[Unsigned Open-Interest Proxy Honesty & Inverse FX Convention]
1. **Unsigned OI Proxy**: Public CME exchange open interest is unsigned (it does **not** identify customer-tagged OPRA/ISEE dealer inventory). Net GEX applies the institutional sign convention (`s_i = +1` for calls, `s_i = −1` for puts) strictly as a transparent proxy. Treat commodity and FX GEX regimes as contextual liquidity maps rather than audited dealer books, because physical producers frequently sell upside calls and carry desks skew FX option flows.
2. **Inverse-Quoted CME FX Futures (`6J`, `6C`, `6S`)**: CME Yen (`6J`), Canadian Dollar (`6C`), and Swiss Franc (`6S`) futures quote foreign currency per USD (the reciprocal of spot `USDJPY`, `USDCAD`, `USDCHF`). All Black-76 Greeks and Zero-Gamma Flip solves run strictly in native CME futures space first, then transform strikes and walls to spot via `1/K` with **inverted Call/Put Wall labels** so spot charts match true directional hedging boundaries.
:::

---

## 3. Systematic CTA Trend Pivots, Vol-Control Deleveraging & 10-Pair RV Matrix

### 4-Horizon Vol-Scaled CTA Composite & Exact Next-Day Pivots

Following Moskowitz, Ooi & Pedersen (2012) and Baltas & Kosowski (2013/2020), the CTA trend engine computes volatility-scaled time-series momentum across four horizons (`h ∈ {20, 50, 100, 200}` trading days) normalized by 60-day EWMA daily volatility (`σ_d,t`):

$$
\begin{aligned}
s_{h,t} &= \operatorname{clip}\!\left(\frac{\ln(P_t / P_{t-h})}{\sigma_{d,t}\sqrt{h}},\; -2,\; +2\right) \\
S_t &= \frac{1}{4}\sum_{h \in \{20,50,100,200\}} s_{h,t} \in [-2, +2]
\end{aligned}
$$

Holding end-of-day `σ_d,t` fixed, the next-day composite `S_(t+1)(P)` is strictly monotonic in log-price. A 75-iteration bisection solver extracts exact next-day CTA flip levels `P*(τ)` for every positioning threshold `τ ∈ {−2, −1, 0, +1, +2}` (Strong Short, Short, Flat, Long, Strong Long).

### Vol-Control Mechanical Leverage & Closed-Form 1D Shock Trigger

Target-volatility funds (Moreira & Muir, 2017; S&P Risk Control convention) scale exposure inversely with the **maximum** of fast and slow realized volatilities (`10D`, `20D`, `60D`), cutting leverage rapidly on shocks while re-levering slowly (`σ_target = 10%`, `L_max = 1.5×` TradFi, `1.0×` crypto; `A = 252` TradFi, `365` crypto):

$$
\begin{aligned}
L_t &= \min\!\left(L_{\max},\; \frac{\sigma_{\text{target}}}{\max(\text{RV}_{10}, \text{RV}_{20}, \text{RV}_{60})}\right) \\
\bigl|r^*_{t+1}\bigr| &= \sqrt{\max\!\left(0,\; \frac{10}{A}\,\sigma_{\text{trig}}^2 - \sum_{i=0}^{8} r_{t-i}^2\right)}
\end{aligned}
$$

When `|r*_(t+1)|` compresses below `1.5%`, a single sharp daily swing pushes 10-day realized volatility above the trigger threshold and unleashes mechanical deleveraging supply.

### 10-Pair Relative Value (RV) Matrix

Complements directional setups with ten beta/volatility-neutral macro spreads (`XAU/XAG`, `XAU/HG`, `ES/NQ`, `SPY/IWM`, `ETH/BTC`, `CL/BZ`, `EUR/GBP`, `AUD/JPY`, `2s10s`, `5s30s`), pairing **252-day spread Z-scores**, **60-day AR(1) Ornstein–Uhlenbeck mean-reversion half-lives** (`HL = −ln(2) / ln(φ̂)`), 20-day momentum, vol-adjusted carry, and Dalio Quadrant affinity.

---

## 4. Meucci (2009) Correlation PCA `N_eff` & CRO Portfolio Risk

Holding five separate tickets that all lose money on a +10 bp real-yield spike is not diversification. The **CRO Portfolio Risk Cockpit** evaluates live open positions directly in **true equity-relative weights** (`w_i = SignedNotional_i / E`, never normalized to 100%) with inverse CME futures (`6J1!`, `6C1!`, `6S1!`) sign-flipped to canonical spot exposure.

```mermaid
flowchart TD
  BOOK["Open Book Positions<br/>Equity-Relative Weights w_i = SignedNotional_i / Equity"] --> COV["Sample Covariance Σ (W=126D/252D)<br/>Ledoit-Wolf Shrinkage if W < 3N or κ > 1000"]
  COV --> PCA["Correlation PCA: R = D⁻¹ΣD⁻¹ = EΛEᵀ<br/>Vol-Weighted Exposure w_vol = D w"]
  PCA --> NEFF["Shannon N_eff & HHI N_eff<br/>Alert if N_eff < max(1.5, 0.45N) or PC1 >= 65%"]
  COV --> VAR["5D & 20D VaR / CVaR (95% & 99%)<br/>Historical + Parametric + Euler Component VaR"]
  COV --> EVAR["72h Portfolio Event-VaR<br/>Corr-Adjusted √(sᵀ R s) vs Worst-Case Sum"]
  NEFF --> SIM["Pre-Trade Marginal Risk Simulator<br/>Verdict: DIVERSIFYING / ADDITIVE / CONCENTRATING_WARNING"]
  VAR --> SIM
```

### Meucci (2009) Effective Number of Independent Bets

Running eigendecomposition on the **correlation matrix** `R = D⁻¹ΣD⁻¹ = EΛEᵀ` with volatility-weighted exposures `w_vol = Dw` preserves exact total portfolio variance (`wᵀΣw = w_volᵀ R w_vol`) while preventing a single high-volatility asset (such as BTC) from mechanically dominating PC1:

$$
\begin{aligned}
v_k &= \bigl(E^{\top} w_{\text{vol}}\bigr)_k^2 \,\lambda_k, \qquad p_k = \frac{v_k}{\sum_j v_j} \\
N_{\text{eff}}^{\text{Shannon}} &= \exp\!\left(-\sum_k p_k \ln p_k\right), \qquad N_{\text{eff}}^{\text{HHI}} = \frac{1}{\sum_k p_k^2}
\end{aligned}
$$

- **Ledoit–Wolf Diagonal Shrinkage**: Automatically activates when sample depth is narrow (`W < 3N`) or covariance conditioning degrades (`κ > 1000`).
- **Deterministic Macro Factor Labeling**: Each principal component is oriented and labeled against five macro anchors (`US500`, `DXY`, `DGS10`, `XAUUSD`, `CL1`).
- **5D/20D Swing VaR, Euler Component CVaR & 72h Event-VaR**: Computes both rolling-window historical and parametric 95%/99% VaR and Expected Shortfall (CVaR), exact Euler per-position risk shares summing to 100%, and 72-hour upcoming scheduled macro **Event-VaR** combining open weights with DJKS implied jumps (`σ_J`).
- **Pre-Trade Marginal Risk Simulator**: Evaluates any candidate trade before execution, returning before/after `Δ5D VaR`, `Δ20D CVaR`, `ΔBook Heat`, `ΔN_eff`, `ΔPC1%`, max signed correlation with the open book, and a deterministic `DIVERSIFYING`, `ADDITIVE`, or `CONCENTRATING_WARNING` verdict.

---

## 5. Cross-Asset Macro Fair-Value Residual Z (Strict PIT Ridge + ECM Gate)

Across **16 cross-asset anchors** (8 core: `DXY`, `EURUSD`, `USDJPY`, `GBPUSD`, `AUDUSD`, `XAUUSD`, `DGS10`, `US500`; plus 8 extended: `USDCAD`, `USDCHF`, `NZDUSD`, `XAGUSD`, `CL1`, `HG1`, `NQ1`, `BTCUSD`), the fair-value engine estimates out-of-sample macro valuation residuals strictly free of look-ahead bias (Clark & MacDonald, 1998; Hoerl & Kennard, 1970):

$$
\begin{aligned}
\hat{\beta}_{t-1} &= \arg\min_{\beta}\; \bigl\|y_{[t-W,t-1]} - \beta_0 - Z_{[t-W,t-1]}\beta\bigr\|_2^2 + \lambda\|\beta\|_2^2 \\
e_t &= y_t - \bigl(\hat{\beta}_0 + z_t^{\top}\hat{\beta}_{t-1}\bigr)
\end{aligned}
$$

$$
\begin{aligned}
Z_{\text{FV},t} &= \frac{e_t - \bar{e}_{126}}{s_{e,126}} \\
\Delta e_t &= \alpha + \gamma e_{t-1} + \varepsilon_t \quad \text{over } [t-252, t-1]
\end{aligned}
$$

- **Strict PIT Parameters**: Rolling training window `W = 504` trading days (minimum `126D`), Ridge penalty `λ = 15.0` with an unpenalized intercept, predictor standardization estimated strictly on `[t−W, t−1]`, and 126-day trailing residual Z-score (`Z_FV`).
- **ECM Decoupling Gate (Engle & Granger, 1987)**: A valuation dislocation is only mean-reverting if the error-correction slope `γ` is statistically negative and the model retains out-of-sample explanatory power. Whenever `half-life > 60` trading days, `t_γ > −2.87` (MacKinnon 2010 `N=1` constant-only OOS Dickey–Fuller 5% critical value at `T=252`), or `R²_OOS ≤ 0`, the engine raises **`REGIME DECOUPLED`** — preventing false rich/cheap calls during structural regime breaks (for example, post-2022 sovereign central-bank gold demand decoupling `XAUUSD` from US 10Y TIPS real yields).
- **`DGS10` Anti-Tautology Guard**: The 10Y Treasury nominal yield model strictly forbids pairing `FRED:DFII10` and `FRED:T10YIE` jointly, eliminating circular Fisher-identity tautology (`DGS10 ≈ DFII10 + T10YIE`). It is paired with the Cleveland Fed 10Y Inflation Risk Premium (`CLEVE:IRP_10Y_MODEL`) and TIPS liquidity spread (`tipsLiq10yBp`).

---

## 6. G8 Central Bank Matrix (8 CBs · 39 Global CBs) & Exact Biggs–Mayer–Pick China Credit Impulse

### Unified 8-Central-Bank G8 Short-End Pricing Matrix (+ 39 Global CB Policy Matrix)

| Central Bank | Native Short-End Curve & Bootstrap Convention | Explicit Methodological Safeguard |
|---|---|---|
| **Fed (`USD`)** | CME FedWatch 30D Fed Funds Futures vs FOMC SEP Dot Plot | Reports explicit `Market − Dot Plot (bp)` policy divergence |
| **ECB (`EUR`)** | Eurozone `€STR` OIS & forward strip SVD bootstrap | Meeting-date step alignment across Governing Council dates |
| **BoE (`GBP`)** | BoE SONIA OIS Spot Curve (`1M–2Y`) in **continuous log-DF SVD space** (`−ln DF(T_k)`) | Eliminates the `+8 to +12 bp` annual-effective compounding trap |
| **BoJ (`JPY`)** | JSDA Tokyo GC Repo (`TRR`, ACT/365 simple DF) spliced to short JGBs | Computes GC-repo basis vs BoJ uncollateralized call and flags **GC-Repo Specialness** |
| **RBA (`AUD`)** | Official RBA Statistical Tables `F1` & `F17` continuous zero-coupon yields | Surfaces explicit AGS-vs-OIS swap-spread caveat |
| **BoC (`CAD`)** | Official Bank of Canada Valet (`CORRA`, policy target, 2Y GoC) | Tracks `CORRA − Target` basis alongside 12M priced path |
| **SNB (`CHF`)** | Official SNB `zirepo` overnight (`H0`) + **forward SARON `H2–H5`** (ACT/360) | Strictly excludes backward-looking compounded indices `H6–H8` |
| **RBNZ (`NZD`)** | Official RBNZ OCR, BKBM & NZGB short-end curve (`rbnz_bkbm_swap_continuous_df`) | Continuous discount-factor bootstrap paired with 13/13 official CB RSS communications |

### Exact Biggs–Mayer–Pick (2010) China Credit Impulse

Static private debt-to-GDP ratios (`GLOBAL:BIS_CN_PRIVATE_CREDIT_GDP`, BIS series `770`) measure debt **stock**, not credit acceleration. Following **Biggs, Mayer & Pick (2010, DNB WP 248)**, ΦARK WATCH combines domestic-currency private non-financial credit (`GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC`) with the `% GDP` ratio (`770`) to recover exact 4-quarter nominal GDP `Y_t` and compute the exact second derivative of credit flows:

$$
\begin{aligned}
Y_t &= \frac{100 \cdot C_{\text{XDC},t}}{R_{770,t}} \\
\text{CI}_{4Q,t} &= \frac{C_t - C_{t-4}}{Y_t} - \frac{C_{t-4} - C_{t-8}}{Y_{t-4}} \quad (\%\text{ GDP})
\end{aligned}
$$

This removes the nominal-GDP growth-wedge distortion embedded in naive ratio second differences (retaining ratio differencing strictly as a labeled fallback when `XDC` stock is absent). Subject to a strict `+90`-day PIT BIS lag, inflections in `DIY:CN_CREDIT_IMPULSE_GDP_PCT` historically lead copper (`HG1`), `AUDUSD`, and emerging-market cyclicals by 6–9 months, complemented by **OECD CLI Diffusion** (`DIY:OECD_CLI_DIFFUSION_PCT`) and **22-Economy Multi-Country Relative Economic Surprise Spreads** (`ESI_US − ESI_X`).

---

## 7. Related Glossary Terms & Live Terminal Links

- **Glossary**: [`dealer_gex_zero_gamma`](/glossary/dealer_gex_zero_gamma/) · [`cta_trend_pivots`](/glossary/cta_trend_pivots/) · [`vol_control_deleveraging`](/glossary/vol_control_deleveraging/) · [`meucci_pca_neff`](/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/glossary/macro_fair_value_z/) · [`g7_cb_pricing_matrix`](/glossary/g7_cb_pricing_matrix/) · [`biggs_credit_impulse`](/glossary/biggs_credit_impulse/) · [`ici_weekly_flows`](/glossary/ici_weekly_flows/) · [`relative_esi_spread`](/glossary/relative_esi_spread/) · [`rv_pair_matrix`](/glossary/rv_pair_matrix/)
- **Companion Docs**: [Cross-Asset Correlation & Systemic Risk](/quant/cross-asset-systemic/) · [Macro Event Intelligence & DJKS Jump](/quant/event-intelligence/) · [G8 FX & Central Banks Desk](/desks/g8-fx-central-banks/) · [Tier 0–2 Source Hierarchy & Data Catalog](/governance/data-catalog/)
- **Live Workspaces**: [Daily Action Sheet ↗](https://watch.srikresna.tech/?page=overview) · [CRO Portfolio Cockpit ↗](https://watch.srikresna.tech/?page=quant_matrix) · [GEX, CTA & RV Matrix ↗](https://watch.srikresna.tech/?page=flow_cme) · [G8 & 39-CB Policy Matrix ↗](https://watch.srikresna.tech/?page=macro_rates)
