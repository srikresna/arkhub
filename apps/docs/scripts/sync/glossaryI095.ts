import { WATCH_GLOSSARY_I095 } from "../../../../packages/shared/src/watchGlossaryI095.ts"

export const GLOSSARY_I095 = WATCH_GLOSSARY_I095

export const GLOSSARY_I095_LINKS: Readonly<
  Record<string, { slug: string; labelEn: string; labelId: string; watchPage: string }>
> = {
  vvix_cor_vol: {
    slug: "/quant/cross-asset-systemic/",
    labelEn: "Cross-Asset Correlation & Systemic Risk",
    labelId: "Korelasi Lintas Aset & Risiko Sistemik",
    watchPage: "risk_vol",
  },
  ofr_stfm_fsi: {
    slug: "/models/daily-pulse-shapley/",
    labelEn: "Layers 1B & 2B: Daily Pulse & Shapley R²",
    labelId: "Lapis 1B & 2B: Daily Pulse & Shapley R²",
    watchPage: "liq_plumbing",
  },
  primary_dealer_capacity: {
    slug: "/models/daily-pulse-shapley/",
    labelEn: "Layers 1B & 2B: Daily Pulse & Shapley R²",
    labelId: "Lapis 1B & 2B: Daily Pulse & Shapley R²",
    watchPage: "liq_fiscal",
  },
  fiscal_mts_allotments: {
    slug: "/models/master-compass/",
    labelEn: "Master Compass v2 & Dalio Quadrant",
    labelId: "Kompas Utama v2 & Kuadran Dalio",
    watchPage: "liq_fiscal",
  },
  mof_jp_weekly_flows: {
    slug: "/quant/diagnostics-2025/",
    labelEn: "Structural Diagnostics (BSADF & BIS-105)",
    labelId: "Diagnostik Struktural (BSADF & BIS-105)",
    watchPage: "liq_global",
  },
  tic_capital_flows: {
    slug: "/quant/diagnostics-2025/",
    labelEn: "Structural Diagnostics (BSADF & BIS-105)",
    labelId: "Diagnostik Struktural (BSADF & BIS-105)",
    watchPage: "liq_global",
  },
  imf_cofer_irfcl: {
    slug: "/quant/seasonality-gli-divergence/",
    labelEn: "Seasonality, GLI Cycle & Divergence",
    labelId: "Musiman, Siklus GLI & Divergensi",
    watchPage: "liq_global",
  },
  deribit_dvol_skew: {
    slug: "/models/impact-matrix/",
    labelEn: "14-Asset IMPACT Matrix & Calibration",
    labelId: "Matriks 14 Aset IMPACT & Kalibrasi",
    watchPage: "flow_crypto",
  },
  cme_rnsk_basis_momentum: {
    slug: "/models/impact-matrix/",
    labelEn: "14-Asset IMPACT Matrix & Calibration",
    labelId: "Matriks 14 Aset IMPACT & Kalibrasi",
    watchPage: "flow_cme",
  },
  comex_registered_eligible: {
    slug: "/models/impact-matrix/",
    labelEn: "14-Asset IMPACT Matrix & Calibration",
    labelId: "Matriks 14 Aset IMPACT & Kalibrasi",
    watchPage: "flow_cme",
  },
}
