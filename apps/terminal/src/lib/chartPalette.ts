import { useMemo } from "react"

export interface ChartPalette {
  readonly gold: string
  readonly goldFill: string
  readonly emerald: string
  readonly emeraldFill: string
  readonly rose: string
  readonly roseFill: string
  readonly blue: string
  readonly blueFill: string
  readonly cyan: string
  readonly cyanFill: string
  readonly amber: string
  readonly amberFill: string
  readonly violet: string
  readonly violetFill: string
  readonly slate: string
}

const DARK_CHART_PALETTE: ChartPalette = {
  gold: "#d4b26a",
  goldFill: "rgba(212, 178, 106, 0.16)",
  emerald: "#34d399",
  emeraldFill: "rgba(52, 211, 153, 0.16)",
  rose: "#f87171",
  roseFill: "rgba(248, 113, 113, 0.16)",
  blue: "#60a5fa",
  blueFill: "rgba(96, 165, 250, 0.16)",
  cyan: "#38bdf8",
  cyanFill: "rgba(56, 189, 248, 0.16)",
  amber: "#f59e0b",
  amberFill: "rgba(245, 158, 11, 0.16)",
  violet: "#a78bfa",
  violetFill: "rgba(167, 139, 250, 0.18)",
  slate: "#9898a2"
}

const LIGHT_CHART_PALETTE: ChartPalette = {
  gold: "#9a6700",
  goldFill: "rgba(154, 103, 0, 0.14)",
  emerald: "#047857",
  emeraldFill: "rgba(4, 120, 87, 0.14)",
  rose: "#be123c",
  roseFill: "rgba(190, 18, 60, 0.14)",
  blue: "#1d4ed8",
  blueFill: "rgba(29, 78, 216, 0.14)",
  cyan: "#0369a1",
  cyanFill: "rgba(3, 105, 161, 0.14)",
  amber: "#b45309",
  amberFill: "rgba(180, 83, 9, 0.14)",
  violet: "#6d28d9",
  violetFill: "rgba(109, 40, 217, 0.14)",
  slate: "#52525b"
}

export function getChartPalette(theme: "dark" | "light"): ChartPalette {
  return theme === "light" ? LIGHT_CHART_PALETTE : DARK_CHART_PALETTE
}

export function useChartPalette(theme: "dark" | "light"): ChartPalette {
  return useMemo(() => getChartPalette(theme), [theme])
}
