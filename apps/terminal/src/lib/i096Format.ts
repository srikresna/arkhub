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

export function eiaWowPolarityTone(wow: number | null | undefined): SemanticTone {
  if (!isFiniteNum(wow) || wow === 0) return "neutral"
  return wow > 0 ? "loss" : "profit"
}
