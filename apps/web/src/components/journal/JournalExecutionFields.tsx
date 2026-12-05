import type { Locale } from "@phark/shared"
import { Badge, Field, Input, Select, type SelectOption } from "../ui/Primitives"

export interface JournalExecutionDraft {
  readonly entryPrice: string
  readonly stopLoss: string
  readonly takeProfit: string
  readonly exitPrice: string
  readonly riskAmount: string
  readonly positionSize: string
  readonly sizeUnit: string
  readonly contractMultiplier: string
  readonly accountEquityAtEntry: string
}

export const EMPTY_JOURNAL_EXECUTION_DRAFT: JournalExecutionDraft = {
  entryPrice: "",
  stopLoss: "",
  takeProfit: "",
  exitPrice: "",
  riskAmount: "",
  positionSize: "",
  sizeUnit: "lots",
  contractMultiplier: "",
  accountEquityAtEntry: ""
}

const SIZE_UNIT_OPTIONS: SelectOption[] = [
  { value: "lots", label: "lots" },
  { value: "contracts", label: "contracts" },
  { value: "units", label: "units" },
  { value: "coins", label: "coins" },
  { value: "shares", label: "shares" }
]

export function parseExecutionNumber(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const num = Number(trimmed)
  return Number.isFinite(num) ? num : Number.NaN
}

export interface JournalExecutionFieldsProps {
  readonly locale: Locale
  readonly value: JournalExecutionDraft
  readonly onChange: (patch: Partial<JournalExecutionDraft>) => void
}

export function JournalExecutionFields({
  locale,
  value,
  onChange
}: JournalExecutionFieldsProps) {
  const entry = parseExecutionNumber(value.entryPrice)
  const size = parseExecutionNumber(value.positionSize)
  const multRaw = parseExecutionNumber(value.contractMultiplier)
  const risk = parseExecutionNumber(value.riskAmount)
  const equity = parseExecutionNumber(value.accountEquityAtEntry)

  const mult = multRaw !== null && Number.isFinite(multRaw) && multRaw > 0 ? multRaw : 1
  const notionalPreview =
    entry !== null && Number.isFinite(entry) && entry > 0 && size !== null && Number.isFinite(size) && size > 0
      ? entry * size * mult
      : null
  const riskPctPreview =
    risk !== null && Number.isFinite(risk) && risk > 0 && equity !== null && Number.isFinite(equity) && equity > 0
      ? (risk / equity) * 100
      : null

  return (
    <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase">
            {locale === "id"
              ? "Eksekusi & Position Sizing (Opsional)"
              : "Execution & Position Sizing (Optional)"}
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            {locale === "id"
              ? "Isi harga eksekusi, ukuran posisi, dan ekuitas untuk menghitung nilai notional & % risiko secara otomatis."
              : "Enter execution prices, position size, and account equity to auto-compute notional exposure and % risk."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {notionalPreview !== null ? (
            <Badge tone="phi" className="font-mono-num">
              Notional: ${notionalPreview.toLocaleString("en-US", { maximumFractionDigits: 2 })}
            </Badge>
          ) : null}
          {riskPctPreview !== null ? (
            <Badge tone="neutral" className="font-mono-num">
              Risk: {riskPctPreview.toFixed(2)}%
            </Badge>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={locale === "id" ? "Harga Entry" : "Entry Price"} htmlFor="exec-entry">
          <Input
            id="exec-entry"
            type="number"
            step="any"
            placeholder="2650.50"
            value={value.entryPrice}
            onChange={(e) => onChange({ entryPrice: e.target.value })}
            className="font-mono-num"
          />
        </Field>

        <Field label="Stop Loss" htmlFor="exec-sl">
          <Input
            id="exec-sl"
            type="number"
            step="any"
            placeholder="2635.00"
            value={value.stopLoss}
            onChange={(e) => onChange({ stopLoss: e.target.value })}
            className="font-mono-num"
          />
        </Field>

        <Field label="Take Profit" htmlFor="exec-tp">
          <Input
            id="exec-tp"
            type="number"
            step="any"
            placeholder="2695.00"
            value={value.takeProfit}
            onChange={(e) => onChange({ takeProfit: e.target.value })}
            className="font-mono-num"
          />
        </Field>

        <Field label={locale === "id" ? "Harga Exit" : "Exit Price"} htmlFor="exec-exit">
          <Input
            id="exec-exit"
            type="number"
            step="any"
            placeholder="2688.00"
            value={value.exitPrice}
            onChange={(e) => onChange({ exitPrice: e.target.value })}
            className="font-mono-num"
          />
        </Field>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <Field label={locale === "id" ? "Nominal Risiko" : "Risk Amount"} htmlFor="exec-risk">
          <Input
            id="exec-risk"
            type="number"
            step="any"
            placeholder="250"
            prefix="$"
            value={value.riskAmount}
            onChange={(e) => onChange({ riskAmount: e.target.value })}
            className="font-mono-num"
          />
        </Field>

        <Field label={locale === "id" ? "Ukuran Posisi" : "Position Size"} htmlFor="exec-size">
          <Input
            id="exec-size"
            type="number"
            step="any"
            placeholder="1.0"
            value={value.positionSize}
            onChange={(e) => onChange({ positionSize: e.target.value })}
            className="font-mono-num"
          />
        </Field>

        <Field label={locale === "id" ? "Satuan Ukuran" : "Size Unit"}>
          <Select
            value={value.sizeUnit}
            onChange={(val) => onChange({ sizeUnit: val })}
            options={SIZE_UNIT_OPTIONS}
          />
        </Field>

        <Field
          label={locale === "id" ? "Pengali Kontrak" : "Contract Multiplier"}
          htmlFor="exec-mult"
        >
          <Input
            id="exec-mult"
            type="number"
            step="any"
            placeholder="1"
            value={value.contractMultiplier}
            onChange={(e) => onChange({ contractMultiplier: e.target.value })}
            className="font-mono-num"
          />
        </Field>

        <Field
          label={locale === "id" ? "Ekuitas Akun" : "Account Equity"}
          htmlFor="exec-equity"
        >
          <Input
            id="exec-equity"
            type="number"
            step="any"
            placeholder="25000"
            prefix="$"
            value={value.accountEquityAtEntry}
            onChange={(e) => onChange({ accountEquityAtEntry: e.target.value })}
            className="font-mono-num"
          />
        </Field>
      </div>
    </div>
  )
}
