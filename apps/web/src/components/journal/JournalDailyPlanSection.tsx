import { Link } from "react-router-dom"
import { CheckCircle, ClipboardText, Compass, Warning } from "@phosphor-icons/react"
import type { Locale, PlanAdherence } from "@phark/shared"
import type { TradingPlanRecord } from "../../lib/api"
import { cn } from "../../lib/cn"
import { Badge, Button, Card, CardHeader, Field, Input, Select } from "../ui/Primitives"

export type DailyPlanChoice = Pick<
  TradingPlanRecord,
  | "id"
  | "periodKey"
  | "symbol"
  | "assetClass"
  | "bias"
  | "version"
  | "reviewOutcome"
  | "narrative"
  | "keyLevels"
  | "invalidation"
  | "executionTrigger"
>

export interface JournalDailyPlanSectionProps {
  readonly locale: Locale
  readonly isLoading: boolean
  readonly activePlanMatch: DailyPlanChoice | null
  readonly recentDailyPlans: readonly DailyPlanChoice[]
  readonly dailyPlanId: string
  readonly planAdherence: PlanAdherence
  readonly planAdherenceNote: string
  readonly onSelectPlan: (val: string) => void
  readonly onChangeAdherence: (val: PlanAdherence) => void
  readonly onChangeAdherenceNote: (val: string) => void
}

export function JournalDailyPlanSection({
  locale,
  isLoading,
  activePlanMatch,
  recentDailyPlans,
  dailyPlanId,
  planAdherence,
  planAdherenceNote,
  onSelectPlan,
  onChangeAdherence,
  onChangeAdherenceNote
}: JournalDailyPlanSectionProps) {
  const hasDailyPlans = recentDailyPlans.length > 0
  const hasLinkedPlan = dailyPlanId.trim().length > 0
  const selectedPlan = recentDailyPlans.find((p) => p.id === dailyPlanId) ?? null

  return (
    <Card
      magic
      gradientTone={
        hasLinkedPlan && (planAdherence === "aligned" || planAdherence === "revised_plan")
          ? "profit"
          : hasLinkedPlan && planAdherence === "off_plan"
            ? "loss"
            : "phi"
      }
    >
      <CardHeader
        eyebrow="02 · DAILY PLAN CONFIRMATION"
        title={
          locale === "id"
            ? "Konfirmasi Kesesuaian Daily Plan"
            : "Daily Plan Adherence Check"
        }
        description={
          locale === "id"
            ? "Tautkan trade ini ke Daily Plan harianmu untuk mengukur performa On-Plan vs Off-Plan secara jujur."
            : "Link this trade to your Daily Plan to measure honest On-Plan vs Off-Plan performance."
        }
        action={
          <Link to="/app/plans">
            <Button type="button" variant="secondary" size="sm" className="gap-1.5">
              <Compass size={14} aria-hidden="true" />
              <span>{locale === "id" ? "Buka Trading Plan" : "Open Plans"}</span>
            </Button>
          </Link>
        }
      />

      <div className="mt-5 space-y-4">
        {isLoading && !hasLinkedPlan ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs text-[var(--ink-muted)]">
            {locale === "id" ? "Memuat daftar Daily Plan..." : "Loading your Daily Plans..."}
          </div>
        ) : !hasDailyPlans && !hasLinkedPlan ? (
          <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <ClipboardText size={15} className="text-[var(--ink-secondary)]" aria-hidden="true" />
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  {locale === "id"
                    ? "Belum ada Daily Plan yang tersedia"
                    : "No Daily Plan available yet"}
                </span>
                <Badge tone="neutral">
                  {locale === "id" ? "Otomatis: Tanpa Plan" : "Auto: No Plan"}
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {locale === "id"
                  ? "Penilaian kesesuaian plan baru aktif setelah kamu membuat dan menautkan Daily Plan. Trade ini otomatis dicatat sebagai Tanpa Plan."
                  : "Plan adherence checks only unlock after you create and link a Daily Plan. This trade will automatically be logged as No Plan."}
              </p>
            </div>
            <Link to="/app/plans" className="shrink-0">
              <Button type="button" variant="secondary" size="sm" className="gap-1.5">
                <Compass size={14} aria-hidden="true" />
                <span>{locale === "id" ? "Buat Daily Plan" : "Create Daily Plan"}</span>
              </Button>
            </Link>
          </div>
        ) : (
          <>
            <Field
              label={locale === "id" ? "Tautkan Daily Plan" : "Linked Daily Plan"}
              meta={
                activePlanMatch && activePlanMatch.id === dailyPlanId
                  ? locale === "id"
                    ? "Terdeteksi otomatis"
                    : "Auto-detected"
                  : undefined
              }
            >
              <Select
                value={dailyPlanId}
                onChange={onSelectPlan}
                options={[
                  {
                    value: "",
                    label:
                      locale === "id"
                        ? "Tidak ditautkan / Tanpa Daily Plan"
                        : "Unlinked / No Daily Plan"
                  },
                  ...(hasLinkedPlan && !selectedPlan
                    ? [
                        {
                          value: dailyPlanId,
                          label:
                            locale === "id"
                              ? "Daily Plan tertaut (arsip)"
                              : "Linked Daily Plan (archived)"
                        }
                      ]
                    : []),
                  ...recentDailyPlans.map((p) => ({
                    value: p.id,
                    label: `${p.periodKey} · ${p.symbol} · ${p.bias.toUpperCase()} (v${p.version})`
                  }))
                ]}
              />
            </Field>

            {selectedPlan ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="phi" className="font-mono-num">
                    {selectedPlan.symbol} · v{selectedPlan.version}
                  </Badge>
                  <Badge
                    tone={
                      selectedPlan.bias === "bullish"
                        ? "profit"
                        : selectedPlan.bias === "bearish"
                          ? "loss"
                          : "neutral"
                    }
                  >
                    {selectedPlan.bias.toUpperCase()}
                  </Badge>
                  <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                    {selectedPlan.periodKey}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 leading-relaxed text-[var(--ink-primary)]">
                  {selectedPlan.narrative}
                </p>
                {selectedPlan.executionTrigger ? (
                  <p className="mt-1.5 text-[11px] text-[var(--accent-phi)]">
                    Trigger: {selectedPlan.executionTrigger}
                  </p>
                ) : null}
              </div>
            ) : null}

            {hasLinkedPlan ? (
              <>
                <Field
                  label={
                    locale === "id"
                      ? "Apakah eksekusi ini sesuai Daily Plan?"
                      : "Did this trade follow your Daily Plan?"
                  }
                >
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {(
                      [
                        {
                          value: "aligned",
                          label: locale === "id" ? "Sesuai Plan Awal" : "Aligned With Plan",
                          sub: "+15 ΦP",
                          icon: CheckCircle,
                          activeClass:
                            "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                        },
                        {
                          value: "revised_plan",
                          label: locale === "id" ? "Sesuai Revisi Plan" : "Followed Revision",
                          sub: "+10 ΦP",
                          icon: Compass,
                          activeClass:
                            "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                        },
                        {
                          value: "off_plan",
                          label:
                            locale === "id"
                              ? "Di Luar Plan (Impulsif)"
                              : "Off-Plan / Impulsive",
                          sub: locale === "id" ? "Audit disiplin" : "Discipline audit",
                          icon: Warning,
                          activeClass:
                            "border-[var(--semantic-loss)] bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                        }
                      ] as const
                    ).map((opt) => {
                      const active = planAdherence === opt.value
                      const Icon = opt.icon
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onChangeAdherence(opt.value)}
                          className={cn(
                            "flex flex-col items-start rounded-xl border p-3 text-left transition-all",
                            active
                              ? opt.activeClass
                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                          )}
                        >
                          <div className="flex items-center gap-1.5">
                            <Icon size={14} aria-hidden="true" />
                            <span className="text-xs font-semibold">{opt.label}</span>
                          </div>
                          <span className="font-mono-num mt-1 text-[10px] opacity-80">
                            {opt.sub}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </Field>

                <Field
                  label={
                    locale === "id"
                      ? "Catatan Kesesuaian Plan (Opsional)"
                      : "Plan Adherence Note (Optional)"
                  }
                  htmlFor="plan-adherence-note"
                >
                  <Input
                    id="plan-adherence-note"
                    value={planAdherenceNote}
                    onChange={(e) => onChangeAdherenceNote(e.target.value)}
                    placeholder={
                      locale === "id"
                        ? "Contoh: Entry tepat setelah sweep London Low & M5 CISD sesuai plan v1..."
                        : "Example: Entered right after London Low sweep & M5 CISD per plan v1..."
                    }
                  />
                </Field>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs">
                <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
                  <ClipboardText size={14} className="shrink-0" aria-hidden="true" />
                  <span>
                    {locale === "id"
                      ? "Pilih Daily Plan di atas untuk menilai kesesuaian eksekusi. Tanpa tautan, trade dicatat sebagai Tanpa Plan."
                      : "Select a Daily Plan above to evaluate execution adherence. Without a linked plan, this trade is recorded as No Plan."}
                  </span>
                </div>
                <Badge tone="neutral">{locale === "id" ? "Tanpa Plan" : "No Plan"}</Badge>
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  )
}
