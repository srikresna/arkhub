import { useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import {
  ArrowDownRight,
  ArrowUpRight,
  CaretLeft,
  CaretRight,
  ChartLineUp,
  CurrencyDollar,
  DownloadSimple,
  Images,
  MagnifyingGlass,
  Plus,
  Scales,
  ShareNetwork,
  Target
} from "@phosphor-icons/react"
import { formatAssetClassLabel } from "@phark/shared"
import { api, type TradeRecord } from "../lib/api"
import { useApp } from "../lib/context"
import {
  AnimatedCircularProgressBar,
  BlurFade,
  MagicCard,
  MagicPageHeader,
  MagicStatCard,
  NumberTicker,
  ShimmerButton
} from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FilterPillGroup,
  Input,
  SegmentedTabs,
  Select,
  SkeletonRows,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "../components/ui/Primitives"
import { cn } from "../lib/cn"

function exportTradesCsv(trades: TradeRecord[]) {
  const header = [
    "Date",
    "Symbol",
    "AssetClass",
    "Direction",
    "RMultiple",
    "NetPnL",
    "Bias",
    "Narrative",
    "Confluence",
    "ExecutionPsychology",
    "PostExecutionNotes",
    "ReviewStatus",
    "Charts"
  ]
  const escape = (val: unknown) => {
    const s = String(val ?? "")
    return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s
  }
  const rows = trades.map((t) => {
    const meta = t.metadata ?? {}
    return [
      t.openedAt,
      t.symbol,
      t.assetClass,
      t.direction,
      t.rMultiple ?? "",
      t.netPnl ?? "",
      meta.bias ?? "",
      meta.narrative ?? "",
      meta.confluence ?? "",
      meta.executionPsychology ?? "",
      meta.postExecutionNotes ?? "",
      t.reviewStatus,
      (t.timeframes ?? []).join("|")
    ]
      .map(escape)
      .join(",")
  })
  const csv = [header.join(","), ...rows].join("\r\n")
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `phark-journal-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export function JournalPage() {
  const { t, locale } = useApp()
  const navigate = useNavigate()
  const [tab, setTab] = useState<"ledger" | "analytics">("ledger")
  const [assetClass, setAssetClass] = useState<string>("")
  const [reviewStatus, setReviewStatus] = useState<string>("")
  const [search, setSearch] = useState("")
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })

  const ledgerQuery = useQuery({
    queryKey: ["journal", assetClass, reviewStatus, search],
    queryFn: () =>
      api.journal.list({
        assetClass: assetClass || undefined,
        reviewStatus: reviewStatus || undefined,
        q: search || undefined
      }),
    placeholderData: keepPreviousData
  })

  const analyticsQuery = useQuery({
    queryKey: ["journal", "analytics", assetClass],
    queryFn: () => api.journal.analytics(assetClass || undefined),
    placeholderData: keepPreviousData
  })

  const gamificationQuery = useQuery({
    queryKey: ["gamification", "me"],
    queryFn: () => api.gamification.me(),
    enabled: tab === "analytics"
  })

  const trades = ledgerQuery.data?.trades ?? []
  const analytics = analyticsQuery.data?.analytics
  const planStats = gamificationQuery.data?.gamification.stats

  const calendarCells = useMemo(() => {
    const year = calMonth.getFullYear()
    const month = calMonth.getMonth()
    const firstDay = new Date(year, month, 1)
    const startOffset = (firstDay.getDay() + 6) % 7
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const dayMap = new Map((analytics?.calendarDays ?? []).map((d) => [d.date, d]))

    const cells: {
      key: string
      dayNum: number | null
      stat: { tradeCount: number; netPnl: number; totalR: number } | null
    }[] = []

    for (let i = 0; i < startOffset; i++) {
      cells.push({ key: `pad-${i}`, dayNum: null, stat: null })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      cells.push({ key: iso, dayNum: d, stat: dayMap.get(iso) ?? null })
    }
    return cells
  }, [calMonth, analytics?.calendarDays])

  const monthLabel = calMonth.toLocaleDateString(locale === "id" ? "id-ID" : "en-US", {
    month: "long",
    year: "numeric"
  })

  return (
    <BlurFade className="space-y-6">
      <MagicPageHeader
        eyebrow="FUTURES TRADING LEDGER"
        title={t.journal.title}
        description={
          locale === "id"
            ? "Catatan eksekusi Forex, Commodities, Indices, dan Crypto Futures lengkap dengan HTF/MTF/LTF."
            : "Forex, Commodities, Indices, and Crypto Futures execution ledger with HTF/MTF/LTF charts."
        }
        actions={
          <>
            <SegmentedTabs
              layoutId="journal-view-tab"
              value={tab}
              onChange={setTab}
              options={[
                { value: "ledger", label: t.journal.ledgerTab },
                { value: "analytics", label: t.journal.analyticsTab }
              ]}
            />
            {trades.length > 0 ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => exportTradesCsv(trades)}
              >
                <DownloadSimple size={15} aria-hidden="true" />
                <span>CSV</span>
              </Button>
            ) : null}
            <Link to="/app/journal/new">
              <ShimmerButton>
                <Plus size={16} aria-hidden="true" />
                <span>{t.journal.logTrade}</span>
              </ShimmerButton>
            </Link>
          </>
        }
      />

      <MagicCard className="p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <FilterPillGroup
            layoutId="journal-asset-filter"
            value={assetClass}
            onChange={setAssetClass}
            options={[
              { value: "", label: t.journal.allAssets },
              { value: "forex", label: t.journal.forexAsset },
              { value: "commodities", label: t.journal.commoditiesAsset },
              { value: "indices", label: t.journal.indicesAsset },
              { value: "crypto", label: t.journal.cryptoAsset }
            ]}
          />

          {tab === "ledger" ? (
            <div className="ml-auto flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <Select
                size="sm"
                ariaLabel="Review status filter"
                value={reviewStatus}
                onChange={setReviewStatus}
                className="w-full sm:w-44"
                options={[
                  { value: "", label: t.journal.allStatus },
                  { value: "private", label: t.journal.statusPrivate },
                  { value: "submitted", label: t.journal.statusSubmitted },
                  { value: "reviewed", label: t.journal.statusReviewed }
                ]}
              />
              <Input
                aria-label="Search symbol or thesis"
                placeholder="NQ1!, XAUUSD, PO3..."
                prefix={<MagnifyingGlass size={14} aria-hidden="true" />}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 w-full sm:w-52"
              />
            </div>
          ) : null}
        </div>
      </MagicCard>

      {tab === "ledger" ? (
        ledgerQuery.isLoading ? (
          <SkeletonRows rows={5} label={t.common.loading} />
        ) : ledgerQuery.isError ? (
          <ErrorState
            message={t.common.errorGeneric}
            onRetry={() => ledgerQuery.refetch()}
            retryLabel={t.common.retry}
          />
        ) : trades.length === 0 ? (
          <EmptyState
            title={t.desk.emptyTradesTitle}
            description={t.desk.emptyTradesDesc}
            action={
              <Link to="/app/journal/new">
                <Button>{t.desk.logNewTrade}</Button>
              </Link>
            }
          />
        ) : (
          <MagicCard className="overflow-hidden p-0">
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-subtle)]/70">
                    <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Date</TableHead>
                    <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Symbol</TableHead>
                    <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Asset</TableHead>
                    <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Side</TableHead>
                    <TableHead className="px-4 py-3 text-right text-xs font-semibold text-[var(--ink-secondary)]">RR</TableHead>
                    <TableHead className="px-4 py-3 text-right text-xs font-semibold text-[var(--ink-secondary)]">Net P&L</TableHead>
                    <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Charts</TableHead>
                    <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Review</TableHead>
                    <TableHead className="px-4 py-3 text-right text-xs font-semibold text-[var(--ink-secondary)]">Share</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trades.map((trade) => (
                    <TableRow
                      key={trade.id}
                      onClick={() => navigate(`/app/journal/${trade.id}`)}
                      className="cursor-pointer border-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle)]/55"
                    >
                      <TableCell className="px-4 py-3.5 font-mono-num text-xs text-[var(--ink-muted)]">
                        {new Date(trade.openedAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <Link
                          to={`/app/journal/${trade.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono-num font-semibold text-[var(--ink-primary)] hover:underline"
                        >
                          {trade.symbol}
                        </Link>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-xs text-[var(--ink-secondary)]">
                        {formatAssetClassLabel(trade.assetClass, locale)}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <span
                          title={trade.direction.toUpperCase()}
                          className={cn(
                            "inline-flex h-7 w-7 items-center justify-center rounded-lg border",
                            trade.direction === "long"
                              ? "border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                              : "border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                          )}
                        >
                          {trade.direction === "long" ? (
                            <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
                          ) : (
                            <ArrowDownRight size={14} weight="bold" aria-hidden="true" />
                          )}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-right font-mono-num font-semibold">
                        {trade.rMultiple !== null ? (
                          <span
                            className={
                              trade.rMultiple >= 0
                                ? "text-[var(--semantic-profit)]"
                                : "text-[var(--semantic-loss)]"
                            }
                          >
                            {trade.rMultiple > 0 ? "+" : ""}
                            {trade.rMultiple.toFixed(2)}R
                          </span>
                        ) : (
                          <span className="text-[var(--ink-muted)]">-</span>
                        )}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-right font-mono-num text-xs font-medium">
                        {trade.netPnl !== null ? (
                          <span
                            className={
                              trade.netPnl >= 0
                                ? "text-[var(--semantic-profit)]"
                                : "text-[var(--semantic-loss)]"
                            }
                          >
                            {trade.netPnl > 0 ? "+" : ""}${trade.netPnl.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-[var(--ink-muted)]">-</span>
                        )}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <Images size={14} className="text-[var(--ink-muted)]" aria-hidden="true" />
                          {(trade.timeframes ?? []).length > 0 ? (
                            trade.timeframes!.slice(0, 3).map((tf, idx) => (
                              <span
                                key={`${tf}-${idx}`}
                                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono-num text-[10px]"
                              >
                                {tf}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-[var(--ink-muted)]">0</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <Badge
                          tone={
                            trade.reviewStatus === "reviewed"
                              ? "profit"
                              : trade.reviewStatus === "submitted"
                                ? "phi"
                                : "neutral"
                          }
                        >
                          {trade.reviewStatus}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className="px-4 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          to={`/app/journal/${trade.id}/share`}
                          aria-label={`Share ${trade.symbol} card`}
                          title={locale === "id" ? "Buka Studio Share" : "Open Share Studio"}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink-primary)] hover:text-[var(--ink-primary)]"
                        >
                          <ShareNetwork size={14} aria-hidden="true" />
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] md:hidden">
              {trades.map((trade) => (
                <Link
                  key={trade.id}
                  to={`/app/journal/${trade.id}`}
                  className="block p-4 hover:bg-[var(--bg-subtle)]/40"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-base font-semibold text-[var(--ink-primary)]">
                        {trade.symbol}
                      </span>
                      <Badge tone={trade.direction === "long" ? "profit" : "loss"}>
                        {trade.direction.toUpperCase()}
                      </Badge>
                    </div>
                    <span
                      className={cn(
                        "font-mono-num text-sm font-semibold",
                        (trade.rMultiple ?? 0) >= 0
                          ? "text-[var(--semantic-profit)]"
                          : "text-[var(--semantic-loss)]"
                      )}
                    >
                      {trade.rMultiple !== null
                        ? `${trade.rMultiple > 0 ? "+" : ""}${trade.rMultiple.toFixed(2)}R`
                        : "-"}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                    <span>
                      {formatAssetClassLabel(trade.assetClass, locale)} ·{" "}
                      {trade.netPnl !== null
                        ? `${trade.netPnl > 0 ? "+" : ""}$${trade.netPnl.toFixed(0)}`
                        : "0 P&L"}
                    </span>
                    <Badge tone={trade.reviewStatus === "reviewed" ? "profit" : "neutral"}>
                      {trade.reviewStatus}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          </MagicCard>
        )
      ) : analyticsQuery.isLoading ? (
        <SkeletonRows rows={4} label={t.common.loading} />
      ) : !analytics || analytics.totalTrades === 0 ? (
        <EmptyState
          title={t.desk.emptyTradesTitle}
          description={t.desk.emptyTradesDesc}
          action={
            <Link to="/app/journal/new">
              <Button>{t.desk.logNewTrade}</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MagicStatCard
              tone={analytics.totalR >= 0 ? "profit" : "loss"}
              icon={<ChartLineUp size={15} aria-hidden="true" />}
              label={t.desk.netR}
              value={
                <span
                  className={cn(
                    analytics.totalR >= 0
                      ? "text-[var(--semantic-profit)]"
                      : "text-[var(--semantic-loss)]"
                  )}
                >
                  <NumberTicker
                    value={analytics.totalR}
                    prefix={analytics.totalR > 0 ? "+" : ""}
                    suffix="R"
                  />
                </span>
              }
            />
            <MagicStatCard
              tone="phi"
              icon={<Target size={15} aria-hidden="true" />}
              label={t.desk.winrate}
              value={<NumberTicker value={analytics.winrate} decimals={1} suffix="%" />}
              trailing={
                <AnimatedCircularProgressBar
                  value={analytics.winrate}
                  max={100}
                  size={50}
                  strokeWidth={5}
                  tone="phi"
                  label={`${Math.round(analytics.winrate)}%`}
                />
              }
            />
            <MagicStatCard
              tone="ink"
              icon={<Scales size={15} aria-hidden="true" />}
              label="Profit Factor"
              value={
                <span className="font-mono-num">
                  {analytics.profitFactor === null ? "∞" : analytics.profitFactor.toFixed(2)}
                </span>
              }
            />
            <MagicStatCard
              tone={analytics.netPnl >= 0 ? "profit" : "loss"}
              icon={<CurrencyDollar size={15} aria-hidden="true" />}
              label="Net P&L"
              value={
                <span
                  className={cn(
                    analytics.netPnl >= 0
                      ? "text-[var(--semantic-profit)]"
                      : "text-[var(--semantic-loss)]"
                  )}
                >
                  <NumberTicker
                    value={analytics.netPnl}
                    prefix={analytics.netPnl > 0 ? "+$" : "$"}
                  />
                </span>
              }
            />
          </div>

          <MagicCard className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono-num text-[10px] font-semibold tracking-[0.14em] text-[var(--accent-phi)] uppercase">
                  PLAN ADHERENCE EDGE
                </p>
                <h2 className="phark-heading-sans mt-0.5 text-xl font-semibold text-[var(--ink-primary)]">
                  {locale === "id"
                    ? "Performa On-Plan vs Off-Plan"
                    : "On-Plan vs Off-Plan Performance"}
                </h2>
              </div>
              {planStats?.planAdherencePct !== null && planStats?.planAdherencePct !== undefined ? (
                <Badge tone="phi" className="font-mono-num">
                  {locale === "id" ? "Kepatuhan Plan:" : "Adherence:"} {planStats.planAdherencePct}%
                </Badge>
              ) : null}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)] p-4">
                <p className="font-mono-num text-[11px] font-semibold text-[var(--semantic-profit)] uppercase">
                  {locale === "id" ? "Sesuai Plan / Revisi Plan" : "On-Plan / Revised Plan"}
                </p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-mono-num text-2xl font-semibold text-[var(--semantic-profit)]">
                    {(planStats?.onPlanStats.totalR ?? 0) > 0 ? "+" : ""}
                    {(planStats?.onPlanStats.totalR ?? 0).toFixed(2)}R
                  </span>
                  <span className="font-mono-num text-xs text-[var(--ink-secondary)]">
                    {planStats?.onPlanStats.trades ?? 0} trades · WR{" "}
                    {planStats?.onPlanStats.winrate !== null &&
                    planStats?.onPlanStats.winrate !== undefined
                      ? `${planStats.onPlanStats.winrate}%`
                      : "—"}
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)] p-4">
                <p className="font-mono-num text-[11px] font-semibold text-[var(--semantic-loss)] uppercase">
                  {locale === "id" ? "Di Luar Plan / Tanpa Plan" : "Off-Plan / Unplanned"}
                </p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-mono-num text-2xl font-semibold text-[var(--semantic-loss)]">
                    {(planStats?.offPlanStats.totalR ?? 0) > 0 ? "+" : ""}
                    {(planStats?.offPlanStats.totalR ?? 0).toFixed(2)}R
                  </span>
                  <span className="font-mono-num text-xs text-[var(--ink-secondary)]">
                    {planStats?.offPlanStats.trades ?? 0} trades · WR{" "}
                    {planStats?.offPlanStats.winrate !== null &&
                    planStats?.offPlanStats.winrate !== undefined
                      ? `${planStats.offPlanStats.winrate}%`
                      : "—"}
                  </span>
                </div>
              </div>
            </div>
          </MagicCard>

          <MagicCard className="p-6">
            <h2 className="phark-heading-sans text-xl font-semibold text-[var(--ink-primary)]">
              {t.desk.equityCurveTitle}
            </h2>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.equityCurve}>
                  <defs>
                    <linearGradient id="journalEquityGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--ink-primary)" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="var(--ink-primary)" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: "var(--ink-muted)", fontSize: 11 }} />
                  <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 11 }} unit="R" />
                  <Tooltip
                    cursor={{ stroke: "var(--border-strong)", strokeDasharray: "3 3" }}
                    contentStyle={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "10px",
                      fontSize: "12px",
                      color: "var(--ink-primary)"
                    }}
                    labelStyle={{ color: "var(--ink-primary)", fontWeight: 600 }}
                    itemStyle={{ color: "var(--ink-primary)" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulativeR"
                    stroke="var(--ink-primary)"
                    strokeWidth={2}
                    fill="url(#journalEquityGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </MagicCard>

          <div className="grid gap-6 lg:grid-cols-12">
            <MagicCard className="p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="phark-heading-sans text-xl font-semibold text-[var(--ink-primary)]">
                  {t.journal.calendarTitle}
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setCalMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                  >
                    <CaretLeft size={14} aria-hidden="true" />
                  </button>
                  <span className="min-w-[130px] text-center font-mono-num text-xs font-medium">
                    {monthLabel}
                  </span>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() =>
                      setCalMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                  >
                    <CaretRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-[var(--ink-muted)]">
                {(locale === "id"
                  ? ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
                  : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
                ).map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="mt-1 grid grid-cols-7 gap-1.5">
                {calendarCells.map((cell) => {
                  if (cell.dayNum === null) {
                    return <div key={cell.key} className="h-16 rounded-lg" />
                  }
                  const s = cell.stat
                  return (
                    <div
                      key={cell.key}
                      className={cn(
                        "flex h-16 flex-col justify-between rounded-lg border p-1.5 text-left",
                        !s
                          ? "border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)]/50"
                          : s.totalR > 0
                            ? "border-[var(--semantic-profit)]/55 bg-[var(--semantic-profit-soft)]"
                            : s.totalR < 0
                              ? "border-[var(--semantic-loss)]/55 bg-[var(--semantic-loss-soft)]"
                              : "border-[var(--border-strong)] bg-[var(--bg-subtle)]"
                      )}
                    >
                      <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        {cell.dayNum}
                      </span>
                      {s ? (
                        <div>
                          <p
                            className={cn(
                              "font-mono-num text-[11px] leading-tight font-semibold",
                              s.totalR > 0
                                ? "text-[var(--semantic-profit)]"
                                : s.totalR < 0
                                  ? "text-[var(--semantic-loss)]"
                                  : "text-[var(--ink-primary)]"
                            )}
                          >
                            {s.totalR > 0 ? "+" : ""}
                            {s.totalR.toFixed(1)}R
                          </p>
                          <p className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                            {s.tradeCount}T
                          </p>
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            </MagicCard>

            <MagicCard className="p-6 lg:col-span-5">
              <h2 className="phark-heading-sans text-xl font-semibold text-[var(--ink-primary)]">
                {t.journal.assetBreakdownTitle}
              </h2>
              <div className="mt-4 divide-y divide-[var(--border-subtle)]">
                {analytics.assetBreakdown.map((row) => (
                  <div key={row.assetClass} className="flex items-center justify-between py-3.5 text-sm">
                    <div>
                      <p className="font-medium text-[var(--ink-primary)]">
                        {formatAssetClassLabel(row.assetClass, locale)}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {row.trades} trades · Winrate {row.winrate}%
                      </p>
                    </div>
                    <span
                      className={cn(
                        "font-mono-num font-semibold",
                        row.totalR >= 0
                          ? "text-[var(--semantic-profit)]"
                          : "text-[var(--semantic-loss)]"
                      )}
                    >
                      {row.totalR > 0 ? "+" : ""}
                      {row.totalR.toFixed(2)}R
                    </span>
                  </div>
                ))}
              </div>
            </MagicCard>
          </div>
        </div>
      )}
    </BlurFade>
  )
}
