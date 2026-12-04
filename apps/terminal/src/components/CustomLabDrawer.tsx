import { useState } from "react"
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
  isModifiedFromDefault,
  PILLAR_IDS,
  RESET_TO_DEFAULT,
  WATCH_PRESET_ORDER,
  WATCH_PRESETS
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { CUSTOM_LAB_PILLAR_NAMES, CustomLabCompareTab } from "./CustomLabCompareTab"

const LOOKBACK_STEPS = [5, 10, 20, 40, 60, 120] as const
const Z_BASELINE_STEPS = [60, 252, 756, 1260, 2520] as const

export function CustomLabDrawer() {
  const {
    locale,
    customLabOpen,
    setCustomLabOpen,
    calcParams,
    selectPreset,
    updateCalcParams,
    resetParamsToPit,
    openAssetDeepDive,
    savedPresets,
    saveCustomPreset,
    deleteCustomPreset
  } = useTerminal()
  const [copied, setCopied] = useState(false)
  const [drawerTab, setDrawerTab] = useState<"params" | "compare">("params")
  const [presetName, setPresetName] = useState("")
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)
  const modCount = countModifiedParams(calcParams)

  const handleSavePreset = () => {
    const trimmed = presetName.trim()
    if (!trimmed) return
    saveCustomPreset(trimmed, calcParams)
    setPresetName("")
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
          <CustomLabCompareTab
            enabled={customLabOpen && drawerTab === "compare"}
            isId={isId}
            onSelectAsset={(sym) => {
              openAssetDeepDive(sym)
              setCustomLabOpen(false)
            }}
          />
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
                        {isId ? CUSTOM_LAB_PILLAR_NAMES[pid].id : CUSTOM_LAB_PILLAR_NAMES[pid].en}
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
                    {isId
                      ? "Gerbang Risiko PIT (Crypto Veto & Metals Overlay)"
                      : "PIT Risk Gates (Crypto Veto & Metals Overlay)"}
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
                <span>{isId ? "Simpan Preset Kustom (Tersinkron)" : "Save Named Custom Preset (Synced)"}</span>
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
                        onClick={() => deleteCustomPreset(sp.id)}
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
                <span>
                  {copied
                    ? isId
                      ? "Tautan Disalin"
                      : "Link Copied"
                    : isId
                      ? "Salin URL Simulasi"
                      : "Copy Simulation URL"}
                </span>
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
