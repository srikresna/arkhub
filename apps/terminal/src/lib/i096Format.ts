export type SemanticTone = "profit" | "loss" | "warn" | "neutral"

export function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

export function formatOfrRepoValue(
  val: number | null | undefined,
  unit: string | null | undefined
): string {
  if (!isFiniteNum(val)) return "—"
  const u = (unit ?? "").trim().toLowerCase()
  if (u === "pct" || u === "%") {
    return `${val.toFixed(2)}%`
  }
  if (u === "usd_b") {
    const abs = Math.abs(val)
    if (abs >= 1000) {
      return `$${val.toLocaleString("en-US", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1
      })}B`
    }
    return `$${val.toFixed(1)}B`
  }
  return `${val.toFixed(2)}${unit ? ` ${unit}` : ""}`
}

export function formatOfrRepoSub(
  val: number | null | undefined,
  unit: string | null | undefined,
  ts: string | null | undefined
): string {
  const datePart = (ts ?? "—").slice(0, 10)
  const u = (unit ?? "").trim().toLowerCase()
  if (u === "usd_b" && isFiniteNum(val) && Math.abs(val) >= 1000) {
    return `$${(val / 1000).toFixed(2)}T · ${datePart}`
  }
  return datePart
}

export function formatMmfBillions(val: number | null | undefined): string {
  if (!isFiniteNum(val)) return "—"
  return `$${Math.round(val).toLocaleString("en-US")}B`
}

export function formatUsdBillions(val: number | null | undefined, digits = 0): string {
  if (!isFiniteNum(val)) return "—"
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })}B`
}

export function formatMofYenBillions(val100m: number | null | undefined): string {
  if (!isFiniteNum(val100m)) return "—"
  const yenB = val100m / 10
  const prefix = yenB > 0 ? "+" : yenB < 0 ? "-" : ""
  const formatted = Math.abs(yenB).toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })
  return `${prefix}¥${formatted}B`
}

export function cboeVolStressTone(
  symbol: string,
  value: number | null | undefined,
  delta5d: number | null | undefined
): SemanticTone {
  const sym = symbol.trim().toUpperCase()
  if (isFiniteNum(value)) {
    if (sym === "VVIX" && value >= 110) return "loss"
    if (sym === "RVX" && value >= 28) return "loss"
    if ((sym === "COR1M" || sym === "COR3M") && value >= 45) return "loss"
    if (sym === "VIX1D" && value >= 25) return "loss"
  }
  if (!isFiniteNum(delta5d) || delta5d === 0) return "neutral"
  return delta5d > 0 ? "loss" : "profit"
}

export function scaleEiaValue(
  val: number | null | undefined,
  unit: string | null | undefined
): number | null {
  if (!isFiniteNum(val)) return null
  const u = (unit ?? "").trim().toUpperCase()
  return u === "MBBL" ? val / 1000 : val
}

export function formatEiaInventoryValue(
  val: number | null | undefined,
  unit: string | null | undefined
): string {
  if (!isFiniteNum(val)) return "—"
  const u = (unit ?? "").trim().toUpperCase()
  if (u === "MBBL") {
    const mBbl = val / 1000
    return `${mBbl.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })} M bbl`
  }
  if (u === "BCF") {
    return `${Math.round(val).toLocaleString("en-US")} BCF`
  }
  return `${val.toLocaleString("en-US", { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`
}

export function formatEiaWowChange(
  wow: number | null | undefined,
  unit: string | null | undefined
): string {
  if (!isFiniteNum(wow)) return "—"
  const u = (unit ?? "").trim().toUpperCase()
  if (u === "MBBL") {
    const mBbl = wow / 1000
    const sign = mBbl > 0 ? "+" : ""
    return `${sign}${mBbl.toFixed(2)} M bbl`
  }
  if (u === "BCF") {
    const sign = wow > 0 ? "+" : ""
    return `${sign}${wow.toFixed(0)} BCF`
  }
  const sign = wow > 0 ? "+" : ""
  return `${sign}${wow.toFixed(2)}${unit ? ` ${unit}` : ""}`
}

const EIA_SPR_RE = /(?:^|:)(?:WCSSTUS1|CRUDE_SPR(?:_WOW)?|SPR)$/i

export function eiaWowPolarityTone(
  wow: number | null | undefined,
  seriesId?: string | null
): SemanticTone {
  if (!isFiniteNum(wow) || wow === 0) return "neutral"
  if (seriesId && EIA_SPR_RE.test(seriesId.trim())) {
    return wow < 0 ? "loss" : "profit"
  }
  return wow > 0 ? "loss" : "profit"
}

export interface EiaSeasonalStats {
  readonly zSeasonal5y: number | null
  readonly pctile5y: number | null
}

export function resolveEiaSeasonalStats(
  row: { readonly z_seasonal_5y?: number | null; readonly pctile_5y?: number | null } | null | undefined,
  seriesId: string,
  plumbingBundle: {
    readonly eia_seasonal_summary?: Readonly<
      Record<
        string,
        { readonly seasonal_5y_z?: number | null; readonly seasonal_5y_pctile?: number | null }
      >
    >
    readonly eia_weekly_history?: Readonly<
      Record<
        string,
        readonly { readonly z_seasonal_5y?: number | null; readonly pctile_5y?: number | null }[]
      >
    >
  } | null | undefined
): EiaSeasonalStats {
  const summary = plumbingBundle?.eia_seasonal_summary?.[seriesId]
  const hist = plumbingBundle?.eia_weekly_history?.[seriesId]
  const histLast = hist && hist.length > 0 ? hist[hist.length - 1] : null

  const zSeasonal5y = isFiniteNum(row?.z_seasonal_5y)
    ? row.z_seasonal_5y
    : isFiniteNum(summary?.seasonal_5y_z)
      ? summary.seasonal_5y_z
      : isFiniteNum(histLast?.z_seasonal_5y)
        ? histLast.z_seasonal_5y
        : null

  const pctile5y = isFiniteNum(row?.pctile_5y)
    ? row.pctile_5y
    : isFiniteNum(summary?.seasonal_5y_pctile)
      ? summary.seasonal_5y_pctile
      : isFiniteNum(histLast?.pctile_5y)
        ? histLast.pctile_5y
        : null

  return { zSeasonal5y, pctile5y }
}

export type OfrRepoRateKey = "dvp_rate" | "gcf_rate" | "tri_rate" | "sofr_rate"

export interface OfrRepoSpreadResolution {
  readonly spreadBp: number | null
  readonly ts: string | null
  readonly latestTs: string | null
  readonly isStaggered: boolean
}

export function resolveLatestOfrRepoSpread(
  history: readonly {
    readonly ts?: string | null
    readonly dvp_rate?: number | null
    readonly gcf_rate?: number | null
    readonly tri_rate?: number | null
    readonly sofr_rate?: number | null
    readonly dvp_minus_sofr_bp?: number | null
  }[] | null | undefined,
  legKey: OfrRepoRateKey = "dvp_rate",
  baseKey: OfrRepoRateKey = "sofr_rate"
): OfrRepoSpreadResolution {
  if (!history || history.length === 0) {
    return { spreadBp: null, ts: null, latestTs: null, isStaggered: false }
  }
  const lastIdx = history.length - 1
  const latestTs = history[lastIdx]?.ts?.slice(0, 10) ?? null

  for (let i = lastIdx; i >= 0; i -= 1) {
    const row = history[i]
    const leg = row?.[legKey]
    const base = row?.[baseKey]
    if (isFiniteNum(leg) && isFiniteNum(base)) {
      return {
        spreadBp: (leg - base) * 100,
        ts: row.ts?.slice(0, 10) ?? null,
        latestTs,
        isStaggered: i < lastIdx
      }
    }
    if (legKey === "dvp_rate" && baseKey === "sofr_rate" && isFiniteNum(row?.dvp_minus_sofr_bp)) {
      return {
        spreadBp: row.dvp_minus_sofr_bp,
        ts: row.ts?.slice(0, 10) ?? null,
        latestTs,
        isStaggered: i < lastIdx
      }
    }
  }

  return { spreadBp: null, ts: null, latestTs, isStaggered: false }
}
