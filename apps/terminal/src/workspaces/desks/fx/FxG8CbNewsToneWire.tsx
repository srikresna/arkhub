import { useMemo, useState } from "react"
import { ArrowSquareOut, Warning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { FxG8CbToneWire, FxG8CbToneWireItem } from "@/lib/api"
import { formatTimestamp } from "@/lib/format"
import { cn } from "@/lib/utils"
import { BANK_TO_CURRENCY, CurrencyFlagBadge } from "@/components/CurrencyFlagBadge"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

const CB_FILTER_CODES = ["ALL", "FED", "ECB", "BOE", "BOJ", "RBA", "BOC", "SNB", "RBNZ"] as const

export function resolveBankCurrency(bankCode: string): string | null {
  return BANK_TO_CURRENCY[bankCode.trim().toUpperCase()] ?? null
}

export function buildCbFilterCodes(
  items: readonly { readonly bank_code: string }[]
): readonly string[] {
  const hasBis = items.some((it) => it.bank_code.trim().toUpperCase() === "BIS")
  return hasBis ? [...CB_FILTER_CODES, "BIS"] : CB_FILTER_CODES
}

function stanceVariant(stance: string): "phi" | "outline" | "secondary" {
  const up = stance.toUpperCase()
  if (up === "HAWKISH") return "phi"
  if (up === "DOVISH") return "outline"
  return "secondary"
}

function localizeStance(stance: string, isId: boolean): string {
  const up = stance.toUpperCase()
  if (up === "HAWKISH") return isId ? "Hawkish (CCY+)" : "Hawkish (CCY+)"
  if (up === "DOVISH") return isId ? "Dovish (CCY−)" : "Dovish (CCY−)"
  if (up === "NEUTRAL") return isId ? "Netral" : "Neutral"
  return stance
}

type ExtendedCbToneWireItem = FxG8CbToneWireItem & {
  readonly policy_relevant?: boolean | null
}

type ExtendedCbToneWire = FxG8CbToneWire & {
  readonly recent_items: readonly ExtendedCbToneWireItem[]
  readonly policy_highlights?: readonly ExtendedCbToneWireItem[] | null
}

interface FxG8CbNewsToneWireProps {
  readonly isId: boolean
  readonly wire: ExtendedCbToneWire | null | undefined
}

export function FxG8CbNewsToneWire({ isId, wire }: FxG8CbNewsToneWireProps) {
  const { timezone, uiMode } = useTerminal()
  const isQuant = uiMode === "quant"
  const [bankFilter, setBankFilter] = useState<string>("ALL")
  const [scopeOverride, setScopeOverride] = useState<"policy" | "all" | null>(null)

  const allItems = useMemo<readonly ExtendedCbToneWireItem[]>(
    () => (Array.isArray(wire?.recent_items) ? wire.recent_items : []),
    [wire?.recent_items]
  )

  const policyHighlights = useMemo<readonly ExtendedCbToneWireItem[]>(
    () => (Array.isArray(wire?.policy_highlights) ? wire.policy_highlights : []),
    [wire?.policy_highlights]
  )

  const policyItems = useMemo<readonly ExtendedCbToneWireItem[]>(() => {
    if (policyHighlights.length > 0) return policyHighlights
    return allItems.filter((it) => it.policy_relevant === true)
  }, [allItems, policyHighlights])

  const defaultScope: "policy" | "all" = policyHighlights.length > 0 ? "policy" : "all"
  const activeScope = scopeOverride ?? defaultScope

  const filterCodes = useMemo(
    () => buildCbFilterCodes([...allItems, ...policyHighlights]),
    [allItems, policyHighlights]
  )

  const activeSourceItems = activeScope === "policy" ? policyItems : allItems

  const items = useMemo(() => {
    if (bankFilter === "ALL") return activeSourceItems
    return activeSourceItems.filter((it) => it.bank_code.toUpperCase() === bankFilter)
  }, [activeSourceItems, bankFilter])

  const verbalCount = useMemo(
    () => activeSourceItems.filter((it) => it.verbal_intervention_flag).length,
    [activeSourceItems]
  )

  return (
    <Card className="space-y-3.5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-mono-num text-xs font-semibold tracking-wider text-foreground uppercase">
              {isId
                ? "Rilis Resmi & Nada 8 Bank Sentral G8"
                : "8-Central-Bank Live Press Releases & Speech Tone"}
            </h2>
            <Badge variant="outline">
              {activeSourceItems.length} {isId ? "item" : "items"}
            </Badge>
            {verbalCount > 0 && (
              <Badge variant="loss" className="gap-1">
                <Warning size={10} />
                {verbalCount} {isId ? "Intervensi Verbal" : "Verbal Intervention"}
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-[var(--ink-secondary)]">
            {isId
              ? "Feed RSS resmi & pidato bank sentral G8 dengan skor nada hawkish (mendukung mata uang) atau dovish, serta penanda intervensi verbal."
              : "Official G8 central bank press releases and speeches scored for hawkish (currency-supportive) vs dovish tone and verbal FX intervention."}
          </p>
        </div>

        <div
          role="group"
          aria-label={isId ? "Filter cakupan rilis bank sentral" : "Central bank release scope filter"}
          className="inline-flex flex-wrap items-center gap-1 rounded-[5px] border border-border bg-secondary/40 p-0.5"
        >
          {(
            [
              {
                id: "policy" as const,
                label: isId
                  ? `Kebijakan Saja (${policyItems.length})`
                  : `Policy Only (${policyItems.length})`
              },
              {
                id: "all" as const,
                label: isId
                  ? `Semua Rilis (${allItems.length})`
                  : `All Releases (${allItems.length})`
              }
            ] as const
          ).map((opt) => {
            const active = activeScope === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setScopeOverride(opt.id)}
                className={cn(
                  "font-mono-num min-h-[34px] cursor-pointer rounded-[4px] border px-2.5 text-[11px] transition-colors sm:min-h-7",
                  active
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-transparent bg-transparent text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {filterCodes.map((code) => {
          const active = bankFilter === code
          const ccy = code === "ALL" ? null : resolveBankCurrency(code)
          return (
            <button
              key={code}
              type="button"
              aria-pressed={active}
              onClick={() => setBankFilter(code)}
              className={cn(
                "font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 text-[11px] transition-colors sm:min-h-7",
                active
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              {ccy && <CurrencyFlagBadge currency={ccy} size="xs" />}
              <span>{code === "ALL" && isId ? "SEMUA" : code}</span>
            </button>
          )
        })}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-[5px] border border-border bg-secondary/25 p-5 text-center text-xs text-[var(--ink-muted)]">
          <span>
            {activeScope === "policy"
              ? isId
                ? "Belum ada sorotan kebijakan moneter untuk filter bank ini."
                : "No monetary policy highlights available for this bank filter."
              : isId
                ? "Belum ada rilis komunikasi bank sentral untuk filter ini."
                : "No central bank communications available for this filter yet."}
          </span>
          {activeScope === "policy" && allItems.length > 0 && (
            <button
              type="button"
              onClick={() => setScopeOverride("all")}
              className="font-mono-num min-h-7 cursor-pointer rounded-[4px] border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
            >
              {isId ? "Tampilkan Semua Rilis" : "Show All Releases"}
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-border/60 rounded-[5px] border border-border">
          {items.slice(0, isQuant ? 30 : 12).map((item, idx) => {
            const code = item.bank_code.trim().toUpperCase()
            const ccy = resolveBankCurrency(code)
            return (
              <div
                key={`${item.bank_code}-${item.published_at_utc}-${idx}`}
                className={cn(
                  "flex flex-col justify-between gap-2 p-3 text-xs sm:flex-row sm:items-center",
                  item.verbal_intervention_flag && "bg-[var(--semantic-loss-soft)]/15"
                )}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ccy ? (
                      <CurrencyFlagBadge currency={ccy} size="xs" />
                    ) : (
                      <span
                        title={code}
                        className="font-mono-num inline-flex h-[14px] shrink-0 items-center justify-center rounded-full border border-border bg-secondary px-1 text-[8px] font-semibold text-[var(--ink-secondary)]"
                      >
                        {code}
                      </span>
                    )}
                    <span className="font-mono-num font-semibold text-foreground">
                      {item.bank_code}
                    </span>
                    <Badge variant={stanceVariant(item.stance)} className="text-[9px]">
                      {localizeStance(item.stance, isId)}
                      {isQuant ? ` (${item.tone_score > 0 ? "+" : ""}${item.tone_score.toFixed(2)})` : ""}
                    </Badge>
                    {activeScope === "all" && item.policy_relevant === true && (
                      <Badge variant="phi" className="text-[9px]">
                        {isId ? "Kebijakan" : "Policy"}
                      </Badge>
                    )}
                    {item.verbal_intervention_flag && (
                      <Badge variant="loss" className="gap-1 text-[9px] font-bold">
                        <Warning size={10} />
                        {isId ? "Intervensi Verbal" : "Verbal Intervention"}
                      </Badge>
                    )}
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {formatTimestamp(item.published_at_utc, timezone)}
                    </span>
                  </div>
                  <div className="font-medium leading-snug text-foreground">{item.title}</div>
                </div>
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono-num inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-[4px] border border-border bg-secondary/40 px-2.5 text-[10px] text-[var(--accent-phi)] hover:border-[var(--accent-phi)] sm:min-h-7"
                  >
                    <span>{isId ? "Sumber Resmi" : "Official"}</span>
                    <ArrowSquareOut size={11} />
                  </a>
                )}
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
