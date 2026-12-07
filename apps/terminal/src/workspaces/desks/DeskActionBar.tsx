import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Bell, Check, Lightning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type CreateWatchAlertRulePayload } from "@/lib/api"
import type { CalculationReceiptData } from "@/lib/auditReceipts"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton, type AuditExportMenuProps } from "@/components/AuditExportMenu"
import { Button } from "@/components/ui/button"
import { GlossaryTerm } from "../../components/MicroGlossaryTerm"

export interface DeskAlertTriggerPreset {
  readonly key: string
  readonly labelId: string
  readonly labelEn: string
}

export interface DeskGlossaryChip {
  readonly termKey: string
  readonly label: string
}

interface DeskContextBarProps {
  readonly isId: boolean
  readonly glossaryTerms: readonly DeskGlossaryChip[]
  readonly alertPresets: readonly DeskAlertTriggerPreset[]
  readonly alertCtaId: string
  readonly alertCtaEn: string
  readonly auditReceipt?: CalculationReceiptData | null
  readonly exportConfig?: AuditExportMenuProps | null
}

export function DeskContextBar({
  isId,
  glossaryTerms,
  alertPresets,
  alertCtaId,
  alertCtaEn,
  auditReceipt,
  exportConfig
}: DeskContextBarProps) {
  const { setAlertDrawerOpen } = useTerminal()
  const queryClient = useQueryClient()

  const rulesQuery = useQuery({
    queryKey: ["watch", "alerts", "rules"],
    queryFn: watchApi.alertRules,
    staleTime: 60_000,
    retry: false
  })

  const createMutation = useMutation({
    mutationFn: (payload: Omit<CreateWatchAlertRulePayload, "channel">) =>
      watchApi.createAlertRule({ ...payload, channel: "in_app" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["watch", "alerts", "rules"] })
    }
  })

  const rules = rulesQuery.data?.rules ?? []

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[6px] border border-border bg-card px-3 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {isId ? "Istilah Kunci:" : "Key Terms:"}
        </span>
        {glossaryTerms.map((g) => (
          <GlossaryTerm
            key={`${g.termKey}-${g.label}`}
            termKey={g.termKey}
            label={g.label}
            className="font-mono-num text-[11px]"
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {alertPresets.map((pr) => {
          const exists = rules.some(
            (r) =>
              r.ruleType === "INSTITUTIONAL_TRIGGER" &&
              (r.symbol ?? "").toLowerCase() === pr.key.toLowerCase()
          )
          return (
            <button
              key={pr.key}
              type="button"
              disabled={exists || createMutation.isPending}
              onClick={() =>
                createMutation.mutate({
                  name: pr.labelEn,
                  ruleType: "INSTITUTIONAL_TRIGGER",
                  symbol: pr.key,
                  direction: "change",
                  threshold: null
                })
              }
              className={cn(
                "font-mono-num inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-[4px] border px-2 py-1 text-[10px] font-medium transition-colors disabled:cursor-default",
                exists
                  ? "border-[var(--semantic-profit)]/40 bg-[var(--semantic-profit-soft)]/25 text-[var(--semantic-profit)]"
                  : "border-border bg-secondary/45 text-[var(--ink-secondary)] hover:border-[var(--accent-phi)] hover:text-foreground"
              )}
            >
              {exists ? <Check size={11} aria-hidden="true" /> : <Lightning size={11} aria-hidden="true" />}
              <span>{isId ? pr.labelId : pr.labelEn}</span>
            </button>
          )
        })}

        <Button
          variant="outline"
          size="xs"
          onClick={() => setAlertDrawerOpen(true)}
          className="min-h-[30px] gap-1 text-[11px]"
        >
          <Bell size={12} aria-hidden="true" />
          <span>{isId ? alertCtaId : alertCtaEn}</span>
        </Button>

        {auditReceipt && <AuditMathButton receipt={auditReceipt} />}
        {exportConfig && <AuditExportMenu {...exportConfig} />}
      </div>
    </div>
  )
}
