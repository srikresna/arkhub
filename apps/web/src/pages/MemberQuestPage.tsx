import { useCallback, useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import {
  ArrowRight,
  ChartBar,
  CheckCircle,
  Crosshair,
  Flame,
  Snowflake,
  Target,
  Trophy
} from "@phosphor-icons/react"
import { api } from "../lib/api"
import { questsApi, type QuestPublicSummaryItem } from "../lib/api/quests"
import { useApp } from "../lib/context"
import {
  BlurFade,
  MagicCard,
  MagicPageHeader
} from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SegmentedTabs,
  SkeletonRows
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import { QuestPlayWorkspace } from "../components/quest/QuestPlayWorkspace"
import { formatSignedR } from "../components/quest/questFlowState"
import { cn } from "../lib/cn"

const CHART_TICK_STYLE = { fill: "var(--ink-muted)", fontSize: 11 }
const CHART_TOOLTIP_CONTENT_STYLE = {
  background: "var(--bg-surface)",
  border: "1px solid var(--border-strong)",
  borderRadius: "10px",
  fontSize: "12px",
  color: "var(--ink-primary)"
}
const CHART_TOOLTIP_LABEL_STYLE = { color: "var(--ink-primary)", fontWeight: 600 }
const CHART_TOOLTIP_ITEM_STYLE = { color: "var(--ink-primary)" }

export function MemberQuestPage() {
  const { slug: routeSlug } = useParams<{ slug?: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { locale, theme, t } = useApp()
  const { notify } = useToast()
  const isId = locale === "id"

  const [activeTab, setActiveTab] = useState<"arena" | "calibration">("arena")

  const listQuery = useQuery({
    queryKey: ["quests-public", true],
    queryFn: () => questsApi.listPublic(),
    staleTime: 30_000
  })

  const calibrationQuery = useQuery({
    queryKey: ["quest-calibration"],
    queryFn: () => questsApi.getMyCalibration(),
    staleTime: 30_000
  })

  const playbooksQuery = useQuery({
    queryKey: ["playbooks"],
    queryFn: () => api.playbooks.list(),
    staleTime: 60_000
  })

  const playbookOptions = useMemo(
    () => (playbooksQuery.data?.playbooks ?? []).map((pb) => ({ id: pb.id, title: pb.name })),
    [playbooksQuery.data]
  )

  const selectableQuests = useMemo<QuestPublicSummaryItem[]>(() => {
    const data = listQuery.data
    if (!data) return []
    const items: QuestPublicSummaryItem[] = []
    if (data.daily) items.push(data.daily)
    items.push(...data.campaigns)
    items.push(...data.pastDailies.slice(0, 6))
    return items
  }, [listQuery.data])

  const resolvedSlug = useMemo(() => {
    if (routeSlug && routeSlug.trim()) return routeSlug.trim()
    return (
      listQuery.data?.daily?.slug ??
      listQuery.data?.campaigns[0]?.slug ??
      listQuery.data?.pastDailies[0]?.slug ??
      null
    )
  }, [routeSlug, listQuery.data])

  const handleSubmitted = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["gamification"] })
    queryClient.invalidateQueries({ queryKey: ["notifications"] })
    queryClient.invalidateQueries({ queryKey: ["quest-calibration"] })
    queryClient.invalidateQueries({ queryKey: ["quests-public"] })
  }, [queryClient])

  const questStats = calibrationQuery.data?.questStats ?? null

  const calibrationChartData = useMemo(
    () =>
      (calibrationQuery.data?.calibrationBins ?? []).map((bin) => ({
        bin: `${bin.label}%`,
        predicted: bin.avgPredictedPct !== null ? Number(bin.avgPredictedPct.toFixed(1)) : null,
        realized: bin.realizedHitPct !== null ? Number(bin.realizedHitPct.toFixed(1)) : null,
        count: bin.count
      })),
    [calibrationQuery.data]
  )

  const brierChartData = useMemo(
    () =>
      (calibrationQuery.data?.brierTrend ?? []).map((pt, idx) => ({
        index: `#${idx + 1}`,
        label: pt.title,
        brier: Number(pt.brierScore.toFixed(3)),
        rolling: Number(pt.rollingBrier.toFixed(3))
      })),
    [calibrationQuery.data]
  )

  return (
    <div className="space-y-6">
      <BlurFade>
        <MagicPageHeader
          eyebrow="ΦARK · DAILY CHART QUEST"
          title={isId ? "Daily Chart Quest & Kalibrasi" : "Daily Chart Quest & Calibration"}
          description={
            isId
              ? "Asah pembacaan MTF bebas bias setiap hari, jaga Quest Streak, dan ukur kalibrasi probabilitas Brier 30 hari."
              : "Sharpen unbiased MTF chart reading every day, maintain your Quest Streak, and track your 30-day Brier probability calibration."
          }
          actions={
            <SegmentedTabs
              layoutId="member-quest-tab"
              ariaLabel="Quest views"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: "arena", label: isId ? "Arena Quest" : "Play Arena" },
                { value: "calibration", label: isId ? "Kalibrasi & Streak" : "Calibration & Streak" }
              ]}
            />
          }
        />
      </BlurFade>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MagicCard className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>{isId ? "Quest Streak" : "Quest Streak"}</span>
            <Flame size={15} weight="fill" className="text-[var(--accent-phi)]" aria-hidden="true" />
          </div>
          <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
            {questStats ? `${questStats.questStreak}d` : "—"}
          </p>
          <p className="font-mono-num mt-0.5 text-[11px] text-[var(--ink-muted)]">
            {isId ? "Terpanjang" : "Longest"}: {questStats ? `${questStats.longestQuestStreak}d` : "—"}
          </p>
        </MagicCard>

        <MagicCard className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>{isId ? "Streak Freeze" : "Streak Freezes"}</span>
            <Snowflake size={15} weight="fill" className="text-[var(--accent-phi)]" aria-hidden="true" />
          </div>
          <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
            {questStats ? questStats.streakFreezesAvailable : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
            {isId ? "1 freeze tiap 7 hari beruntun" : "1 freeze earned per 7-day streak"}
          </p>
        </MagicCard>

        <MagicCard className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>{isId ? "Brier 20-Quest" : "Rolling 20 Brier"}</span>
            <Target size={15} className="text-[var(--accent-phi)]" aria-hidden="true" />
          </div>
          <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
            {questStats && questStats.rolling20Brier !== null
              ? questStats.rolling20Brier.toFixed(3)
              : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
            {isId ? "Makin kecil makin terkalibrasi" : "Lower is better calibrated"}
          </p>
        </MagicCard>

        <MagicCard className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>{isId ? "Quest Selesai" : "Completed"}</span>
            <Trophy size={15} className="text-[var(--accent-phi)]" aria-hidden="true" />
          </div>
          <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
            {questStats ? questStats.totalCompleted : "—"}
          </p>
          <p className="font-mono-num mt-0.5 text-[11px] text-[var(--ink-muted)]">
            {isId ? "Rata-rata Proses" : "Avg Process"}:{" "}
            {questStats && questStats.avgProcessScore !== null
              ? `${questStats.avgProcessScore.toFixed(1)}/50`
              : "—"}
          </p>
        </MagicCard>
      </div>

      {activeTab === "arena" ? (
        <div className="space-y-4">
          {selectableQuests.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              {selectableQuests.map((item) => {
                const isSelected = item.slug === resolvedSlug
                const isDailyToday = listQuery.data?.daily?.id === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(`/app/quest/${encodeURIComponent(item.slug)}`)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
                      isSelected
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    )}
                  >
                    <Crosshair size={13} aria-hidden="true" />
                    <span className="max-w-[190px] truncate">
                      {isDailyToday
                        ? isId
                          ? "Daily Hari Ini"
                          : "Today's Daily"
                        : item.title}
                    </span>
                    {item.userCompleted ? (
                      <CheckCircle
                        size={13}
                        weight="fill"
                        className="shrink-0 text-[var(--semantic-profit)]"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                )
              })}
            </div>
          ) : null}

          {!routeSlug && listQuery.isLoading ? (
            <SkeletonRows rows={5} label={t.common.loading} />
          ) : !routeSlug && listQuery.isError ? (
            <ErrorState
              message={t.common.errorGeneric}
              onRetry={() => listQuery.refetch()}
              retryLabel={t.common.retry}
            />
          ) : !resolvedSlug ? (
            <EmptyState
              title={isId ? "Belum Ada Chart Quest Aktif" : "No Active Chart Quest Yet"}
              description={
                isId
                  ? "Quest baru akan muncul di sini segera setelah dipublikasikan oleh tim mentor ΦARK."
                  : "New quests will appear here as soon as they are published by the ΦARK mentor team."
              }
            />
          ) : (
            <QuestPlayWorkspace
              slug={resolvedSlug}
              apiClient={questsApi}
              mode="default"
              sourceSurface="web_member"
              theme={theme}
              locale={locale}
              isAuthenticated
              questStreak={questStats?.questStreak ?? null}
              playbooks={playbookOptions}
              onSubmitted={handleSubmitted}
              onNotify={notify}
            />
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {calibrationQuery.isLoading ? (
            <SkeletonRows rows={5} label={t.common.loading} />
          ) : calibrationQuery.isError || !calibrationQuery.data ? (
            <ErrorState
              message={t.common.errorGeneric}
              onRetry={() => calibrationQuery.refetch()}
              retryLabel={t.common.retry}
            />
          ) : (
            <>
              <div className="grid gap-5 lg:grid-cols-2">
                <MagicCard className="p-5">
                  <div className="border-b border-[var(--border-subtle)] pb-3">
                    <p className="font-mono-num text-[11px] font-medium tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                      {isId ? "KALIBRASI 30 HARI" : "30-DAY CALIBRATION CURVE"}
                    </p>
                    <h2 className="phark-heading-sans mt-0.5 text-base font-semibold text-[var(--ink-primary)]">
                      {isId
                        ? "Prediksi Keyakinan vs Realisasi Hit %"
                        : "Predicted Confidence vs Realized Hit %"}
                    </h2>
                  </div>

                  {calibrationChartData.every((d) => d.count === 0) ? (
                    <p className="py-12 text-center text-xs text-[var(--ink-muted)]">
                      {isId
                        ? "Selesaikan beberapa quest terlebih dahulu untuk membangun kurva kalibrasimu."
                        : "Complete a few quests to populate your calibration curve."}
                    </p>
                  ) : (
                    <div className="mt-4 h-64 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <ComposedChart
                          data={calibrationChartData}
                          margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid
                            stroke="var(--border-subtle)"
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis dataKey="bin" tick={CHART_TICK_STYLE} />
                          <YAxis domain={[0, 100]} unit="%" tick={CHART_TICK_STYLE} width={46} />
                          <Tooltip
                            contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                            labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                            itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                          />
                          <Bar
                            dataKey="realized"
                            name={isId ? "Realisasi Hit %" : "Realized Hit %"}
                            fill="#C8A24A"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={44}
                          />
                          <Line
                            type="monotone"
                            dataKey="predicted"
                            name={isId ? "Rata-Rata Prediksi %" : "Avg Predicted %"}
                            stroke="var(--ink-primary)"
                            strokeWidth={2}
                            dot={{ r: 4, fill: "var(--ink-primary)" }}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </MagicCard>

                <MagicCard className="p-5">
                  <div className="border-b border-[var(--border-subtle)] pb-3">
                    <p className="font-mono-num text-[11px] font-medium tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                      {isId ? "TREN BRIER SCORE" : "ROLLING BRIER TREND"}
                    </p>
                    <h2 className="phark-heading-sans mt-0.5 text-base font-semibold text-[var(--ink-primary)]">
                      {isId
                        ? "Akurasi Probabilitas dari Waktu ke Waktu"
                        : "Probability Calibration Over Time"}
                    </h2>
                  </div>

                  {brierChartData.length === 0 ? (
                    <p className="py-12 text-center text-xs text-[var(--ink-muted)]">
                      {isId
                        ? "Belum ada data Brier score yang tercatat."
                        : "No Brier score history recorded yet."}
                    </p>
                  ) : (
                    <div className="mt-4 h-64 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <LineChart
                          data={brierChartData}
                          margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid
                            stroke="var(--border-subtle)"
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis dataKey="index" tick={CHART_TICK_STYLE} />
                          <YAxis domain={[0, 1]} tick={CHART_TICK_STYLE} width={44} />
                          <Tooltip
                            contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                            labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                            itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                          />
                          <Line
                            type="monotone"
                            dataKey="rolling"
                            name={isId ? "Rolling Brier" : "Rolling Brier"}
                            stroke="#C8A24A"
                            strokeWidth={2.5}
                            dot={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="brier"
                            name={isId ? "Brier Percobaan" : "Attempt Brier"}
                            stroke="var(--ink-muted)"
                            strokeWidth={1.5}
                            strokeDasharray="4 4"
                            dot={{ r: 3 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </MagicCard>
              </div>

              {calibrationQuery.data.perRegime.length > 0 ? (
                <MagicCard className="p-5">
                  <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
                    <ChartBar size={16} className="text-[var(--accent-phi)]" aria-hidden="true" />
                    <h2 className="phark-heading-sans text-base font-semibold text-[var(--ink-primary)]">
                      {isId ? "Performa per Rezim Pasar" : "Performance by Market Regime"}
                    </h2>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {calibrationQuery.data.perRegime.map((reg) => (
                      <div
                        key={reg.regimeTag}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--ink-primary)]">
                            {reg.regimeTag}
                          </span>
                          <Badge tone="neutral" className="font-mono-num">
                            {reg.count}x
                          </Badge>
                        </div>
                        <div className="font-mono-num mt-2.5 grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="block text-[10px] text-[var(--ink-muted)]">Hit %</span>
                            <span className="font-semibold text-[var(--ink-primary)]">
                              {reg.winRatePct}%
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-[var(--ink-muted)]">Avg R</span>
                            <span
                              className={cn(
                                "font-semibold",
                                reg.avgR > 0
                                  ? "text-[var(--semantic-profit)]"
                                  : reg.avgR < 0
                                    ? "text-[var(--semantic-loss)]"
                                    : "text-[var(--ink-primary)]"
                              )}
                            >
                              {formatSignedR(reg.avgR)}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-[var(--ink-muted)]">Score</span>
                            <span className="font-semibold text-[var(--accent-phi)]">
                              {reg.avgCompositeScore}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </MagicCard>
              ) : null}

              <MagicCard className="p-5">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <h2 className="phark-heading-sans text-base font-semibold text-[var(--ink-primary)]">
                    {isId ? "Riwayat Quest Terbaru" : "Recent Quest History"}
                  </h2>
                  <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                    {calibrationQuery.data.recentAttempts.length} {isId ? "percobaan" : "attempts"}
                  </span>
                </div>

                {calibrationQuery.data.recentAttempts.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[var(--ink-muted)]">
                    {isId
                      ? "Belum ada riwayat quest. Mulai Daily Quest pertamamu di tab Arena Quest."
                      : "No quest history yet. Play your first Daily Quest in the Play Arena tab."}
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                    <table className="w-full min-w-[620px] text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] text-[var(--ink-muted)]">
                        <tr>
                          <th className="px-3 py-2.5 font-medium">Quest</th>
                          <th className="px-3 py-2.5 font-medium">{isId ? "Simbol" : "Symbol"}</th>
                          <th className="px-3 py-2.5 font-medium">{isId ? "Aksi" : "Action"}</th>
                          <th className="px-3 py-2.5 font-medium">Sim R</th>
                          <th className="px-3 py-2.5 font-medium">{isId ? "Skor" : "Score"}</th>
                          <th className="px-3 py-2.5 font-medium">Brier</th>
                          <th className="px-3 py-2.5 font-medium text-right"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {calibrationQuery.data.recentAttempts.map((item) => (
                          <tr key={item.id} className="bg-[var(--bg-surface)]">
                            <td className="px-3 py-2.5">
                              <p className="font-medium text-[var(--ink-primary)]">{item.title}</p>
                              <p className="text-[11px] text-[var(--ink-muted)]">{item.regimeTag}</p>
                            </td>
                            <td className="font-mono-num px-3 py-2.5 font-semibold text-[var(--ink-primary)]">
                              {item.symbol}
                            </td>
                            <td className="px-3 py-2.5">
                              <Badge
                                tone={
                                  item.action === "long"
                                    ? "profit"
                                    : item.action === "short"
                                      ? "loss"
                                      : "phi"
                                }
                              >
                                {item.action.toUpperCase()}
                              </Badge>
                            </td>
                            <td
                              className={cn(
                                "font-mono-num px-3 py-2.5 font-semibold",
                                item.simulatedR > 0
                                  ? "text-[var(--semantic-profit)]"
                                  : item.simulatedR < 0
                                    ? "text-[var(--semantic-loss)]"
                                    : "text-[var(--ink-secondary)]"
                              )}
                            >
                              {formatSignedR(item.simulatedR)}
                            </td>
                            <td className="font-mono-num px-3 py-2.5 font-semibold text-[var(--ink-primary)]">
                              {item.compositeScore}/100
                            </td>
                            <td className="font-mono-num px-3 py-2.5 text-[var(--ink-muted)]">
                              {item.brierScore !== null ? item.brierScore.toFixed(3) : "—"}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <Button asChild size="sm" variant="ghost">
                                <Link
                                  to={`/app/quest/${encodeURIComponent(item.slug)}`}
                                  onClick={() => setActiveTab("arena")}
                                >
                                  <span>{isId ? "Buka" : "Open"}</span>
                                  <ArrowRight size={12} aria-hidden="true" />
                                </Link>
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </MagicCard>
            </>
          )}
        </div>
      )}
    </div>
  )
}
