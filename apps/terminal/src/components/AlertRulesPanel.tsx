import { Plus, Trash } from "@phosphor-icons/react"
import type { WatchAlertRuleItem } from "@/lib/api"
import { ASSET_GROUPS_ORDER } from "@/lib/navigation"
import { Button } from "@/components/ui/button"

const ALL_SYMBOLS = ASSET_GROUPS_ORDER.flatMap((g) => g.symbols)

export function formatEventTypeLabel(eventType: string, isId: boolean): string {
  const up = eventType.toUpperCase()
  if (up === "REGIME_SHIFT") return isId ? "Pergeseran Rezim" : "Regime Shift"
  if (up === "ASSET_SCORE_CROSS") return isId ? "Skor Aset" : "Asset Score"
  if (up === "RISK_GATE_FLIP") return isId ? "Gerbang Risiko" : "Risk Gate"
  if (up === "EVENT_COUNTDOWN") return isId ? "Agenda Makro" : "Macro Event"
  if (up === "TEST_DELIVERY") return isId ? "Uji Kirim" : "Test Delivery"
  return eventType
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
  readonly statusMsg: string | null
  readonly isCreating: boolean
  readonly onCreateRule: () => void
  readonly rules: readonly WatchAlertRuleItem[]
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
  statusMsg,
  isCreating,
  onCreateRule,
  rules,
  onDeleteRule
}: AlertRulesPanelProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2.5 rounded-[6px] border border-border bg-secondary/30 p-3.5 text-xs">
        <div className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
          {isId ? "Buat Aturan Alert Baru" : "Create Custom Alert Rule"}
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
              isId ? "Contoh: XAUUSD Tailwind Kuat > +40" : "e.g. XAUUSD Strong Tailwind > +40"
            }
            className="h-8 w-full rounded-[4px] border border-border bg-card px-2.5 text-xs text-foreground outline-none focus:border-[var(--accent-phi)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[10px] text-[var(--ink-muted)]">
              {isId ? "Tipe Pemicu" : "Trigger Type"}
            </label>
            <select
              value={ruleType}
              onChange={(e) => onRuleTypeChange(e.target.value)}
              className="h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
            >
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
              className="h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
            >
              <option value="in_app">In-App</option>
              <option value="telegram">Telegram</option>
              <option value="discord">Discord</option>
              <option value="all">{isId ? "Semua Saluran" : "All Channels"}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label className="text-[10px] text-[var(--ink-muted)]">{isId ? "Aset" : "Symbol"}</label>
            <select
              value={symbol}
              disabled={ruleType === "REGIME_SHIFT" || ruleType === "EVENT_COUNTDOWN"}
              onChange={(e) => onSymbolChange(e.target.value)}
              className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground disabled:opacity-50"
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
              value={ruleType === "REGIME_SHIFT" || ruleType === "RISK_GATE_FLIP" ? "change" : direction}
              disabled={ruleType === "REGIME_SHIFT" || ruleType === "RISK_GATE_FLIP"}
              onChange={(e) => onDirectionChange(e.target.value)}
              className="h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground disabled:opacity-50"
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
              value={ruleType === "REGIME_SHIFT" || ruleType === "RISK_GATE_FLIP" ? "" : threshold}
              disabled={ruleType === "REGIME_SHIFT" || ruleType === "RISK_GATE_FLIP"}
              onChange={(e) => onThresholdChange(e.target.value)}
              className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground outline-none focus:border-[var(--accent-phi)] disabled:opacity-50"
            />
          </div>
        </div>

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
          {isId ? `Aturan Aktif (${rules.length})` : `Active Rules (${rules.length})`}
        </div>
        {rules.length === 0 ? (
          <div className="rounded-[5px] border border-dashed border-border p-4 text-center text-xs text-[var(--ink-muted)]">
            {isId ? "Belum ada aturan alert tersimpan." : "No alert rules configured yet."}
          </div>
        ) : (
          rules.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-2 rounded-[5px] border border-border bg-secondary/35 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <div className="truncate font-semibold text-foreground">{r.name}</div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {formatEventTypeLabel(r.ruleType, isId)}
                  {r.symbol ? ` · ${r.symbol}` : ""}
                  {r.direction ? ` · ${r.direction}` : ""}
                  {typeof r.threshold === "number" ? ` ${r.threshold}` : ""} · {r.channel}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeleteRule(r.id)}
                aria-label={`Delete rule ${r.name}`}
                className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-border text-[var(--ink-muted)] hover:border-[var(--semantic-loss)] hover:text-[var(--semantic-loss)]"
              >
                <Trash size={13} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
