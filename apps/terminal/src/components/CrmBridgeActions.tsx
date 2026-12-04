import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowSquareOut,
  CheckCircle,
  ClipboardText,
  Notebook,
  WarningCircle
} from "@phosphor-icons/react"
import type { AssetClass, PlanBias, PlanPeriodType, TradeDirection } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import {
  crmApi,
  type AssetImpactItem,
  type CrmTradeJournalItem,
  type CrmTradingPlanItem
} from "@/lib/api"
import { formatPrice, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"

export function mapWatchGroupToAssetClass(group: AssetImpactItem["group"]): AssetClass {
  if (group === "FX") return "forex"
  if (group === "INDICES") return "indices"
  if (group === "CRYPTO") return "crypto"
  return "commodities"
}

export function useCrmSync() {
  const plansQuery = useQuery({
    queryKey: ["crm", "plans", "mine"],
    queryFn: async () => {
      try {
        return await crmApi.listMyPlans()
      } catch {
        return {
          currentPeriods: { daily: "", weekly: "", monthly: "" },
          plans: [] as readonly CrmTradingPlanItem[]
        }
      }
    },
    staleTime: 2 * 60_000,
    retry: false
  })

  const journalQuery = useQuery({
    queryKey: ["crm", "journal", "list"],
    queryFn: async () => {
      try {
        return await crmApi.listJournal()
      } catch {
        return { trades: [] as readonly CrmTradeJournalItem[] }
      }
    },
    staleTime: 2 * 60_000,
    retry: false
  })

  const activePlans = useMemo(() => {
    const cur = plansQuery.data?.currentPeriods
    const list = plansQuery.data?.plans ?? []
    return list.filter((p) => {
      if (p.reviewOutcome !== "pending") return false
      if (!cur) return true
      if (p.periodType === "daily") return p.periodKey === cur.daily
      if (p.periodType === "weekly") return p.periodKey === cur.weekly
      return p.periodKey === cur.monthly
    })
  }, [plansQuery.data])

  const openTrades = useMemo(
    () => (journalQuery.data?.trades ?? []).filter((tr) => tr.closedAt === null),
    [journalQuery.data]
  )

  return {
    activePlans,
    openTrades,
    isLoading: plansQuery.isPending || journalQuery.isPending
  }
}

export interface CrmAssetSyncStatus {
  readonly activePlans: readonly CrmTradingPlanItem[]
  readonly openTrades: readonly CrmTradeJournalItem[]
  readonly hasActive: boolean
  readonly hasConflict: boolean
  readonly severity: "none" | "aligned" | "warn" | "danger"
  readonly summaryId: string
  readonly summaryEn: string
}

export function evaluateCrmSyncForAsset(
  symbol: string,
  verdict: AssetImpactItem["verdict"],
  hasVeto: boolean,
  activePlans: readonly CrmTradingPlanItem[],
  openTrades: readonly CrmTradeJournalItem[]
): CrmAssetSyncStatus {
  const sym = symbol.toUpperCase()
  const matchedPlans = activePlans.filter((p) => p.symbol.toUpperCase() === sym)
  const matchedTrades = openTrades.filter((t) => t.symbol.toUpperCase() === sym)
  const hasActive = matchedPlans.length > 0 || matchedTrades.length > 0

  if (!hasActive) {
    return {
      activePlans: [],
      openTrades: [],
      hasActive: false,
      hasConflict: false,
      severity: "none",
      summaryId: "",
      summaryEn: ""
    }
  }

  const hasLongExposure =
    matchedTrades.some((t) => t.direction === "long") ||
    matchedPlans.some((p) => p.bias === "bullish")
  const hasShortExposure =
    matchedTrades.some((t) => t.direction === "short") ||
    matchedPlans.some((p) => p.bias === "bearish")

  const fightsVeto = hasVeto && hasLongExposure
  const fightsHeadwind = verdict === "HEADWIND" && hasLongExposure
  const fightsTailwind = verdict === "TAILWIND" && hasShortExposure

  if (fightsVeto) {
    return {
      activePlans: matchedPlans,
      openTrades: matchedTrades,
      hasActive: true,
      hasConflict: true,
      severity: "danger",
      summaryId: `Open Trade / Plan Long ${sym} melawan Proteksi Risiko Kripto aktif!`,
      summaryEn: `Active Long Trade / Plan on ${sym} conflicts with live Crypto Risk Guardrail!`
    }
  }

  if (fightsHeadwind || fightsTailwind) {
    return {
      activePlans: matchedPlans,
      openTrades: matchedTrades,
      hasActive: true,
      hasConflict: true,
      severity: "warn",
      summaryId: fightsHeadwind
        ? `Open Trade / Plan Long ${sym} kini berhadapan dengan HEADWIND makro baru.`
        : `Open Trade / Plan Short ${sym} kini melawan TAILWIND makro baru.`,
      summaryEn: fightsHeadwind
        ? `Active Long Trade / Plan on ${sym} now faces a fresh macro HEADWIND.`
        : `Active Short Trade / Plan on ${sym} now opposes a fresh macro TAILWIND.`
    }
  }

  return {
    activePlans: matchedPlans,
    openTrades: matchedTrades,
    hasActive: true,
    hasConflict: false,
    severity: "aligned",
    summaryId: `Plan / Trade Aktif (${matchedTrades.length} trade · ${matchedPlans.length} plan) searah makro.`,
    summaryEn: `Active Plan / Trade (${matchedTrades.length} trade · ${matchedPlans.length} plan) aligned with macro.`
  }
}

export function CrmReverseSyncPill({
  status,
  compact = false
}: {
  readonly status: CrmAssetSyncStatus
  readonly compact?: boolean
}) {
  const { locale } = useTerminal()
  const isId = locale === "id"
  if (!status.hasActive) return null

  if (compact) {
    return (
      <Badge
        variant={
          status.severity === "danger"
            ? "loss"
            : status.severity === "warn"
              ? "warn"
              : "phi"
        }
        className="gap-1 text-[9px]"
      >
        {status.hasConflict && <WarningCircle size={10} weight="fill" />}
        <span>
          {status.hasConflict
            ? isId
              ? "Konflik CRM"
              : "CRM Conflict"
            : isId
              ? "Plan/Trade Aktif"
              : "Active CRM"}
        </span>
      </Badge>
    )
  }

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-[6px] border px-3 py-2 text-xs",
        status.severity === "danger"
          ? "border-[var(--semantic-loss)]/55 bg-[var(--semantic-loss-soft)]/50 text-[var(--semantic-loss)]"
          : status.severity === "warn"
            ? "border-[var(--semantic-warn)]/55 bg-[var(--semantic-warn-soft)]/50 text-[var(--semantic-warn)]"
            : "border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)]/30 text-foreground"
      )}
    >
      <div className="flex items-center gap-2">
        {status.hasConflict ? (
          <WarningCircle size={15} weight="fill" className="shrink-0" />
        ) : (
          <CheckCircle size={15} weight="fill" className="shrink-0 text-[var(--accent-phi)]" />
        )}
        <div>
          <span className="font-mono-num mr-1.5 text-[10px] font-semibold uppercase">
            {isId ? "Open Trade / Plan Aktif:" : "Active Open Trade / Plan:"}
          </span>
          <span className="font-medium">{isId ? status.summaryId : status.summaryEn}</span>
        </div>
      </div>
      <a
        href="https://ark.srikresna.tech"
        target="_blank"
        rel="noreferrer"
        className="font-mono-num inline-flex items-center gap-1 text-[11px] underline"
      >
        <span>ΦARK CRM</span>
        <ArrowSquareOut size={11} />
      </a>
    </div>
  )
}

interface CrmBridgeActionsProps {
  readonly asset: AssetImpactItem
  readonly liveScore: number
  readonly liveVerdict: AssetImpactItem["verdict"]
  readonly regimeScore: number | null
  readonly quadrant: string | null
  readonly keyLevelsHint?: string | null
}

export function CrmBridgeActions({
  asset,
  liveScore,
  liveVerdict,
  regimeScore,
  quadrant,
  keyLevelsHint
}: CrmBridgeActionsProps) {
  const { locale } = useTerminal()
  const isId = locale === "id"
  const queryClient = useQueryClient()

  const [mode, setMode] = useState<"plan" | "journal" | null>(null)
  const [periodType, setPeriodType] = useState<PlanPeriodType>("weekly")
  const [bias, setBias] = useState<PlanBias>("neutral")
  const [direction, setDirection] = useState<TradeDirection>("long")
  const [narrative, setNarrative] = useState("")
  const [keyLevels, setKeyLevels] = useState("")
  const [invalidation, setInvalidation] = useState("")
  const [executionTrigger, setExecutionTrigger] = useState("")
  const [submitForReview, setSubmitForReview] = useState(false)
  const [feedback, setFeedback] = useState<{ readonly kind: "ok" | "err"; readonly msg: string } | null>(null)

  const buildMacroNarrative = () => {
    const topDrivers = asset.drivers.slice(0, 3).map((d) => `${d.label} (${d.reading})`)
    const topShapley = [...(asset.active_drivers_now?.factors ?? [])]
      .sort((a, b) => b.shapley_r2_pct - a.shapley_r2_pct)
      .slice(0, 2)
      .map((f) => `${f.label} ${f.shapley_r2_pct.toFixed(1)}% R²`)
    const fast = asset.fast_daily_bias
    const gateNote = asset.crypto_risk_context
      ? `Crypto Risk Guardrail: ${asset.crypto_risk_context.posture}${asset.crypto_risk_context.veto_active ? " (VETO ACTIVE)" : ""}`
      : asset.metals_regime_context
        ? `Metals Defensive Overlay: ${asset.metals_regime_context.defensive_long_overlay_active ? "ACTIVE" : "BASELINE"}`
        : "Risk Gates: CLEAR"

    const lines = [
      `[ΦARK WATCH Snapshot · ${asset.symbol} · EOD ${asset.price_eod?.as_of ?? "latest"}]`,
      `Macro Backdrop: Regime ${regimeScore !== null ? formatSigned(regimeScore, 2) : "—"} · Dalio Quadrant ${quadrant ?? "—"}`,
      `Horizon Verdict: 20D PIT ${liveVerdict} (${formatSigned(liveScore, 0)}) vs 1–5D Fast ${fast ? `${fast.verdict} (${formatSigned(fast.score, 0)})` : "N/A"}`,
      `Top Drivers: ${topDrivers.join(" | ") || "—"}`,
      `Exact Shapley R²: ${asset.active_drivers_now ? `${asset.active_drivers_now.total_r2_pct.toFixed(1)}% total (${topShapley.join(", ")})` : "—"}`,
      gateNote
    ]
    return lines.join("\n")
  }

  const openModal = (nextMode: "plan" | "journal") => {
    const defaultBias: PlanBias =
      liveVerdict === "TAILWIND" ? "bullish" : liveVerdict === "HEADWIND" ? "bearish" : "neutral"
    const defaultDir: TradeDirection = liveVerdict === "HEADWIND" ? "short" : "long"
    setBias(defaultBias)
    setDirection(defaultDir)
    setNarrative(buildMacroNarrative())
    setKeyLevels(
      keyLevelsHint ||
        (asset.price_eod ? `EOD Close ${formatPrice(asset.price_eod.close)} · 52W Pos ${asset.price_eod.range_52w_pos_pct.toFixed(0)}%` : "")
    )
    setInvalidation(
      liveVerdict === "TAILWIND"
        ? isId
          ? "Batal jika skor 20D turun ke HEADWIND atau struktur swing low ditembus."
          : "Invalidated if 20D score flips to HEADWIND or swing low breaks."
        : isId
          ? "Batal jika skor 20D berbalik TAILWIND atau swing high ditembus."
          : "Invalidated if 20D score flips to TAILWIND or swing high breaks."
    )
    setExecutionTrigger(
      isId
        ? "Konfirmasi LTF setelah 1–5D Fast Bias searah dengan 20D PIT dan bebas rilis HIGH-Impact."
        : "LTF confirmation once 1–5D Fast Bias aligns with 20D PIT outside HIGH-impact release windows."
    )
    setFeedback(null)
    setMode(nextMode)
  }

  const planMutation = useMutation({
    mutationFn: crmApi.createPlan,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["crm", "plans"] })
      setFeedback({
        kind: "ok",
        msg: isId
          ? `Berhasil tersimpan ke ${periodType.toUpperCase()} Plan ΦARK CRM untuk ${asset.symbol}!`
          : `Saved to ΦARK CRM ${periodType.toUpperCase()} Plan for ${asset.symbol}!`
      })
    },
    onError: (err) => {
      setFeedback({
        kind: "err",
        msg: err instanceof Error ? err.message : isId ? "Gagal menyimpan plan." : "Failed to save plan."
      })
    }
  })

  const journalMutation = useMutation({
    mutationFn: crmApi.createTrade,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["crm", "journal"] })
      setFeedback({
        kind: "ok",
        msg: isId
          ? `Trade + konteks makro ${asset.symbol} tercatat di Jurnal ΦARK CRM!`
          : `Trade + macro context for ${asset.symbol} logged to ΦARK CRM Journal!`
      })
    },
    onError: (err) => {
      setFeedback({
        kind: "err",
        msg: err instanceof Error ? err.message : isId ? "Gagal mencatat trade." : "Failed to log trade."
      })
    }
  })

  const handleSubmit = () => {
    const assetClass = mapWatchGroupToAssetClass(asset.group)
    if (mode === "plan") {
      planMutation.mutate({
        periodType,
        assetClass,
        symbol: asset.symbol,
        bias,
        narrative: narrative.trim(),
        keyLevels: keyLevels.trim() || null,
        invalidation: invalidation.trim() || null,
        executionTrigger: executionTrigger.trim() || null
      })
    } else if (mode === "journal") {
      const tags = [
        "watch-bridge",
        liveVerdict.toLowerCase(),
        ...(quadrant ? [quadrant.toLowerCase().replace(/\s+/g, "-")] : [])
      ]
      journalMutation.mutate({
        assetClass,
        symbol: asset.symbol,
        direction,
        setupTags: tags,
        submitForReview,
        metadata: {
          market: "futures",
          bias: `${liveVerdict} (${formatSigned(liveScore, 0)}) · ${quadrant ?? "Macro"}`,
          narrative: narrative.trim(),
          confluence: keyLevels.trim() || undefined
        }
      })
    }
  }

  const isSubmitting = planMutation.isPending || journalMutation.isPending

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button variant="phi" size="xs" onClick={() => openModal("plan")} className="gap-1.5">
          <ClipboardText size={13} />
          <span>{isId ? "Simpan ke Weekly Plan" : "Save to Weekly Plan"}</span>
        </Button>
        <Button variant="outline" size="xs" onClick={() => openModal("journal")} className="gap-1.5">
          <Notebook size={13} />
          <span>{isId ? "Log Trade + Konteks Makro" : "Log Trade + Macro Context"}</span>
        </Button>
      </div>

      <Dialog open={mode !== null} onOpenChange={(open) => !open && setMode(null)}>
        <DialogContent className="max-h-[88vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <Badge variant="phi">ΦARK CRM BRIDGE</Badge>
              <Badge variant="outline">{asset.symbol}</Badge>
            </div>
            <DialogTitle className="mt-1">
              {mode === "plan"
                ? isId
                  ? `Simpan ke Trading Plan (${asset.symbol})`
                  : `Save to Trading Plan (${asset.symbol})`
                : isId
                  ? `Log Trade + Konteks Makro (${asset.symbol})`
                  : `Log Trade + Macro Context (${asset.symbol})`}
            </DialogTitle>
            <DialogDescription>
              {isId
                ? "Tinjau narasi makro otomatis sebelum mengirim ke akun ΦARK CRM Anda."
                : "Review the auto-filled macro snapshot before submitting to your ΦARK CRM account."}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-3 space-y-3 text-xs">
            {mode === "plan" ? (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Periode Plan" : "Plan Period"}
                  </label>
                  <select
                    value={periodType}
                    onChange={(e) => setPeriodType(e.target.value as PlanPeriodType)}
                    className="h-8 w-full rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
                  >
                    <option value="weekly">Weekly Plan</option>
                    <option value="daily">Daily Plan</option>
                    <option value="monthly">Monthly Plan</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    Bias
                  </label>
                  <select
                    value={bias}
                    onChange={(e) => setBias(e.target.value as PlanBias)}
                    className="h-8 w-full rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
                  >
                    <option value="bullish">Bullish</option>
                    <option value="neutral">Neutral</option>
                    <option value="bearish">Bearish</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Arah Posisi" : "Direction"}
                  </label>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as TradeDirection)}
                    className="h-8 w-full rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
                  >
                    <option value="long">LONG</option>
                    <option value="short">SHORT</option>
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <input
                      type="checkbox"
                      checked={submitForReview}
                      onChange={(e) => setSubmitForReview(e.target.checked)}
                      className="accent-[var(--accent-phi)]"
                    />
                    <span>{isId ? "Kirim untuk Review Mentor" : "Submit for Mentor Review"}</span>
                  </label>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? "Narasi & Konteks Makro (Otomatis)" : "Macro Narrative & Snapshot (Auto-Filled)"}
              </label>
              <textarea
                rows={6}
                value={narrative}
                onChange={(e) => setNarrative(e.target.value)}
                className="w-full rounded-[5px] border border-border bg-secondary/50 p-2.5 font-mono-num text-[11px] leading-relaxed text-foreground outline-none focus:border-[var(--accent-phi)]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {mode === "plan"
                  ? isId
                    ? "Level Kunci (SMA / CME Walls)"
                    : "Key Levels (SMA / CME Walls)"
                  : isId
                    ? "Confluence & Level Kunci"
                    : "Confluence & Key Levels"}
              </label>
              <input
                type="text"
                value={keyLevels}
                onChange={(e) => setKeyLevels(e.target.value)}
                className="h-8 w-full rounded-[4px] border border-border bg-secondary/50 px-2.5 text-xs text-foreground outline-none focus:border-[var(--accent-phi)]"
              />
            </div>

            {mode === "plan" && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    Invalidation
                  </label>
                  <input
                    type="text"
                    value={invalidation}
                    onChange={(e) => setInvalidation(e.target.value)}
                    className="h-8 w-full rounded-[4px] border border-border bg-secondary/50 px-2.5 text-xs text-foreground outline-none focus:border-[var(--accent-phi)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                    Execution Trigger
                  </label>
                  <input
                    type="text"
                    value={executionTrigger}
                    onChange={(e) => setExecutionTrigger(e.target.value)}
                    className="h-8 w-full rounded-[4px] border border-border bg-secondary/50 px-2.5 text-xs text-foreground outline-none focus:border-[var(--accent-phi)]"
                  />
                </div>
              </div>
            )}

            {feedback && (
              <div
                className={cn(
                  "flex items-center justify-between gap-2 rounded-[5px] border px-3 py-2 text-xs",
                  feedback.kind === "ok"
                    ? "border-[var(--semantic-profit)]/45 bg-[var(--semantic-profit-soft)]/50 text-[var(--semantic-profit)]"
                    : "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/50 text-[var(--semantic-loss)]"
                )}
              >
                <span>{feedback.msg}</span>
                {feedback.kind === "ok" && (
                  <a
                    href="https://ark.srikresna.tech"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 underline"
                  >
                    <span>CRM</span>
                    <ArrowSquareOut size={11} />
                  </a>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button variant="outline" size="xs" onClick={() => setMode(null)}>
                {isId ? "Tutup" : "Close"}
              </Button>
              <Button
                variant="phi"
                size="xs"
                disabled={isSubmitting || narrative.trim().length < 5}
                onClick={handleSubmit}
              >
                {isSubmitting
                  ? isId
                    ? "Mengirim..."
                    : "Submitting..."
                  : mode === "plan"
                    ? isId
                      ? "Kirim ke ΦARK Plan"
                      : "Save to ΦARK Plan"
                    : isId
                      ? "Catat ke Jurnal ΦARK"
                      : "Log to ΦARK Journal"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
