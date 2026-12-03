import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowCounterClockwise,
  BookmarkSimple,
  Check,
  Columns,
  Copy,
  ShieldWarning,
  SlidersHorizontal,
  Trash
} from "@phosphor-icons/react"
import {
  countModifiedParams,
  getPresetParams,
  isModifiedFromDefault,
  PILLAR_IDS,
  RESET_TO_DEFAULT,
  sanitizeCalcParams,
  WATCH_PRESET_ORDER,
  WATCH_PRESETS,
  type CalcParams,
  type PillarId
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"

const PILLAR_NAMES: Readonly<Record<PillarId, { readonly id: string; readonly en: string }>> = {
  A: { id: "Pilar A · Policy & Kurva", en: "Pillar A · Policy & Curve" },
  B: { id: "Pilar B · Real Yield & Term", en: "Pillar B · Real Yield & Term" },
  C: { id: "Pilar C · Inflasi vs 2%", en: "Pillar C · Inflation vs 2%" },
  D: { id: "Pilar D · Pertumbuhan & Kerja", en: "Pillar D · Growth & Labor" },
  E: { id: "Pilar E · Likuiditas & Reserves", en: "Pillar E · Liquidity & Reserves" },
  F: { id: "Pilar F · Kredit & Volatilitas", en: "Pillar F · Credit & Volatility" }
}

const LOOKBACK_STEPS = [5, 10, 20, 40, 60, 120] as const
const Z_BASELINE_STEPS = [60, 252, 756, 1260, 2520] as const
const SAVED_PRESETS_STORAGE_KEY = "phark_custom_presets_v1"

interface SavedCustomPreset {
  readonly id: string
  readonly name: string
  readonly savedAt: string
  readonly params: CalcParams
}

function loadSavedPresets(): SavedCustomPreset[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(SAVED_PRESETS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is SavedCustomPreset =>
          Boolean(item && typeof item.id === "string" && typeof item.name === "string" && item.params)
      )
      .map((item) => ({
        ...item,
        params: sanitizeCalcParams(item.params)
      }))
  } catch {
    return []
  }
}

export function CustomLabDrawer() {
  const {
    locale,
    customLabOpen,
    setCustomLabOpen,
    calcParams,
    selectPreset,
    updateCalcParams,
    resetParamsToPit,
    openAssetDeepDive
  } = useTerminal()
  const [copied, setCopied] = useState(false)
  const [drawerTab, setDrawerTab] = useState<"params" | "compare">("params")
  const [presetName, setPresetName] = useState("")
  const [savedPresets, setSavedPresets] = useState<SavedCustomPreset[]>(() => loadSavedPresets())
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)
  const modCount = countModifiedParams(calcParams)

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      window.localStorage.setItem(SAVED_PRESETS_STORAGE_KEY, JSON.stringify(savedPresets))
    } catch {
    }
  }, [savedPresets])

  const compareEnabled = customLabOpen && drawerTab === "compare"

  const dailyComputeQuery = useQuery({
    queryKey: ["watch", "compute", "compare", "daily_1_5d"],
    queryFn: () => watchApi.compute({ params: getPresetParams("daily_1_5d") }),
    enabled: compareEnabled,
    staleTime: 60_000
  })

  const macroComputeQuery = useQuery({
    queryKey: ["watch", "compute", "compare", "macro_cycle_60d"],
    queryFn: () => watchApi.compute({ params: getPresetParams("macro_cycle_60d") }),
    enabled: compareEnabled,
    staleTime: 60_000
  })

  const swingImpactQuery = useQuery({
    queryKey: ["watch", "impact"],
    queryFn: watchApi.impact,
    enabled: compareEnabled
  })

  const swingMacroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro,
    enabled: compareEnabled
  })

  const handleSavePreset = () => {
    const trimmed = presetName.trim()
    if (!trimmed) return
    const next: SavedCustomPreset = {
      id: `${Date.now()}`,
      name: trimmed,
      savedAt: new Date().toISOString().slice(0, 10),
      params: sanitizeCalcParams({ ...calcParams, presetId: "custom" })
    }
    setSavedPresets((prev) => [next, ...prev.slice(0, 11)])
    setPresetName("")
  }

  const handleDeletePreset = (id: string) => {
    setSavedPresets((prev) => prev.filter((p) => p.id !== id))
  }

  const handleCopyUrl = () => {
    if (typeof window === "undefined" || !navigator.clipboard) return
    void navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    })
  }

  return (
    <Sheet open={customLabOpen} onOpenChange={setCustomLabOpen}>
      <SheetContent side="right" className="w-full max-w-lg overflow-y-auto p-0">
        <SheetHeader className="border-b border-border px-5 py-4">
          <div className="flex items-center justify-between gap-2 pr-6">
            <div>
              <div className="font-mono-num flex items-center gap-1.5 text-[10px] tracking-wider text-[var(--accent-phi)] uppercase">
                <SlidersHorizontal size={12} />
                <span>CUSTOM SIMULATION LAB</span>
              </div>
              <SheetTitle className="mt-0.5 text-base font-semibold">
                {isId ? "Parameter & Sensitivitas Perhitungan" : "Calculation Parameters & Sensitivity"}
              </SheetTitle>
            </div>
            <Badge variant={modified ? "warn" : "profit"}>
              {modified ? `Modified (${modCount})` : "PIT Default"}
            </Badge>
          </div>
          <div className="mt-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDrawerTab("params")}
              className={`font-mono-num inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 text-[11px] ${
                drawerTab === "params"
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>{isId ? "Parameter" : "Parameters"}</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab("compare")}
              className={`font-mono-num inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 text-[11px] ${
                drawerTab === "compare"
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
              }`}
            >
              <Columns size={12} />
              <span>{isId ? "Bandingkan 3 Preset" : "Compare 3 Presets"}</span>
            </button>
          </div>
        </SheetHeader>

        {drawerTab === "compare" ? (
          <div className="space-y-4 p-5 text-xs">
            <div className="rounded-[6px] border border-border bg-secondary/45 p-3 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
              {isId
                ? "Perbandingan langsung Daily 1–5D, Swing 20D (PIT Baseline), dan Macro Cycle 60D untuk 6 Pilar Makro & 14 Aset Utama."
                : "Side-by-side comparison across Daily 1–5D, Swing 20D (PIT Baseline), and Macro Cycle 60D for 6 Macro Pillars & 14 Assets."}
            </div>

            {dailyComputeQuery.isPending || macroComputeQuery.isPending ? (
              <div className="space-y-2">
                <Skeleton className="h-32" />
                <Skeleton className="h-64" />
              </div>
            ) : dailyComputeQuery.isError || macroComputeQuery.isError ? (
              <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/25 p-3 text-xs">
                <span className="text-[var(--semantic-loss)]">
                  {isId ? "Gagal menghitung perbandingan preset." : "Failed to compute preset comparison."}
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    void dailyComputeQuery.refetch()
                    void macroComputeQuery.refetch()
                  }}
                >
                  {isId ? "Coba lagi" : "Retry"}
                </Button>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    {isId ? "6 Pilar Makro & Rezim" : "6 Macro Pillars & Regime"}
                  </div>
                  <div className="overflow-x-auto rounded-[6px] border border-border">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="px-2.5 py-1.5">{isId ? "Pilar" : "Pillar"}</th>
                          <th className="px-2 py-1.5 text-right">1–5D</th>
                          <th className="px-2 py-1.5 text-right">20D PIT</th>
                          <th className="px-2 py-1.5 text-right">60D</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60">
                        {PILLAR_IDS.map((pid) => {
                          const dVal = dailyComputeQuery.data?.macro?.pillars[pid]?.z ?? null
                          const sVal =
                            (
                              swingMacroQuery.data?.regime as {
                                readonly pillars?: Record<string, { readonly value?: number | null }>
                              } | null
                            )?.pillars?.[pid]?.value ??
                            dailyComputeQuery.data?.macro?.ghostBaseline.pillarScores[pid] ??
                            null
                          const mVal = macroComputeQuery.data?.macro?.pillars[pid]?.z ?? null
                          return (
                            <tr key={pid}>
                              <td className="px-2.5 py-1.5 font-semibold text-foreground">
                                {isId ? PILLAR_NAMES[pid].id : PILLAR_NAMES[pid].en}
                              </td>
                              <td className="px-2 py-1.5 text-right">
                                {dVal !== null ? formatSigned(dVal, 2) : "—"}
                              </td>
                              <td className="px-2 py-1.5 text-right font-semibold text-[var(--accent-phi)]">
                                {sVal !== null ? formatSigned(sVal, 2) : "—"}
                              </td>
                              <td className="px-2 py-1.5 text-right">
                                {mVal !== null ? formatSigned(mVal, 2) : "—"}
                              </td>
                            </tr>
                          )
                        })}
                        <tr className="bg-secondary/35 font-semibold">
                          <td className="px-2.5 py-1.5 text-foreground">Composite Regime</td>
                          <td className="px-2 py-1.5 text-right">
                            {dailyComputeQuery.data?.macro
                              ? formatSigned(dailyComputeQuery.data.macro.regimeScore, 2)
                              : "—"}
                          </td>
                          <td className="px-2 py-1.5 text-right text-[var(--accent-phi)]">
                            {typeof (swingMacroQuery.data?.regime as { readonly regime?: { readonly value?: number } } | null)
                              ?.regime?.value === "number"
                              ? formatSigned(
                                  (swingMacroQuery.data?.regime as { readonly regime?: { readonly value?: number } })
                                    .regime!.value!,
                                  2
                                )
                              : dailyComputeQuery.data?.macro
                                ? formatSigned(dailyComputeQuery.data.macro.ghostBaseline.regimeScore, 2)
                                : "—"}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            {macroComputeQuery.data?.macro
                              ? formatSigned(macroComputeQuery.data.macro.regimeScore, 2)
                              : "—"}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    {isId ? "14 Aset Utama (Klik untuk Deep Dive)" : "14 Assets (Click for Deep Dive)"}
                  </div>
                  <div className="overflow-x-auto rounded-[6px] border border-border">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="px-2.5 py-1.5">{isId ? "Aset" : "Asset"}</th>
                          <th className="px-2 py-1.5 text-right">1–5D</th>
                          <th className="px-2 py-1.5 text-right">20D PIT</th>
                          <th className="px-2 py-1.5 text-right">60D</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60">
                        {(swingImpactQuery.data?.impact?.assets ?? []).map((asset) => {
                          const dItem = dailyComputeQuery.data?.assets.find((a) => a.symbol === asset.symbol)
                          const mItem = macroComputeQuery.data?.assets.find((a) => a.symbol === asset.symbol)
                          return (
                            <tr
                              key={asset.symbol}
                              onClick={() => {
                                openAssetDeepDive(asset.symbol)
                                setCustomLabOpen(false)
                              }}
                              className="cursor-pointer hover:bg-secondary/45"
                            >
                              <td className="px-2.5 py-1.5 font-semibold text-foreground">
                                {asset.symbol}
                              </td>
                              <td className="px-2 py-1.5 text-right">
                                <span
                                  style={{
                                    color:
                                      dItem?.verdict === "TAILWIND"
                                        ? "var(--semantic-profit)"
                                        : dItem?.verdict === "HEADWIND"
                                          ? "var(--semantic-loss)"
                                          : "var(--semantic-warn)"
                                  }}
                                >
                                  {dItem ? formatSigned(dItem.score, 0) : "—"}
                                </span>
                              </td>
                              <td className="px-2 py-1.5 text-right font-semibold">
                                <span
                                  style={{
                                    color:
                                      asset.verdict === "TAILWIND"
                                        ? "var(--semantic-profit)"
                                        : asset.verdict === "HEADWIND"
                                          ? "var(--semantic-loss)"
                                          : "var(--semantic-warn)"
                                  }}
                                >
                                  {formatSigned(asset.score, 0)}
                                </span>
                              </td>
                              <td className="px-2 py-1.5 text-right">
                                <span
                                  style={{
                                    color:
                                      mItem?.verdict === "TAILWIND"
                                        ? "var(--semantic-profit)"
                                        : mItem?.verdict === "HEADWIND"
                                          ? "var(--semantic-loss)"
                                          : "var(--semantic-warn)"
                                  }}
                                >
                                  {mItem ? formatSigned(mItem.score, 0) : "—"}
                                </span>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
        <div className="space-y-5 p-5 text-xs">
          <div className="rounded-[6px] border border-border bg-secondary/45 p-3 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
            {isId
              ? "Perubahan di panel ini menghitung ulang model komposit secara dinamis terhadap histori penuh tanpa mengubah baseline terkalibrasi (Swing 20D · PIT) yang tetap tampil sebagai pembanding."
              : "Adjustments dynamically recalculate the composite model against full multi-year history while keeping the calibrated PIT baseline (Swing 20D) intact as a reference."}
          </div>

          <div className="space-y-2">
            <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "Pilih Basis Preset" : "Select Base Preset"}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {WATCH_PRESET_ORDER.map((pid) => {
                const meta = WATCH_PRESETS[pid]
                const active = calcParams.presetId === pid
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => selectPreset(pid)}
                    className={`cursor-pointer rounded-[5px] border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-foreground"
                        : "border-border bg-card text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div className="font-mono-num text-[11px] font-semibold">{meta.shortLabel}</div>
                    <div className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                      {isId ? meta.labelId : meta.labelEn}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "Jendela Lookback & Baseline Z-Score" : "Lookback & Z-Score Baseline Windows"}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-foreground">
                  {isId ? "Horison Delta / Return" : "Delta / Return Lookback"}
                </span>
                <span className="font-mono-num text-[11px] text-[var(--accent-phi)]">
                  {calcParams.deltaLookbackDays}D{" "}
                  <span className="text-[var(--ink-muted)]">
                    (PIT: {RESET_TO_DEFAULT.deltaLookbackDays}D)
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {LOOKBACK_STEPS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => updateCalcParams({ deltaLookbackDays: days })}
                    className={`font-mono-num cursor-pointer rounded-[4px] border px-2 py-1 text-[11px] ${
                      calcParams.deltaLookbackDays === days
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                        : "border-border bg-secondary/50 text-[var(--ink-secondary)] hover:text-foreground"
                    }`}
                  >
                    {days}D
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-foreground">
                  {isId ? "Baseline Z-Score Historis" : "Historical Z-Score Baseline"}
                </span>
                <span className="font-mono-num text-[11px] text-[var(--accent-phi)]">
                  {calcParams.zBaselineDays}D{" "}
                  <span className="text-[var(--ink-muted)]">
                    (PIT: {RESET_TO_DEFAULT.zBaselineDays}D)
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {Z_BASELINE_STEPS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => updateCalcParams({ zBaselineDays: days })}
                    className={`font-mono-num cursor-pointer rounded-[4px] border px-2 py-1 text-[11px] ${
                      calcParams.zBaselineDays === days
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                        : "border-border bg-secondary/50 text-[var(--ink-secondary)] hover:text-foreground"
                    }`}
                  >
                    {days >= 252 ? `${Math.round(days / 252)}Y` : `${days}D`}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-foreground">Shapley Window</span>
                  <span className="font-mono-num text-[11px] font-semibold">
                    {calcParams.shapleyWindowDays}D
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={180}
                  step={15}
                  value={calcParams.shapleyWindowDays}
                  onChange={(e) =>
                    updateCalcParams({ shapleyWindowDays: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent-phi)]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-foreground">Shapley Half-Life</span>
                  <span className="font-mono-num text-[11px] font-semibold">
                    {calcParams.shapleyHalfLifeDays}D
                  </span>
                </div>
                <input
                  type="range"
                  min={7}
                  max={60}
                  step={1}
                  value={calcParams.shapleyHalfLifeDays}
                  onChange={(e) =>
                    updateCalcParams({ shapleyHalfLifeDays: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent-phi)]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-foreground">
                  {isId ? "Ambang Verdict (±Skor)" : "Verdict Threshold (±Score)"}
                </span>
                <span className="font-mono-num text-[11px] font-semibold">
                  ±{calcParams.verdictBand}{" "}
                  <span className="text-[var(--ink-muted)]">(PIT: ±{RESET_TO_DEFAULT.verdictBand})</span>
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={35}
                step={1}
                value={calcParams.verdictBand}
                onChange={(e) => updateCalcParams({ verdictBand: Number(e.target.value) })}
                className="w-full accent-[var(--accent-phi)]"
              />
            </div>
          </div>

          <Separator />

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId ? "Bobot 6 Pilar Makro (Normalisasi Otomatis)" : "6-Pillar Weights (Auto-Normalized)"}
              </span>
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">Σ = 100%</span>
            </div>

            {PILLAR_IDS.map((pid) => {
              const pct = Math.round(calcParams.pillarWeights[pid] * 100)
              const pitPct = Math.round(RESET_TO_DEFAULT.pillarWeights[pid] * 100)
              return (
                <div key={pid} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-foreground">
                      {isId ? PILLAR_NAMES[pid].id : PILLAR_NAMES[pid].en}
                    </span>
                    <span className="font-mono-num">
                      <strong className="text-foreground">{pct}%</strong>{" "}
                      <span className="text-[var(--ink-muted)]">(PIT {pitPct}%)</span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={5}
                    value={pct}
                    onChange={(e) => {
                      const nextVal = Number(e.target.value) / 100
                      updateCalcParams({
                        pillarWeights: {
                          ...calcParams.pillarWeights,
                          [pid]: nextVal
                        }
                      })
                    }}
                    className="w-full accent-[var(--accent-phi)]"
                  />
                </div>
              )
            })}
          </div>

          <Separator />

          <div className="flex items-start justify-between gap-3 rounded-[6px] border border-border bg-secondary/40 p-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <ShieldWarning
                  size={14}
                  className={
                    calcParams.riskGatesEnabled
                      ? "text-[var(--semantic-profit)]"
                      : "text-[var(--semantic-warn)]"
                  }
                />
                <span>
                  {isId ? "Gerbang Risiko PIT (Crypto Veto & Metals Overlay)" : "PIT Risk Gates (Crypto Veto & Metals Overlay)"}
                </span>
              </div>
              <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                {isId
                  ? "Mematikan gerbang risiko hanya untuk simulasi sensitivitas; status override akan ditandai jelas pada kartu aset."
                  : "Disabling risk gates is for sensitivity simulation only; an override warning will be shown on affected assets."}
              </p>
            </div>
            <Switch
              checked={calcParams.riskGatesEnabled}
              onCheckedChange={(checked) => updateCalcParams({ riskGatesEnabled: checked })}
            />
          </div>

          <div className="space-y-2.5 rounded-[6px] border border-border bg-secondary/35 p-3">
            <div className="font-mono-num flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              <BookmarkSimple size={12} />
              <span>{isId ? "Simpan Preset Kustom (Local)" : "Save Named Custom Preset"}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSavePreset()
                }}
                placeholder={isId ? "Nama preset (mis. Defensive Gold)" : "Preset name (e.g. Defensive Gold)"}
                className="h-8 text-xs"
              />
              <Button variant="outline" size="sm" onClick={handleSavePreset} disabled={!presetName.trim()}>
                {isId ? "Simpan" : "Save"}
              </Button>
            </div>
            {savedPresets.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {savedPresets.map((sp) => (
                  <div
                    key={sp.id}
                    className="flex items-center justify-between gap-2 rounded-[4px] border border-border bg-card px-2.5 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => updateCalcParams(sp.params)}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <div className="truncate font-semibold text-foreground hover:text-[var(--accent-phi)]">
                        {sp.name}
                      </div>
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        {sp.params.deltaLookbackDays}D · Z:{sp.params.zBaselineDays}D · {sp.savedAt}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePreset(sp.id)}
                      aria-label={`Delete ${sp.name}`}
                      className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--semantic-loss)]"
                    >
                      <Trash size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <Button variant="outline" size="sm" onClick={handleCopyUrl} className="gap-1.5">
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied ? (isId ? "Tautan Disalin" : "Link Copied") : isId ? "Salin URL Simulasi" : "Copy Simulation URL"}</span>
            </Button>

            <Button
              variant="phi"
              size="sm"
              onClick={resetParamsToPit}
              disabled={!modified}
              className="gap-1.5"
            >
              <ArrowCounterClockwise size={13} />
              <span>{isId ? "Reset ke Default PIT" : "Reset to PIT Default"}</span>
            </Button>
          </div>
        </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
