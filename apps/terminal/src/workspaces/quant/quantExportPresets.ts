import { QUANT_CORE_ASSETS } from "@phark/shared"

export interface QuantExportPreset {
  readonly id: string
  readonly labelId: string
  readonly labelEn: string
  readonly ids: readonly string[]
}

export const QUANT_EXPORT_PRESETS: readonly QuantExportPreset[] = [
  {
    id: "macro_core",
    labelId: "Makro Inti",
    labelEn: "Macro Core",
    ids: ["FRED:DFII10", "FRED:DGS2", "FRED:DGS10", "FRED:T10YIE", "FRED:BAMLH0A0HYM2", "FRED:VIXCLS"]
  },
  {
    id: "core_prices",
    labelId: "Harga 14 Aset",
    labelEn: "14 Asset Prices",
    ids: QUANT_CORE_ASSETS.map((s) => `PRICE:${s}`)
  },
  {
    id: "pit_signals",
    labelId: "Sinyal PIT",
    labelEn: "PIT Signals",
    ids: [
      "SIGNAL:REGIME_SCORE",
      "SIGNAL:PILLAR_A",
      "SIGNAL:PILLAR_B",
      "SIGNAL:PILLAR_C",
      "SIGNAL:PILLAR_D",
      "SIGNAL:PILLAR_E",
      "SIGNAL:PILLAR_F"
    ]
  },
  {
    id: "treasury_plumbing",
    labelId: "Treasury Plumbing & Repo",
    labelEn: "Treasury Plumbing & Repo",
    ids: [
      "OFR:REPO_DVP_RATE",
      "OFR:REPO_GCF_RATE",
      "OFR:REPO_TRI_RATE",
      "FRED:SOFR",
      "OFR:FSI_TOTAL",
      "OFR:FSI_FUNDING",
      "OFR:MMF_REPO_FICC",
      "PD:UST_TOTAL_M",
      "PD:UST_COUPONS_M",
      "PD:FAILS_DELIVER_M"
    ]
  },
  {
    id: "global_dollar_sovereign",
    labelId: "Dolar Global & Sovereign",
    labelEn: "Global Dollar & Sovereign",
    ids: [
      "XCCY:EURUSD_3M",
      "XCCY:USDJPY_3M",
      "XCCY:GBPUSD_3M",
      "ECB:EXCESS_LIQ",
      "ECB:BTP_10Y",
      "ECB:BUND_10Y",
      "MOF_BOJ:JP_OUTWARD_BONDS",
      "TIC:UST_NET_OFFICIAL",
      "GLOBAL:BIS_GLI_USD",
      "IMF:COFER_USD_SHARE"
    ]
  },
  {
    id: "vol_surface_credit",
    labelId: "Permukaan Vol & Kredit",
    labelEn: "Vol Surface & Credit",
    ids: [
      "CBOE:VVIX",
      "CBOE:COR1M",
      "CBOE:COR3M",
      "CBOE:SKEW",
      "YAHOO:MOVE",
      "FRED:VIXCLS",
      "FRED:DBAA",
      "FRED:DAAA",
      "FRED:BAMLH0A0HYM2",
      "PRICE:TLT"
    ]
  },
  {
    id: "crypto_inst",
    labelId: "Institusi Kripto",
    labelEn: "Crypto Institutional",
    ids: [
      "PRICE:BTCUSD",
      "PRICE:ETHUSD",
      "DERIBIT:BTC_DVOL",
      "DERIBIT:ETH_DVOL",
      "DERIBIT:BTC_VRP30",
      "DERIBIT:BTC_RR25_30D",
      "STABLE:FIAT_USD_B",
      "STABLE:USDE_SHARE_PCT",
      "STABLE:USDT_PEG_DEV_BP",
      "ONCHAIN:BTC_MVRV_Z365",
      "ONCHAIN:BTC_EX_NETFLOW_M"
    ]
  },
  {
    id: "physical_commodities",
    labelId: "Komoditas Fisik & Energi",
    labelEn: "Physical Commodities & Energy",
    ids: [
      "PRICE:XAUUSD",
      "PRICE:XAGUSD",
      "PRICE:HG1",
      "PRICE:CL1",
      "PRICE:XLE",
      "COMEX:GC_REG_PCT",
      "COMEX:SI_REG_PCT",
      "COMEX:HG_REG_PCT",
      "CME:RNSK_OG",
      "CME:BM20_GC",
      "EIA:CRUDE_COMMERCIAL",
      "EIA:CRUDE_CUSHING",
      "EIA:NATGAS_STORAGE"
    ]
  }
]
