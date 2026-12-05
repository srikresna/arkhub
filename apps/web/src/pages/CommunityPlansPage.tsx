import { useMemo, useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Lock,
  Minus,
  PauseCircle,
  Plus,
  Users,
  XCircle
} from "lucide-react"
import {
  formatPeriodKeyLabel,
  getCurrentPeriodKey,
  type PlanBias,
  type PlanPeriodType,
  type PlanReviewOutcome
} from "@phark/shared"
import { api, type CommunityPlanItem } from "../lib/api"
import { useApp } from "../lib/context"
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  SegmentedTabs,
  Select,
  SkeletonRows
} from "../components/ui/Primitives"
import {
  BlurFade,
  MagicCard,
  MagicPageHeader,
  MagicStatCard,
  NumberTicker,
  ShimmerButton,
  ShineBorder
} from "../components/magic/MagicPrimitives"
import {
  PlanBeforeAfterGallery,
  PlanChartLightbox,
  extractSnapshotCharts,
  type PlanLightboxState
} from "../components/PlanBeforeAfterGallery"

function BiasBadge({ bias }: { bias: PlanBias }) {
  if (bias === "bullish") {
    return (
      <Badge tone="profit" className="gap-1">
        <ArrowUpRight className="h-3 w-3" />
        Bullish
      </Badge>
    )
  }
  if (bias === "bearish") {
    return (
      <Badge tone="loss" className="gap-1">
        <ArrowDownRight className="h-3 w-3" />
        Bearish
      </Badge>
    )
  }
  return (
    <Badge tone="neutral" className="gap-1">
      <Minus className="h-3 w-3" />
      Neutral
    </Badge>
  )
}

function OutcomeBadge({ outcome, isId }: { outcome: PlanReviewOutcome; isId: boolean }) {
  if (outcome === "valid") {
    return (
      <Badge tone="profit" className="gap-1">
        <CheckCircle2 className="h-3 w-3" />
        {isId ? "Valid" : "Valid"}
      </Badge>
    )
  }
  if (outcome === "invalidated") {
    return (
      <Badge tone="loss" className="gap-1">
        <XCircle className="h-3 w-3" />
        {isId ? "Invalidated" : "Invalidated"}
      </Badge>
    )
  }
  if (outcome === "no_trade") {
    return (
      <Badge tone="phi" className="gap-1">
        <PauseCircle className="h-3 w-3" />
        No Trade
      </Badge>
    )
  }
  return (
    <Badge tone="neutral" className="gap-1">
      <Clock className="h-3 w-3" />
      Pending
    </Badge>
  )
}

export function CommunityPlansPage() {
  const { locale } = useApp()
  const isId = locale === "id"

  const [periodType, setPeriodType] = useState<PlanPeriodType>("daily")
  const [periodKey, setPeriodKey] = useState<string>(() => getCurrentPeriodKey("daily"))
  const [activeTab, setActiveTab] = useState<"consensus" | "feed">("consensus")
  const [symbolFilter, setSymbolFilter] = useState("")
  const [biasFilter, setBiasFilter] = useState("")
  const [outcomeFilter, setOutcomeFilter] = useState("")
  const [inspectPlan, setInspectPlan] = useState<CommunityPlanItem | null>(null)
  const [lightboxState, setLightboxState] = useState<PlanLightboxState | null>(null)

  const communityQuery = useQuery({
    queryKey: ["plans", "community", periodType, periodKey, symbolFilter, biasFilter, outcomeFilter],
    queryFn: () =>
      api.plans.community({
        periodType,
        periodKey,
        symbol: symbolFilter || undefined,
        bias: biasFilter || undefined,
        outcome: outcomeFilter || undefined
      }),
    placeholderData: keepPreviousData
  })

  const handlePeriodTypeChange = (next: PlanPeriodType) => {
    setPeriodType(next)
    setPeriodKey(getCurrentPeriodKey(next))
    setSymbolFilter("")
  }

  const data = communityQuery.data

  const periodOptions = useMemo(() => {
    const currentKey = getCurrentPeriodKey(periodType)
    return (data?.availablePeriods ?? [periodKey]).map((pk) => ({
      value: pk,
      label: formatPeriodKeyLabel(periodType, pk, locale),
      badge: pk === currentKey ? (isId ? "Aktif" : "Live") : undefined
    }))
  }, [data?.availablePeriods, periodKey, periodType, locale, isId])

  const periodLabel = useMemo(
    () => formatPeriodKeyLabel(periodType, periodKey, locale),
    [periodType, periodKey, locale]
  )

  return (
    <div className="space-y-6">
      <BlurFade delay={0.02}>
        <MagicPageHeader
          eyebrow={isId ? "Collective Desk Intelligence" : "Collective Desk Intelligence"}
          title={isId ? "Plan Komunitas" : "Community Plans"}
          description={
            isId
              ? "Lihat konsensus bias komulatif per instrumen serta plan personal seluruh member ΦARK. Publikasikan plan milikmu terlebih dahulu untuk membuka periode aktif tanpa bias ikut-ikutan."
              : "Explore cumulative bias consensus per instrument and personal member plans across ΦARK. Publish your own plan first to unlock the active period bias-free."
          }
          actions={
            <Link to="/app/plans">
              <ShimmerButton type="button" size="sm">
                <Plus className="h-3.5 w-3.5" />
                {isId ? "Kelola Plan Saya" : "My Plans"}
              </ShimmerButton>
            </Link>
          }
        />
      </BlurFade>

      <BlurFade delay={0.06}>
        <MagicCard className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedTabs<PlanPeriodType>
              layoutId="comm-plans-period"
              value={periodType}
              onChange={handlePeriodTypeChange}
              ariaLabel="Community plan period type"
              options={[
                { value: "daily", label: "Daily" },
                { value: "weekly", label: "Weekly" },
                { value: "monthly", label: "Monthly" }
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-56">
                <Select
                  size="sm"
                  value={periodKey}
                  onChange={setPeriodKey}
                  options={periodOptions}
                />
              </div>
              {data?.unlocked ? (
                <SegmentedTabs<"consensus" | "feed">
                  layoutId="comm-plans-view"
                  compact
                  value={activeTab}
                  onChange={setActiveTab}
                  options={[
                    { value: "consensus", label: isId ? "Konsensus Komulatif" : "Consensus" },
                    { value: "feed", label: isId ? "Plan Personal Member" : "Member Feed" }
                  ]}
                />
              ) : null}
            </div>
          </div>
        </MagicCard>
      </BlurFade>

      {communityQuery.isLoading ? (
        <SkeletonRows rows={4} label="Loading community plans" />
      ) : communityQuery.isError ? (
        <ErrorState
          message={(communityQuery.error as Error).message}
          onRetry={() => communityQuery.refetch()}
          retryLabel={isId ? "Coba Lagi" : "Retry"}
        />
      ) : !data?.unlocked ? (
        <BlurFade delay={0.1}>
          <ShineBorder tone="phi" innerClassName="p-6 sm:p-10">
            <div className="mx-auto max-w-2xl text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]">
                <Lock className="h-5 w-5" />
              </div>
              <p className="font-mono-num mt-4 text-[11px] font-semibold tracking-[0.14em] text-[var(--accent-phi)] uppercase">
                Publish-to-Unlock · Anti-Herd Bias
              </p>
              <h2 className="phark-heading-sans mt-2 text-2xl font-semibold text-[var(--ink-primary)]">
                {isId
                  ? `Publikasikan ${periodType === "daily" ? "Daily" : periodType === "weekly" ? "Weekly" : "Monthly"} Plan-mu untuk Membuka Konsensus`
                  : `Publish Your ${periodType} Plan to Unlock Consensus`}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                {isId
                  ? "Agar analisismu tetap objektif dan tidak terpengaruh bias orang lain, buat minimal 1 Trading Plan untuk periode aktif ini. Setelah terbit, seluruh Konsensus Komulatif & Plan Personal Member langsung terbuka."
                  : "To keep your thesis independent and free from crowd bias, publish at least 1 Trading Plan for this active period. Once submitted, full Community Consensus and Member Plans unlock instantly."}
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  <p className="font-mono-num text-[10px] tracking-[0.1em] text-[var(--ink-muted)] uppercase">
                    {isId ? "Partisipan Aktif" : "Participants"}
                  </p>
                  <p className="mt-1 text-xl font-semibold text-[var(--ink-primary)]">
                    <NumberTicker value={data?.participantCount ?? 0} decimals={0} />
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  <p className="font-mono-num text-[10px] tracking-[0.1em] text-[var(--ink-muted)] uppercase">
                    {isId ? "Total Plan Terbit" : "Plans Published"}
                  </p>
                  <p className="mt-1 text-xl font-semibold text-[var(--ink-primary)]">
                    <NumberTicker value={data?.totalPlanCount ?? 0} decimals={0} />
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  <p className="font-mono-num text-[10px] tracking-[0.1em] text-[var(--ink-muted)] uppercase">
                    {isId ? "Instrumen Aktif" : "Active Symbols"}
                  </p>
                  <p className="mt-1 text-xl font-semibold text-[var(--ink-primary)]">
                    <NumberTicker value={data?.symbolCount ?? 0} decimals={0} />
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link to="/app/plans">
                  <ShimmerButton type="button" size="md">
                    <Plus className="h-4 w-4" />
                    {isId ? "Buat Plan Periode Ini" : "Create Plan Now"}
                  </ShimmerButton>
                </Link>
              </div>
              <p className="mt-4 text-xs text-[var(--ink-muted)]">
                {isId
                  ? "Catatan: Periode arsip (hari/minggu/bulan sebelumnya) tetap terbuka bebas untuk studi kasus."
                  : "Note: Past archived periods remain open anytime for post-session study."}
              </p>
            </div>
          </ShineBorder>
        </BlurFade>
      ) : (
        <>
          <BlurFade delay={0.1}>
            <div className="grid gap-4 sm:grid-cols-3">
              <MagicStatCard
                label={isId ? "Trader Berpartisipasi" : "Active Traders"}
                value={<NumberTicker value={data.participantCount} decimals={0} />}
                sublabel={periodLabel}
                icon={<Users className="h-4 w-4 text-[var(--accent-phi)]" />}
                tone="phi"
              />
              <MagicStatCard
                label={isId ? "Total Plan Dipublikasikan" : "Total Plans Published"}
                value={<NumberTicker value={data.totalPlanCount} decimals={0} />}
                sublabel={`${data.symbolCount} ${isId ? "instrumen dipetakan" : "instruments mapped"}`}
                icon={<BarChart3 className="h-4 w-4" />}
                tone="ink"
              />
              <MagicStatCard
                label={isId ? "Status Akses Periode" : "Period Access Status"}
                value={
                  <span className="text-lg text-[var(--semantic-profit)]">
                    {isId ? "Terbuka" : "Unlocked"}
                  </span>
                }
                sublabel={
                  data.isCurrentPeriod
                    ? isId
                      ? "Plan pribadimu sudah terpublikasi"
                      : "Your plan is published"
                    : isId
                      ? "Mode arsip historis"
                      : "Historical archive mode"
                }
                icon={<CheckCircle2 className="h-4 w-4 text-[var(--semantic-profit)]" />}
                tone="profit"
              />
            </div>
          </BlurFade>

          {activeTab === "consensus" ? (
            data.consensus.length === 0 ? (
              <EmptyState
                title={isId ? "Belum ada konsensus pada periode ini" : "No consensus for this period"}
                description={
                  isId
                    ? "Jadilah yang pertama mempublikasikan plan atau pilih periode lain di filter atas."
                    : "Be the first to publish a plan or select another period above."
                }
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {data.consensus.map((item, idx) => {
                  const dominant =
                    item.bullishPct >= item.bearishPct && item.bullishPct >= item.neutralPct
                      ? "profit"
                      : item.bearishPct >= item.bullishPct && item.bearishPct >= item.neutralPct
                        ? "loss"
                        : "ink"
                  return (
                    <BlurFade key={item.symbol} delay={0.12 + idx * 0.04}>
                      <MagicCard gradientTone={dominant} className="p-5 sm:p-6">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="phark-heading-sans text-xl font-semibold text-[var(--ink-primary)]">
                                {item.symbol}
                              </h3>
                              <Badge tone="neutral">{item.assetClass.toUpperCase()}</Badge>
                            </div>
                            <p className="mt-1 text-xs text-[var(--ink-muted)]">
                              {item.totalPlans} plan · {item.participantCount}{" "}
                              {isId ? "member" : "members"}
                            </p>
                          </div>
                          {item.historicalAccuracyPct !== null ? (
                            <Badge tone="phi" className="font-mono-num">
                              {isId ? "Akurasi Desk:" : "Desk Accuracy:"} {item.historicalAccuracyPct}%
                            </Badge>
                          ) : null}
                        </div>

                        <div className="mt-4">
                          <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                            {item.bullishPct > 0 ? (
                              <div
                                style={{ width: `${item.bullishPct}%` }}
                                className="bg-[var(--semantic-profit)] transition-all duration-300"
                              />
                            ) : null}
                            {item.neutralPct > 0 ? (
                              <div
                                style={{ width: `${item.neutralPct}%` }}
                                className="bg-[var(--ink-muted)]/50 transition-all duration-300"
                              />
                            ) : null}
                            {item.bearishPct > 0 ? (
                              <div
                                style={{ width: `${item.bearishPct}%` }}
                                className="bg-[var(--semantic-loss)] transition-all duration-300"
                              />
                            ) : null}
                          </div>

                          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                            <div className="rounded-lg border border-[var(--semantic-profit)]/30 bg-[var(--semantic-profit-soft)] p-2">
                              <p className="font-mono-num font-semibold text-[var(--semantic-profit)]">
                                {item.bullishPct}%
                              </p>
                              <p className="text-[11px] text-[var(--ink-secondary)]">
                                Bullish ({item.bullishCount})
                              </p>
                            </div>
                            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
                              <p className="font-mono-num font-semibold text-[var(--ink-primary)]">
                                {item.neutralPct}%
                              </p>
                              <p className="text-[11px] text-[var(--ink-secondary)]">
                                Neutral ({item.neutralCount})
                              </p>
                            </div>
                            <div className="rounded-lg border border-[var(--semantic-loss)]/30 bg-[var(--semantic-loss-soft)] p-2">
                              <p className="font-mono-num font-semibold text-[var(--semantic-loss)]">
                                {item.bearishPct}%
                              </p>
                              <p className="text-[11px] text-[var(--ink-secondary)]">
                                Bearish ({item.bearishCount})
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                            <span>Valid: {item.validCount}</span>
                            <span>·</span>
                            <span>Invalid: {item.invalidatedCount}</span>
                            <span>·</span>
                            <span>No Trade: {item.noTradeCount}</span>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setSymbolFilter(item.symbol)
                              setActiveTab("feed")
                            }}
                          >
                            {isId ? "Lihat Plan Member" : "Inspect Member Plans"}
                          </Button>
                        </div>
                      </MagicCard>
                    </BlurFade>
                  )
                })}
              </div>
            )
          ) : (
            <div className="space-y-4">
              <MagicCard className="p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Input
                    value={symbolFilter}
                    onChange={(e) => setSymbolFilter(e.target.value)}
                    placeholder={isId ? "Filter simbol (mis. NQ1!)..." : "Filter symbol..."}
                    className="h-9 w-44 text-xs"
                  />
                  <div className="w-36">
                    <Select
                      size="sm"
                      value={biasFilter}
                      onChange={setBiasFilter}
                      options={[
                        { value: "", label: isId ? "Semua Bias" : "All Biases" },
                        { value: "bullish", label: "Bullish" },
                        { value: "bearish", label: "Bearish" },
                        { value: "neutral", label: "Neutral" }
                      ]}
                    />
                  </div>
                  <div className="w-40">
                    <Select
                      size="sm"
                      value={outcomeFilter}
                      onChange={setOutcomeFilter}
                      options={[
                        { value: "", label: isId ? "Semua Outcome" : "All Outcomes" },
                        { value: "valid", label: "Valid" },
                        { value: "no_trade", label: "No Trade" },
                        { value: "invalidated", label: "Invalidated" },
                        { value: "pending", label: "Pending" }
                      ]}
                    />
                  </div>
                  {(symbolFilter || biasFilter || outcomeFilter) ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSymbolFilter("")
                        setBiasFilter("")
                        setOutcomeFilter("")
                      }}
                    >
                      {isId ? "Reset Filter" : "Reset"}
                    </Button>
                  ) : null}
                </div>
              </MagicCard>

              {data.plans.length === 0 ? (
                <EmptyState
                  title={isId ? "Tidak ada plan yang cocok dengan filter" : "No plans match filters"}
                  description={
                    isId
                      ? "Coba ubah filter simbol, bias, atau outcome di atas."
                      : "Try adjusting the symbol, bias, or outcome filters above."
                  }
                />
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {data.plans.map((plan, idx) => (
                    <BlurFade key={plan.id} delay={0.08 + idx * 0.03}>
                      <MagicCard
                        gradientTone={
                          plan.reviewOutcome === "valid"
                            ? "profit"
                            : plan.reviewOutcome === "invalidated"
                              ? "loss"
                              : plan.reviewOutcome === "no_trade"
                                ? "phi"
                                : "ink"
                        }
                        className="p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                          <div>
                            <Link
                              to={`/app/profile/${plan.author.userId}`}
                              className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent-phi)]"
                            >
                              <span>φ {plan.author.handle}</span>
                              <Badge tone={plan.author.roleBadgeTone}>{plan.author.roleName}</Badge>
                              {plan.isMine ? (
                                <Badge tone="ink">{isId ? "Milikmu" : "You"}</Badge>
                              ) : null}
                            </Link>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                              <span className="font-mono-num">
                                Rank {plan.author.rankRoman} · {plan.author.rankName}
                              </span>
                              {plan.author.planAccuracyPct !== null ? (
                                <>
                                  <span>·</span>
                                  <span className="font-mono-num text-[var(--semantic-profit)]">
                                    {plan.author.planAccuracyPct}% {isId ? "akurasi" : "accuracy"}
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-num rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                              {plan.symbol}
                            </span>
                            <BiasBadge bias={plan.bias} />
                            <OutcomeBadge outcome={plan.reviewOutcome} isId={isId} />
                          </div>
                        </div>

                        <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-xs leading-relaxed text-[var(--ink-primary)]">
                          {plan.narrative}
                        </p>

                        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
                            <span className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                              Key Levels
                            </span>
                            <p className="mt-0.5 truncate text-[var(--ink-primary)]">
                              {plan.keyLevels || "—"}
                            </p>
                          </div>
                          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
                            <span className="font-mono-num text-[10px] text-[var(--accent-phi)] uppercase">
                              Trigger
                            </span>
                            <p className="mt-0.5 truncate text-[var(--ink-primary)]">
                              {plan.executionTrigger || "—"}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                          <div className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                            <Badge tone={plan.version > 1 ? "phi" : "neutral"} className="font-mono-num">
                              v{plan.version}
                            </Badge>
                            {plan.revisions.length > 0 ? (
                              <span>
                                {plan.revisions.length} {isId ? "revisi" : "revisions"}
                              </span>
                            ) : null}
                            {plan.charts.length + plan.afterCharts.length > 0 ? (
                              <span>
                                · {plan.charts.length + plan.afterCharts.length} chart
                              </span>
                            ) : null}
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="gap-1.5"
                            onClick={() => setInspectPlan(plan)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {isId ? "Detail & Changelog" : "Inspect"}
                          </Button>
                        </div>
                      </MagicCard>
                    </BlurFade>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(inspectPlan)}
        onClose={() => setInspectPlan(null)}
        title={
          inspectPlan
            ? `${inspectPlan.symbol} · φ ${inspectPlan.author.handle} (v${inspectPlan.version})`
            : ""
        }
        maxWidth="sm:max-w-2xl"
      >
        {inspectPlan ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral">{inspectPlan.assetClass.toUpperCase()}</Badge>
              <BiasBadge bias={inspectPlan.bias} />
              <OutcomeBadge outcome={inspectPlan.reviewOutcome} isId={isId} />
              <Link
                to={`/app/profile/${inspectPlan.author.userId}`}
                onClick={() => setInspectPlan(null)}
                className="ml-auto text-xs font-medium text-[var(--accent-phi)] hover:underline"
              >
                {isId ? "Lihat Profil Member →" : "View Member Profile →"}
              </Link>
            </div>

            <div>
              <p className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                {isId ? "Narasi Plan" : "Plan Narrative"}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-primary)]">
                {inspectPlan.narrative}
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Key Levels
                </p>
                <p className="mt-1 text-xs text-[var(--ink-primary)]">
                  {inspectPlan.keyLevels || "—"}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="font-mono-num text-[10px] text-[var(--semantic-loss)] uppercase">
                  Invalidation
                </p>
                <p className="mt-1 text-xs text-[var(--ink-primary)]">
                  {inspectPlan.invalidation || "—"}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <p className="font-mono-num text-[10px] text-[var(--accent-phi)] uppercase">
                  Trigger
                </p>
                <p className="mt-1 text-xs text-[var(--ink-primary)]">
                  {inspectPlan.executionTrigger || "—"}
                </p>
              </div>
            </div>

            {inspectPlan.charts.length > 0 ||
            inspectPlan.afterCharts.length > 0 ||
            inspectPlan.reviewOutcome !== "pending" ? (
              <PlanBeforeAfterGallery
                compact
                symbol={inspectPlan.symbol}
                beforeCharts={inspectPlan.charts}
                afterCharts={inspectPlan.afterCharts}
                isReviewed={inspectPlan.reviewOutcome !== "pending"}
                isId={isId}
                onOpenLightbox={setLightboxState}
              />
            ) : null}

            {inspectPlan.reviewOutcome !== "pending" ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <p className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                  {isId ? "Hasil After-Period Review" : "After-Period Review"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-primary)]">
                  {inspectPlan.reviewNotes || "—"}
                </p>
              </div>
            ) : null}

            {inspectPlan.revisions.length > 0 ? (
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                  <History className="h-3.5 w-3.5" />
                  Changelog Revisi ({inspectPlan.revisions.length})
                </p>
                <div className="space-y-2 border-l-2 border-[var(--accent-phi)]/40 pl-3.5">
                  {inspectPlan.revisions.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="phi" className="font-mono-num">
                          v{rev.version - 1} → v{rev.version}
                        </Badge>
                        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                          {new Date(rev.createdAt).toLocaleString(isId ? "id-ID" : "en-US", {
                            dateStyle: "short",
                            timeStyle: "short"
                          })}
                        </span>
                      </div>
                      <p className="mt-1.5 font-medium text-[var(--ink-primary)]">{rev.reason}</p>
                      {rev.previousBias !== rev.nextBias ? (
                        <p className="mt-0.5 font-mono-num text-[11px] text-[var(--ink-muted)]">
                          Bias: {rev.previousBias.toUpperCase()} → {rev.nextBias.toUpperCase()}
                        </p>
                      ) : null}
                      {(() => {
                        const snapCharts = extractSnapshotCharts(rev.snapshot)
                        if (snapCharts.length === 0) return null
                        return (
                          <div className="mt-2 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-2">
                            {snapCharts.map((c, cIdx) => (
                              <button
                                key={`csnap-${rev.id}-${cIdx}`}
                                type="button"
                                onClick={() =>
                                  setLightboxState({
                                    symbol: inspectPlan.symbol,
                                    beforeCharts: [],
                                    afterCharts: [],
                                    initialMode: "single",
                                    singleOverrideUrl: c.imageUrl,
                                    singleOverrideLabel: `CHART v${rev.version - 1}${snapCharts.length > 1 ? ` #${cIdx + 1}` : ""}`
                                  })
                                }
                                className="relative cursor-pointer overflow-hidden rounded-sm border border-[var(--border-subtle)]"
                              >
                                <img
                                  src={c.thumbUrl || c.imageUrl}
                                  alt={`${inspectPlan.symbol} v${rev.version - 1}`}
                                  loading="lazy"
                                  decoding="async"
                                  className="h-12 w-20 object-cover"
                                />
                                <span className="font-mono-num absolute top-0.5 left-0.5 rounded-sm bg-[var(--ink-primary)]/80 px-1 text-[8.5px] text-[var(--bg-canvas)]">
                                  v{rev.version - 1}
                                </span>
                              </button>
                            ))}
                          </div>
                        )
                      })()}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <PlanChartLightbox
        state={lightboxState}
        isId={isId}
        onClose={() => setLightboxState(null)}
      />
    </div>
  )
}
