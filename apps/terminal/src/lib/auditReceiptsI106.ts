import {
  buildPythonVerifyScript,
  fmtNum,
  fmtSignedNum,
  type CalculationReceiptData,
  type CalculationReceiptStep
} from "./auditReceiptsCore"

type ReceiptPayload = Readonly<Record<string, unknown>> | object | null | undefined

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return {}
}

function asRecordList(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === "object" && !Array.isArray(item)
  )
}

function getNum(obj: Record<string, unknown>, key: string): number | null {
  const v = obj[key]
  return typeof v === "number" && Number.isFinite(v) ? v : null
}

function getStr(obj: Record<string, unknown>, key: string): string | null {
  const v = obj[key]
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : null
}

function getBool(obj: Record<string, unknown>, key: string): boolean {
  return obj[key] === true
}

function getStrArray(obj: Record<string, unknown>, key: string): string[] {
  const v = obj[key]
  if (!Array.isArray(v)) return []
  return v.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
}

function humanizeCode(code: string | null, fallback = "N/A"): string {
  if (!code) return fallback
  return code
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export function buildSectorClockReceipt(
  data: ReceiptPayload,
  asOf = ""
): CalculationReceiptData {
  const rec = asRecord(data)
  const resolvedAsOf = getStr(rec, "as_of") ?? asOf
  const dalioQuadrant = getStr(rec, "dalio_quadrant") ?? "UNKNOWN"
  const gliPhase = getStr(rec, "gli_phase") ?? "UNKNOWN"
  const clockAlignment = getNum(rec, "clock_alignment_pct")
  const favored = getStrArray(rec, "favored_sectors")
  const cycDef = asRecord(rec["cyclical_defensive"])
  const sectors = asRecordList(rec["sectors"])
  const quadMatrix = asRecordList(rec["quadrant_matrix"])

  const formula =
    "JdK Double-WMA: RS_raw = 100 * (Sector/SPY); w1 = WMA_10(RS_raw); w2 = WMA_20(w1); RS_Ratio = clamp(100 * w1 / w2, 90, 110); RS_Momentum = clamp(WMA_5(WMA_5(100 * RS_Ratio_t / RS_Ratio_{t-10})), 90, 110); CycDef = mean(XLY,XLI,XLF,XLK,XLB,XLE) / mean(XLP,XLU,XLV)"

  const steps: CalculationReceiptStep[] = [
    {
      label: `Cyclical vs Defensive Ratio (${humanizeCode(getStr(cycDef, "stance"), "Neutral")})`,
      seriesId: "PRICE:SPY",
      rawValue: `Ratio ${fmtNum(getNum(cycDef, "ratio"), 3)} · 20D ${fmtSignedNum(getNum(cycDef, "delta_20d_pct"), 2, "%")}`,
      transformed: `60D ${fmtSignedNum(getNum(cycDef, "delta_60d_pct"), 2, "%")}`,
      weight: "6 Cyc / 3 Def",
      contribution: `Z252 ${fmtSignedNum(getNum(cycDef, "z_252d"), 2, "σ")}`,
      asOf: resolvedAsOf
    }
  ]

  for (const sec of sectors) {
    const sym = (getStr(sec, "symbol") ?? "SECTOR").toUpperCase()
    const name = getStr(sec, "name_en") ?? sym
    const bucket = humanizeCode(getStr(sec, "bucket"), "Sector")
    const rrg = humanizeCode(getStr(sec, "rrg_quadrant"), "Neutral")
    const isFav = getBool(sec, "is_favored_now")
    steps.push({
      label: `${sym} (${name})`,
      seriesId: `PRICE:${sym}`,
      rawValue: `Close ${fmtNum(getNum(sec, "close"), 2)} · 20D ${fmtSignedNum(getNum(sec, "ret_20d_pct"), 2, "%")} · 60D ${fmtSignedNum(getNum(sec, "ret_60d_pct"), 2, "%")}`,
      transformed: `RS-Ratio ${fmtNum(getNum(sec, "rs_ratio"), 1)} · RS-Mom ${fmtNum(getNum(sec, "rs_momentum"), 1)} (${rrg})`,
      weight: `${bucket} · ${isFav ? "Favored" : "Neutral"}`,
      contribution: `20D vs SPY ${fmtSignedNum(getNum(sec, "rs_20d_vs_spy_pct"), 2, "%")}`,
      asOf: getStr(sec, "as_of") ?? resolvedAsOf
    })
  }

  const quadSummary = quadMatrix
    .map((q) => {
      const qName = humanizeCode(getStr(q, "quadrant"), "Quad")
      const nObs = getNum(q, "n_obs")
      return `${qName}: n=${nObs !== null ? Math.round(nObs) : 0}`
    })
    .join(" · ")

  const exportSeriesIds = Array.from(
    new Set([
      "PRICE:SPY",
      ...sectors.map((s) => `PRICE:${(getStr(s, "symbol") ?? "").toUpperCase()}`).filter((id) => id !== "PRICE:"),
      "PRICE:XLB",
      "PRICE:XLC",
      "PRICE:XLE",
      "PRICE:XLF",
      "PRICE:XLI",
      "PRICE:XLK",
      "PRICE:XLP",
      "PRICE:XLRE",
      "PRICE:XLU",
      "PRICE:XLV",
      "PRICE:XLY"
    ])
  )

  return {
    id: "i106-sector-rotation-clock",
    title: "Sector Rotation & Investment Clock (11 GICS Sectors)",
    subtitle:
      "RRG-style relative strength and cyclical-to-defensive breadth mapped onto the active Dalio growth/inflation quadrant",
    headlineValue: `${humanizeCode(dalioQuadrant)} · Alignment ${fmtNum(clockAlignment, 1, "%")} · Cyc/Def Z ${fmtSignedNum(getNum(cycDef, "z_252d"), 2, "σ")}`,
    asOf: resolvedAsOf,
    formula,
    params: [
      { label: "Calibration Status", value: getStr(rec, "calibration_status") ?? "DISPLAY_ONLY" },
      { label: "Dalio Quadrant", value: humanizeCode(dalioQuadrant) },
      { label: "GLI Phase", value: humanizeCode(gliPhase) },
      { label: "Clock Alignment", value: fmtNum(clockAlignment, 1, "%") },
      { label: "Favored Sectors", value: favored.length > 0 ? favored.join(", ") : "N/A" }
    ],
    steps,
    notes: [
      "DISPLAY_ONLY disclosure: this framework is analytical context and does not alter composite Regime Score weights in pillars.py.",
      "Academic foundation: Greetham (2004, Merrill Lynch, The Investment Clock) and Stangl, Jacobsen & Visaltanachoti (2009, Managerial Finance 35(11)), who find pure sector rotation adds only 1.1% to 2.3% per year even with perfect foresight.",
      "Combining regime expectations with live JdK double-WMA RS-Ratio, RS-Momentum, and the equal-weighted Cyclical/Defensive ratio guards against lagging macro classifications.",
      ...(quadSummary ? [`Historical quadrant sample coverage: ${quadSummary}.`] : []),
      "Export CSV or Markdown directly from this receipt, or verify raw ETF price histories via /api/quant/v1/export."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: "Sector Rotation & Investment Clock (I-106)",
      formula,
      seriesIds: exportSeriesIds
    })
  }
}

export function buildFiscalDivergenceReceipt(
  data: ReceiptPayload,
  asOf = ""
): CalculationReceiptData {
  const rec = asRecord(data)
  const resolvedAsOf = getStr(rec, "as_of") ?? asOf
  const actualYear = getNum(rec, "actual_year")
  const forecastYear = getNum(rec, "forecast_year")
  const source = getStr(rec, "source") ?? "IMF WEO / Fiscal Monitor"
  const summary = asRecord(rec["summary"])
  const countries = asRecordList(rec["countries"])

  const formula =
    "FiscalImpulse_t = -(CAPB_t - CAPB_{t-1}) [pp potential GDP]; TwinBalance_i = FiscalBalance_i + CurrentAccount_i (% GDP); InterestBurden_i = max(0, PrimaryBalance_i - FiscalBalance_i); US_vs_G7 = Metric_US - mean(G7_ex_US)"

  const steps: CalculationReceiptStep[] = [
    {
      label: "US vs G7 ex-US Fiscal Spread",
      seriesId: "IMF_FISCAL:USA_BALANCE_GDP",
      rawValue: `US Bal ${fmtSignedNum(getNum(summary, "us_fiscal_balance_pct"), 2, "%")} vs G7 ${fmtSignedNum(getNum(summary, "g7_ex_us_avg_balance_pct"), 2, "%")}`,
      transformed: `US Imp ${fmtSignedNum(getNum(summary, "us_fiscal_impulse_pp"), 2, " pp")} vs G7 ${fmtSignedNum(getNum(summary, "g7_ex_us_avg_impulse_pp"), 2, " pp")}`,
      weight: `Bal Spread ${fmtSignedNum(getNum(summary, "us_minus_g7_balance_pp"), 2, " pp")}`,
      contribution: `Impulse Spread ${fmtSignedNum(getNum(summary, "us_minus_g7_impulse_pp"), 2, " pp")}`,
      asOf: resolvedAsOf
    }
  ]

  for (const row of countries) {
    const iso3 = (getStr(row, "iso3") ?? getStr(row, "code") ?? "G8").toUpperCase()
    const currency = getStr(row, "currency") ?? iso3
    const name = getStr(row, "name_en") ?? iso3
    const stance = humanizeCode(getStr(row, "stance"), "Neutral")
    const f1Label = forecastYear !== null ? `${Math.round(forecastYear)}F` : "NextF"
    steps.push({
      label: `${iso3} (${name} · ${currency})`,
      seriesId: `IMF_FISCAL:${iso3}_BALANCE_GDP`,
      rawValue: `Bal ${fmtSignedNum(getNum(row, "fiscal_balance_pct"), 2, "%")} (${f1Label} ${fmtSignedNum(getNum(row, "fiscal_balance_next_f_pct"), 2, "%")}) · CAPB ${fmtSignedNum(getNum(row, "capb_pct"), 2, "%")}`,
      transformed: `Debt ${fmtNum(getNum(row, "gross_debt_pct"), 1, "%")} (3Y ${fmtSignedNum(getNum(row, "debt_delta_3y_pp"), 1, " pp")}) · Twin ${fmtSignedNum(getNum(row, "twin_balance_pct"), 2, "%")}`,
      weight: `${stance} · Int ${fmtNum(getNum(row, "interest_burden_pct"), 2, "%")}`,
      contribution: `Impulse ${fmtSignedNum(getNum(row, "fiscal_impulse_pp"), 2, " pp")}`,
      asOf: resolvedAsOf
    })
  }

  const expCount = getNum(summary, "expansionary_count")
  const neuCount = getNum(summary, "neutral_count")
  const conCount = getNum(summary, "consolidation_count")
  const exportSeriesIds = Array.from(
    new Set(
      countries.length > 0
        ? countries.flatMap((c) => {
            const iso = (getStr(c, "iso3") ?? "").toUpperCase()
            return iso ? [`IMF_FISCAL:${iso}_BALANCE_GDP`, `IMF_FISCAL:${iso}_CAPB_GDP`] : []
          })
        : [
            "IMF_FISCAL:USA_BALANCE_GDP",
            "IMF_FISCAL:USA_CAPB_GDP",
            "IMF_FISCAL:DEU_BALANCE_GDP",
            "IMF_FISCAL:DEU_CAPB_GDP",
            "IMF_FISCAL:GBR_BALANCE_GDP",
            "IMF_FISCAL:JPN_BALANCE_GDP"
          ]
    )
  ).slice(0, 12)

  return {
    id: "i106-g8-fiscal-divergence",
    title: "G8 Fiscal Policy Divergence & IMF CAPB Impulse",
    subtitle:
      "Cyclically adjusted primary balance impulse, gross debt trajectory, interest burden proxy, and twin deficits across 10 G8 and Eurozone economies",
    headlineValue: `US-G7 Bal ${fmtSignedNum(getNum(summary, "us_minus_g7_balance_pp"), 2, " pp")} · Impulse ${fmtSignedNum(getNum(summary, "us_minus_g7_impulse_pp"), 2, " pp")}`,
    asOf: resolvedAsOf,
    formula,
    params: [
      { label: "Calibration Status", value: getStr(rec, "calibration_status") ?? "DISPLAY_ONLY" },
      { label: "Source", value: source },
      {
        label: "Actual / Forecast",
        value: `${actualYear !== null ? Math.round(actualYear) : "Latest"} / ${forecastYear !== null ? `${Math.round(forecastYear)}F (WEO)` : "NextF (WEO)"}`
      },
      {
        label: "Stance Mix",
        value: `${expCount ?? 0} Expansion / ${neuCount ?? 0} Neutral / ${conCount ?? 0} Consolidation`
      },
      { label: "Impulse Threshold", value: ">= +0.35 pp Expansion | <= -0.35 pp Consolidation" }
    ],
    steps,
    notes: [
      "DISPLAY_ONLY disclosure: IMF annual fiscal series provide macro-structural context and do not alter composite Regime Score weights in pillars.py.",
      "Strict point-in-time separation: historical actuals through actual_year are stored separately from next-year IMF WEO forecast series (_F1) so historical charts never leak future projections.",
      "Academic foundation: Blanchard (1990, OECD WP 79) cyclically adjusted fiscal impulse; IMF Fiscal Monitor (GGCBP_G01_PGDP_PT); Corsetti & Muller (2006, Economic Policy 21(48)) Twin Deficits; Auerbach & Gorodnichenko (2012, AEJ: Economic Policy 4(2)) state-dependent fiscal multipliers.",
      "Export CSV or Markdown directly from this receipt, or verify raw IMF WEO fiscal series via /api/quant/v1/export."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: "G8 Fiscal Divergence & IMF CAPB Impulse (I-106)",
      formula,
      seriesIds: exportSeriesIds
    })
  }
}

export function buildDollarSmileReceipt(
  data: ReceiptPayload,
  asOf = ""
): CalculationReceiptData {
  const rec = asRecord(data)
  const resolvedAsOf = getStr(rec, "as_of") ?? asOf
  const regime = getStr(rec, "regime") ?? "TROUGH_GLOBAL_RECOVERY"
  const regimeLabel = getStr(rec, "regime_label_en") ?? humanizeCode(regime)
  const xZ = getNum(rec, "x_us_exceptionalism_z")
  const yZ = getNum(rec, "y_global_stress_z")
  const smilePos = getNum(rec, "smile_position")
  const usdBias = getStr(rec, "smile_usd_bias") ?? "NEUTRAL"
  const broadUsd = asRecord(rec["broad_usd"])
  const dxy = asRecord(rec["dxy"])
  const components = asRecord(rec["components"])
  const excLegs = asRecordList(components["exceptionalism"])
  const stressLegs = asRecordList(components["stress"])
  const trail = asRecordList(rec["trail"])

  const formula =
    "X = mean(Z_1008d(US_2Y_Spread, ESI_Spread), Z_1460d(Policy_Spread), Z_60m(CLI_Spread)); Y = mean(Z_1008d(OFR_FSI, VIX, MOVE, HY_OAS, -XCCY_3M_Basis)) with abs stress floors (OFR_FSI >= 0, VIX >= 20, MOVE >= 110); LeftWing <=> Y >= +0.75; RightWing <=> Y < +0.75 and X > +0.35; Trough otherwise"

  const steps: CalculationReceiptStep[] = [
    {
      label: `USD Benchmark (${regimeLabel})`,
      seriesId: getStr(broadUsd, "series_id") ?? "FRED:DTWEXBGS",
      rawValue: `Broad USD ${fmtNum(getNum(broadUsd, "value"), 2)} (20D ${fmtSignedNum(getNum(broadUsd, "delta_20d"), 2)})`,
      transformed: `DXY ${fmtNum(getNum(dxy, "value"), 2)} (20D ${fmtSignedNum(getNum(dxy, "delta_20d_pct"), 2, "%")})`,
      weight: humanizeCode(usdBias),
      contribution: `Pos ${fmtSignedNum(smilePos, 2)}`,
      asOf: getStr(broadUsd, "as_of") ?? resolvedAsOf
    },
    {
      label: "X-Axis Composite: US Growth & Rate Exceptionalism",
      rawValue: `${excLegs.length} active PIT legs`,
      transformed: "Equal-weighted 4Y (1008D/1460D/60M) Z-score",
      weight: "Right Wing > +0.35σ",
      contribution: `X ${fmtSignedNum(xZ, 2, "σ")}`,
      asOf: resolvedAsOf
    },
    {
      label: "Y-Axis Composite: Global Risk-Off & USD Funding Stress",
      rawValue: `${stressLegs.length} active PIT legs`,
      transformed: "Equal-weighted 4Y (1008D) Z-score + stress floors",
      weight: "Left Wing >= +0.75σ",
      contribution: `Y ${fmtSignedNum(yZ, 2, "σ")}`,
      asOf: resolvedAsOf
    }
  ]

  const appendLegSteps = (legs: readonly Record<string, unknown>[], axisTag: string) => {
    for (const leg of legs) {
      const label =
        getStr(leg, "label_en") ??
        getStr(leg, "label") ??
        getStr(leg, "name") ??
        getStr(leg, "series_id") ??
        axisTag
      const seriesId = getStr(leg, "series_id") ?? undefined
      const rawVal = getNum(leg, "value")
      const unit = getStr(leg, "unit") ?? ""
      const zVal = getNum(leg, "z_score") ?? getNum(leg, "z")
      steps.push({
        label: `[${axisTag}] ${label}`,
        seriesId,
        rawValue: `${fmtNum(rawVal, 2)}${unit ? ` ${unit}` : ""}`,
        transformed: "4Y causal Z (1008D/1460D/60M)",
        weight: axisTag,
        contribution: `Z ${fmtSignedNum(zVal, 2, "σ")}`,
        asOf: getStr(leg, "as_of") ?? resolvedAsOf
      })
    }
  }

  appendLegSteps(excLegs, "X-Exceptionalism")
  appendLegSteps(stressLegs, "Y-Stress")

  const dynamicIds = [...excLegs, ...stressLegs]
    .map((leg) => getStr(leg, "series_id"))
    .filter((id): id is string => Boolean(id))

  const exportSeriesIds = Array.from(
    new Set([
      getStr(broadUsd, "series_id") ?? "FRED:DTWEXBGS",
      getStr(dxy, "series_id") ?? "PRICE:DXY",
      ...dynamicIds,
      "FRED:DGS2",
      "OFR:FSI_TOTAL",
      "FRED:VIXCLS",
      "YAHOO:MOVE",
      "FRED:BAMLH0A0HYM2",
      "XCCY:EURUSD_3M",
      "XCCY:USDJPY_3M"
    ])
  ).slice(0, 12)

  return {
    id: "i106-dollar-smile-theory",
    title: "Dollar Smile Theory & USD Global Risk Factor",
    subtitle:
      "Two-axis point-in-time USD regime map separating safe-haven funding stress from US growth and rate exceptionalism",
    headlineValue: `${regimeLabel} · X ${fmtSignedNum(xZ, 2, "σ")} · Y ${fmtSignedNum(yZ, 2, "σ")}`,
    asOf: resolvedAsOf,
    formula,
    params: [
      { label: "Calibration Status", value: getStr(rec, "calibration_status") ?? "DISPLAY_ONLY" },
      { label: "Active Regime", value: regimeLabel },
      { label: "USD Bias", value: humanizeCode(usdBias) },
      { label: "Smile Coordinate", value: fmtSignedNum(smilePos, 2) },
      { label: "PIT Trail Depth", value: `${trail.length} monthly points` }
    ],
    steps,
    notes: [
      "DISPLAY_ONLY disclosure: this two-axis Dollar Smile framework provides directional USD regime context and does not alter composite Regime Score weights in pillars.py.",
      "Academic foundation: Stephen Jen (2001, 2005, Morgan Stanley, The Dollar Smile); Avdjiev, Du, Koch & Shin (2016, 2019, BIS WP 592) on dollar leverage and CIP deviations; Avdjiev, Bruno, Koch & Shin (2019, BIS WP 695) on the dollar exchange rate as a global risk factor.",
      "Classification rules: Y >= +0.75 sigma activates Left Wing Safe Haven; Y < +0.75 sigma with X > +0.35 sigma activates Right Wing US Exceptionalism; intermediate readings fall in Trough Global Recovery.",
      "Export CSV or Markdown directly from this receipt, or verify raw USD, rate spread, stress, and XCCY basis series via /api/quant/v1/export."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: "Dollar Smile Theory & USD Global Risk Factor (I-106)",
      formula,
      seriesIds: exportSeriesIds
    })
  }
}
