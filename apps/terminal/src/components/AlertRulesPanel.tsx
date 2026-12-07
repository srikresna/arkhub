import { useState } from "react"
import { Pause, Play, Plus, Trash, WarningCircle } from "@phosphor-icons/react"
import type { CreateWatchAlertRulePayload, WatchAlertRuleItem } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { ASSET_GROUPS_ORDER } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { SeriesPickerAutocomplete, type CatalogPickerItem } from "@/components/SeriesPickerAutocomplete"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { AlertPresetStrip, INSTITUTIONAL_TRIGGER_OPTIONS } from "./AlertPresetStrip"

const ALL_SYMBOLS = ASSET_GROUPS_ORDER.flatMap((g) => g.symbols)

export function formatEventTypeLabel(eventType: string, isId: boolean): string {
  const up = eventType.toUpperCase()
  if (up === "REGIME_SHIFT") return isId ? "Pergeseran Rezim" : "Regime Shift"
  if (up === "ASSET_SCORE_CROSS") return isId ? "Skor Aset" : "Asset Score"
  if (up === "RISK_GATE_FLIP") return isId ? "Gerbang Risiko" : "Risk Gate"
  if (up === "EVENT_COUNTDOWN") return isId ? "Agenda Makro" : "Macro Event"
  if (up === "SERIES_THRESHOLD") return isId ? "Ambang Seri" : "Series Threshold"
  if (up === "INSTITUTIONAL_TRIGGER") return isId ? "Pemicu Institusi" : "Institutional Trigger"
  if (up === "TEST_DELIVERY") return isId ? "Uji Kirim" : "Test Delivery"
  return eventType
}

function formatDirectionChip(dir: string): string {
  if (dir === "gt") return ">"
  if (dir === "lt") return "<"
  if (dir === "z_gt") return "Z >"
  if (dir === "z_lt") return "Z <"
  if (dir === "pct_change_gt") return "Δ% >"
  return dir
}

interface AlertRulesPanelProps {
  readonly isId: boolean
  readonly ruleName: string
  readonly onRuleNameChange: (val: string) => void
  readonly ruleType: string
  readonly onRuleTypeChange: (val: string) => void
  readonly channel: string
  readonly onChannelChange: (val: string) => void
  readonly symbol: string
  readonly onSymbolChange: (val: string) => void
  readonly direction: string
  readonly onDirectionChange: (val: string) => void
  readonly threshold: string
  readonly onThresholdChange: (val: string) => void
  readonly windowObs: string
  readonly onWindowObsChange: (val: string) => void
  readonly statusMsg: string | null
  readonly isCreating: boolean
  readonly onCreateRule: () => void
  readonly onCreatePreset: (payload: Omit<CreateWatchAlertRulePayload, "channel">) => void
  readonly rules: readonly WatchAlertRuleItem[]
  readonly isRulesError?: boolean
  readonly onRetryRules?: () => void
  readonly togglingRuleId?: string | null
  readonly onToggleRule: (id: string, enabled: boolean) => void
  readonly onDeleteRule: (id: string) => void
}

export function AlertRulesPanel({
  isId,
  ruleName,
  onRuleNameChange,
  ruleType,
  onRuleTypeChange,
  channel,
  onChannelChange,
  symbol,
  onSymbolChange,
  direction,
  onDirectionChange,
  threshold,
  onThresholdChange,
  windowObs,
  onWindowObsChange,
  statusMsg,
  isCreating,
  onCreateRule,
  onCreatePreset,
  rules,
  isRulesError = false,
  onRetryRules,
  togglingRuleId = null,
  onToggleRule,
  onDeleteRule
}: AlertRulesPanelProps) {
  const [selectedSeriesMeta, setSelectedSeriesMeta] = useState<CatalogPickerItem | null>(null)
  const isSeriesMode = ruleType === "SERIES_THRESHOLD"
  const isInstTriggerMode = ruleType === "INSTITUTIONAL_TRIGGER"
  const isDirectionless =
    ruleType === "REGIME_SHIFT" || ruleType === "RISK_GATE_FLIP" || isInstTriggerMode
  const needsWindow =
    isSeriesMode && (direction === "z_gt" || direction === "z_lt" || direction === "pct_change_gt")
  const activeTriggerOpt = INSTITUTIONAL_TRIGGER_OPTIONS.find((o) => o.key === symbol)

  return (
    <div className="space-y-4">
      <AlertPresetStrip
        isId={isId}
        rules={rules}
        isCreating={isCreating}
        onCreatePreset={onCreatePreset}
      />

      <div className="space-y-2.5 rounded-[6px] border border-border bg-secondary/30 p-3.5 text-xs">
        <div className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
          {isId ? "Buat Aturan Alert Kustom" : "Create Custom Alert Rule"}
        </div>

        <div className="space-y-1">
          <label className="text-[10px] text-[var(--ink-muted)]">
            {isId ? "Nama Aturan" : "Rule Name"}
          </label>
          <input
            type="text"
            value={ruleName}
            onChange={(e) => onRuleNameChange(e.target.value)}
            placeholder={
              isSeriesMode
                ? "e.g. OFR FSI Stress > +2.0"
                : isInstTriggerMode
                  ? "e.g. Basis-Trade Squeeze Alert"
                  : isId
                    ? "Contoh: XAUUSD Tailwind Kuat > +40"
                    : "e.g. XAUUSD Strong Tailwind > +40"
            }
            className="h-8 w-full rounded-[4px] border border-border bg-card px-2.5 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-[10px] text-[var(--ink-muted)]">
              {isId ? "Tipe Pemicu" : "Trigger Type"}
            </label>
            <select
              value={ruleType}
              onChange={(e) => onRuleTypeChange(e.target.value)}
              className="h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
            >
              <option value="SERIES_THRESHOLD">
                {isId ? "Ambang Seri Katalog (900+)" : "Catalog Series Threshold (900+)"}
              </option>
              <option value="INSTITUTIONAL_TRIGGER">
                {isId ? "Pemicu Stres Institusi (11)" : "Institutional Stress Trigger (11)"}
              </option>
              <option value="ASSET_SCORE_CROSS">
                {isId ? "Skor Aset Melintas" : "Asset Score Cross"}
              </option>
              <option value="REGIME_SHIFT">{isId ? "Pergeseran Rezim" : "Regime Shift"}</option>
              <option value="RISK_GATE_FLIP">
                {isId ? "Status Gerbang Risiko Berubah" : "Risk Gate Flip"}
              </option>
              <option value="EVENT_COUNTDOWN">
                {isId ? "Hitung Mundur Event" : "Event Countdown"}
              </option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-[var(--ink-muted)]">
              {isId ? "Saluran" : "Channel"}
            </label>
            <select
              value={channel}
              onChange={(e) => onChannelChange(e.target.value)}
              className="h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
            >
              <option value="in_app">In-App</option>
              <option value="telegram">Telegram</option>
              <option value="discord">Discord</option>
              <option value="all">{isId ? "Semua Saluran" : "All Channels"}</option>
            </select>
          </div>
        </div>

        {isSeriesMode ? (
          <div className="space-y-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[10px] text-[var(--ink-muted)]">
                  {isId ? "Pilih Seri Data (900+ Katalog)" : "Select Data Series (900+ Catalog)"}
                </label>
                {selectedSeriesMeta && (
                  <span className="font-mono-num text-[9px] text-[var(--ink-secondary)]">
                    {selectedSeriesMeta.latestValue !== null
                      ? formatNumber(selectedSeriesMeta.latestValue, 3)
                      : "—"}
                    {selectedSeriesMeta.unit ? ` ${selectedSeriesMeta.unit}` : ""}
                  </span>
                )}
              </div>
              <SeriesPickerAutocomplete
                mode="single"
                compact
                isId={isId}
                value={symbol}
                onSelect={(sid, item) => {
                  onSymbolChange(sid)
                  setSelectedSeriesMeta(item ?? null)
                }}
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--ink-muted)]">
                  {isId ? "Operator" : "Operator"}
                </label>
                <select
                  value={direction}
                  onChange={(e) => {
                    onDirectionChange(e.target.value)
                    if (e.target.value === "pct_change_gt") onWindowObsChange("5")
                    else if (e.target.value === "z_gt" || e.target.value === "z_lt") onWindowObsChange("252")
                  }}
                  className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                >
                  <option value="gt">&gt; ({isId ? "Di atas" : "Above"})</option>
                  <option value="lt">&lt; ({isId ? "Di bawah" : "Below"})</option>
                  <option value="z_gt">Z &gt; (Rolling Z)</option>
                  <option value="z_lt">Z &lt; (Rolling Z)</option>
                  <option value="pct_change_gt">Δ% &gt; ({isId ? "Lonjakan %" : "% Jump"})</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--ink-muted)]">
                  {isId ? "Ambang" : "Threshold"}
                </label>
                <input
                  type="number"
                  step="any"
                  value={threshold}
                  onChange={(e) => onThresholdChange(e.target.value)}
                  className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--ink-muted)]">
                  {direction === "pct_change_gt" ? "Lookback" : "Window"}
                </label>
                <input
                  type="number"
                  min={2}
                  max={1000}
                  disabled={!needsWindow}
                  value={needsWindow ? windowObs : ""}
                  placeholder={direction === "pct_change_gt" ? "5" : "252"}
                  onChange={(e) => onWindowObsChange(e.target.value)}
                  className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)] disabled:opacity-45"
                />
              </div>
            </div>
          </div>
        ) : isInstTriggerMode ? (
          <div className="space-y-1.5">
            <label className="text-[10px] text-[var(--ink-muted)]">
              {isId ? "Pemicu Terstruktur" : "Structured Institutional Trigger"}
            </label>
            <select
              value={symbol}
              onChange={(e) => onSymbolChange(e.target.value)}
              className="h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
            >
              {INSTITUTIONAL_TRIGGER_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {isId ? opt.labelId : opt.labelEn}
                </option>
              ))}
            </select>
            {activeTriggerOpt && (
              <div className="rounded-[4px] border border-border/70 bg-card/60 px-2 py-1.5 text-[10px] text-[var(--ink-secondary)]">
                {isId ? activeTriggerOpt.descId : activeTriggerOpt.descEn}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-[10px] text-[var(--ink-muted)]">{isId ? "Aset" : "Symbol"}</label>
              <select
                value={symbol}
                disabled={
                  ruleType === "REGIME_SHIFT" ||
                  ruleType === "EVENT_COUNTDOWN" ||
                  ruleType === "RISK_GATE_FLIP"
                }
                onChange={(e) => onSymbolChange(e.target.value)}
                className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)] disabled:opacity-50"
              >
                {ALL_SYMBOLS.map((sym) => (
                  <option key={sym} value={sym}>
                    {sym}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-[var(--ink-muted)]">
                {isId ? "Arah" : "Direction"}
              </label>
              <select
                value={isDirectionless ? "change" : direction}
                disabled={isDirectionless}
                onChange={(e) => onDirectionChange(e.target.value)}
                className="h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)] disabled:opacity-50"
              >
                <option value="above">{isId ? "Di atas (>)" : "Above (>)"}</option>
                <option value="below">{isId ? "Di bawah (<)" : "Below (<)"}</option>
                <option value="change">{isId ? "Perubahan status" : "Any change"}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-[var(--ink-muted)]">
                {isId ? "Ambang" : "Threshold"}
              </label>
              <input
                type="number"
                value={isDirectionless ? "" : threshold}
                disabled={isDirectionless}
                onChange={(e) => onThresholdChange(e.target.value)}
                className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground focus:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)] disabled:opacity-50"
              />
            </div>
          </div>
        )}

        {statusMsg && <div className="text-[11px] text-[var(--accent-phi)]">{statusMsg}</div>}

        <Button
          variant="phi"
          size="xs"
          disabled={isCreating}
          onClick={onCreateRule}
          className="w-full gap-1.5"
        >
          <Plus size={12} />
          <span>{isId ? "Simpan Aturan Alert" : "Save Alert Rule"}</span>
        </Button>
      </div>

      <div className="space-y-2">
        <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
          {isId ? `Aturan Aktif (${rules.length} / 50)` : `Active Rules (${rules.length} / 50)`}
        </div>
        {isRulesError ? (
          <div className="flex items-center justify-between gap-2 rounded-[5px] border border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/30 p-3 text-xs text-[var(--semantic-loss)]">
            <span className="inline-flex items-center gap-1.5">
              <WarningCircle size={14} className="shrink-0" />
              <span>{isId ? "Gagal memuat daftar aturan alert." : "Failed to load alert rules."}</span>
            </span>
            {onRetryRules && (
              <Button variant="outline" size="xs" onClick={onRetryRules}>
                {isId ? "Coba Lagi" : "Retry"}
              </Button>
            )}
          </div>
        ) : rules.length === 0 ? (
          <div className="rounded-[5px] border border-dashed border-border p-4 text-center text-xs text-[var(--ink-muted)]">
            {isId ? "Belum ada aturan alert tersimpan." : "No alert rules configured yet."}
          </div>
        ) : (
          rules.map((r) => {
            const isEnabled = r.enabled !== false
            const isToggling = togglingRuleId === r.id
            return (
              <div
                key={r.id}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-[5px] border border-border bg-secondary/35 px-3 py-2 text-xs",
                  !isEnabled && "opacity-65"
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-semibold text-foreground">{r.name}</span>
                    {!isEnabled && (
                      <Badge variant="outline" className="shrink-0 text-[9px]">
                        {isId ? "Dijeda" : "Paused"}
                      </Badge>
                    )}
                  </div>
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {formatEventTypeLabel(r.ruleType, isId)}
                    {r.symbol ? ` · ${r.symbol}` : ""}
                    {r.direction ? ` · ${formatDirectionChip(r.direction)}` : ""}
                    {typeof r.threshold === "number" ? ` ${r.threshold}` : ""}
                    {r.configJson?.window ? ` (w=${r.configJson.window})` : ""}
                    {r.configJson?.lookback ? ` (lb=${r.configJson.lookback})` : ""} · {r.channel}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={isToggling}
                    onClick={() => onToggleRule(r.id, !isEnabled)}
                    aria-label={
                      isEnabled
                        ? isId
                          ? `Jeda aturan ${r.name}`
                          : `Pause rule ${r.name}`
                        : isId
                          ? `Aktifkan aturan ${r.name}`
                          : `Resume rule ${r.name}`
                    }
                    title={
                      isEnabled
                        ? isId
                          ? "Jeda aturan"
                          : "Pause rule"
                        : isId
                          ? "Aktifkan kembali"
                          : "Resume rule"
                    }
                    className={cn(
                      "inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-border transition-colors disabled:opacity-45",
                      isEnabled
                        ? "text-[var(--ink-muted)] hover:border-[var(--semantic-warn)] hover:text-[var(--semantic-warn)]"
                        : "border-[var(--semantic-profit)]/40 text-[var(--semantic-profit)] hover:border-[var(--semantic-profit)]"
                    )}
                  >
                    {isEnabled ? <Pause size={13} /> : <Play size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRule(r.id)}
                    aria-label={`Delete rule ${r.name}`}
                    className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-border text-[var(--ink-muted)] hover:border-[var(--semantic-loss)] hover:text-[var(--semantic-loss)]"
                  >
                    <Trash size={13} />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
