export interface CuratedSpread {
  readonly id: string
  readonly labelId: string
  readonly labelEn: string
  readonly expression: string
  readonly targetSymbol: string
  readonly unitHintId: string
  readonly unitHintEn: string
}

export const CURATED_SPREADS: readonly CuratedSpread[] = [
  {
    id: "gold_copper",
    labelId: "Gold / Copper",
    labelEn: "Gold / Copper",
    expression: "PRICE:XAUUSD / PRICE:HG1",
    targetSymbol: "ES1",
    unitHintId: "XAUUSD ($/oz) ÷ HG1 ($/lb) → Rasio siklikal defensif",
    unitHintEn: "XAUUSD ($/oz) ÷ HG1 ($/lb) → Defensive-to-cyclical ratio"
  },
  {
    id: "gold_silver",
    labelId: "Gold / Silver",
    labelEn: "Gold / Silver",
    expression: "PRICE:XAUUSD / PRICE:XAGUSD",
    targetSymbol: "XAUUSD",
    unitHintId: "XAUUSD ($/oz) ÷ XAGUSD ($/oz) → Rasio logam mulia",
    unitHintEn: "XAUUSD ($/oz) ÷ XAGUSD ($/oz) → Precious metals ratio"
  },
  {
    id: "curve_2s10s",
    labelId: "Kurva 2s10s",
    labelEn: "2s10s Curve",
    expression: "FRED:DGS10 - FRED:DGS2",
    targetSymbol: "ES1",
    unitHintId: "DGS10 (%) − DGS2 (%) → Slope kurva dalam persentase poin",
    unitHintEn: "DGS10 (%) − DGS2 (%) → Yield curve slope in percentage points"
  },
  {
    id: "net_liquidity",
    labelId: "Net Liquidity Fed",
    labelEn: "Net Liquidity",
    expression: "FRED:WALCL - FISCAL:TGA_DAILY - FRED:RRPONTSYD * 1000",
    targetSymbol: "BTCUSD",
    unitHintId: "WALCL ($M) − TGA ($M) − RRP ($B × 1000 → $M) = Net Liquidity ($M)",
    unitHintEn: "WALCL ($M) − TGA ($M) − RRP ($B × 1000 → $M) = Net Liquidity ($M)"
  },
  {
    id: "btc_nq1",
    labelId: "BTC / Nasdaq (NQ1)",
    labelEn: "BTC / NQ1",
    expression: "PRICE:BTCUSD / PRICE:NQ1",
    targetSymbol: "DXY",
    unitHintId: "BTCUSD ($) ÷ NQ1 (pts) → Kekuatan relatif kripto terhadap teknologi",
    unitHintEn: "BTCUSD ($) ÷ NQ1 (pts) → Crypto relative strength vs tech"
  },
  {
    id: "ofr_repo_stress",
    labelId: "OFR Repo Stress (bp)",
    labelEn: "OFR Repo Stress (bp)",
    expression: "(OFR:REPO_DVP_RATE - FRED:SOFR) * 100",
    targetSymbol: "ES1",
    unitHintId: "(DVP − SOFR) × 100 bp → Premi kelangkaan kolateral repo bilateral",
    unitHintEn: "(DVP − SOFR) × 100 bp → Bilateral cleared repo funding stress premium"
  },
  {
    id: "interdealer_repo_squeeze",
    labelId: "Interdealer Repo Squeeze (bp)",
    labelEn: "Interdealer Repo Squeeze (bp)",
    expression: "(OFR:REPO_GCF_RATE - OFR:REPO_TRI_RATE) * 100",
    targetSymbol: "PRICE:TLT",
    unitHintId: "(GCF − Tri-Party) × 100 bp → Kemacetan neraca antar-dealer Treasury",
    unitHintEn: "(GCF − Tri-Party) × 100 bp → Interdealer balance-sheet congestion spread"
  },
  {
    id: "cboe_corr_slope",
    labelId: "CBOE Implied Corr Slope",
    labelEn: "CBOE Implied Corr Slope",
    expression: "CBOE:COR1M - CBOE:COR3M",
    targetSymbol: "ES1",
    unitHintId: "COR1M − COR3M → Inversi positif (> 0) menandai risiko panik sistemik",
    unitHintEn: "COR1M − COR3M → Positive inversion (> 0) flags systemic correlation panic"
  },
  {
    id: "moodys_long_credit",
    labelId: "Moody's Long-Cycle Credit",
    labelEn: "Moody's Long-Cycle Credit",
    expression: "FRED:DBAA - FRED:DAAA",
    targetSymbol: "ES1",
    unitHintId: "Baa − Aaa (%) sejak 1986 → Spread kredit siklus panjang tanpa batas lisensi",
    unitHintEn: "Baa − Aaa (%) since 1986 → Full-cycle corporate credit spread"
  },
  {
    id: "eurozone_btp_bund",
    labelId: "Eurozone BTP−Bund (bp)",
    labelEn: "Eurozone BTP−Bund (bp)",
    expression: "(ECB:BTP_10Y - ECB:BUND_10Y) * 100",
    targetSymbol: "EURUSD",
    unitHintId: "(BTP 10Y − Bund 10Y) × 100 bp → Barometer fragmentasi fiskal Zona Euro",
    unitHintEn: "(BTP 10Y − Bund 10Y) × 100 bp → Eurozone sovereign fragmentation spread"
  },
  {
    id: "vol_of_vol_regime",
    labelId: "Vol-of-Vol Regime",
    labelEn: "Vol-of-Vol Regime",
    expression: "CBOE:VVIX / FRED:VIXCLS",
    targetSymbol: "NQ1",
    unitHintId: "VVIX ÷ VIX → Rasio konveksitas permintaan lindung nilai ekor institusional",
    unitHintEn: "VVIX ÷ VIX → Institutional tail-hedge convexity ratio"
  }
]
