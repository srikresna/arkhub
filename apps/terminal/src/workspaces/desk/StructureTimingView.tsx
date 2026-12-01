import { useMemo } from "react"
import { Clock, Compass, GitBranch } from "@phosphor-icons/react"
import { formatPrice } from "@/lib/format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { asNumber, asRecord, asString, trendTone, unwrapLevelsRoot, type JsonMap } from "./deskHelpers"

interface StructureTimingViewProps {
  readonly symbol: string
  readonly levelsData: JsonMap | null
  readonly asOfUtc: string | null | undefined
  readonly currentOffset: number
  readonly isId: boolean
}

export function StructureTimingView({
  symbol,
  levelsData,
  asOfUtc,
  currentOffset,
  isId
}: StructureTimingViewProps) {
  const shift = (n: number | null): number | null =>
    n !== null ? Number((n + currentOffset).toFixed(4)) : null

  const { auction } = useMemo(() => unwrapLevelsRoot(levelsData), [levelsData])

  const mtfRows = useMemo(() => {
    const mtf = asRecord(auction.multi_timeframe_market_structure) ?? {}
    return [
      ["m15_structure", "M15 · Execution"],
      ["h1_structure", "H1 · Intraday"],
      ["h4_structure", "H4 · Swing"],
      ["daily_structure", "1D · HTF Bias"]
    ].map(([k, label]) => {
      const s = asRecord(mtf[k])
      const recent = Array.isArray(s?.recent_points) ? s.recent_points.slice(-4) : []
      return {
        key: k,
        label,
        trend: asString(s?.trend) ?? "CONSOLIDATION",
        latestPoint: asString(s?.latest_point) ?? "—",
        recent
      }
    })
  }, [auction])

  const acceptanceRows = useMemo(() => {
    const acc = asRecord(auction.multi_horizon_time_acceptance) ?? {}
    return [
      ["prior_day_value_acceptance", isId ? "Nilai Kemarin (Prior Day)" : "Prior Day Value"],
      ["london_desk_value_acceptance", isId ? "Meja London (London Desk)" : "London Desk Value"],
      ["midweek_72h_value_acceptance", isId ? "Tengah Pekan (72H)" : "Midweek 72H"],
      ["weekly_value_acceptance", isId ? "Mingguan (Weekly)" : "Weekly Value"]
    ].map(([k, label]) => ({
      key: k,
      label,
      status: asString(acc[k]) ?? "AWAITING_BARS"
    }))
  }, [auction, isId])

  const openTypes = useMemo(() => {
    const ot = asRecord(auction.multi_horizon_open_types) ?? {}
    return [
      ["sub_quarter_90m_open_type", "90m Sub-Q"],
      ["daily_globex_open_type", "Daily Globex"],
      ["london_open_type", "London Open"],
      ["us_cash_open_type", "US Cash Open"],
      ["weekly_open_type", "Weekly Open"],
      ["monthly_open_type", "Monthly Open"]
    ].map(([k, label]) => ({
      key: k,
      label,
      value: asString(ot[k]) ?? "—"
    }))
  }, [auction])

  const initialBalances = useMemo(() => {
    const ib = asRecord(auction.multi_desk_initial_balance) ?? {}
    return [
      ["asia_open_ib", "Asia Open IB"],
      ["frankfurt_open_ib", "Frankfurt IB"],
      ["london_open_ib", "London IB"],
      ["us_cash_open_ib", "US Cash IB"],
      ["sub_quarter_90m_micro_ib", "90m Micro-IB"],
      ["weekly_initial_balance_monday", "Monday Weekly IB"]
    ].map(([k, label]) => {
      const row = asRecord(ib[k])
      return {
        key: k,
        label,
        high: shift(asNumber(row?.ib_high)),
        low: shift(asNumber(row?.ib_low)),
        range: asNumber(row?.ib_range),
        status: asString(row?.status) ?? asString(row?.ib_state) ?? "AWAITING"
      }
    })
  }, [auction, currentOffset])

  const qt = asRecord(auction.quarterly_theory) ?? {}
  const dailyQuarters = asRecord(qt.all_daily_quarters) ?? {}
  const subQuarters = Array.isArray(qt.active_quarter_all_sub_quarters_90m)
    ? qt.active_quarter_all_sub_quarters_90m
    : []
  const microCycles = Array.isArray(qt.active_sub_quarter_all_micros_22m)
    ? qt.active_sub_quarter_all_micros_22m
    : []
  const weeklyDays = asRecord(qt.weekly_days_profile) ?? {}

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? `Struktur Pasar Multi-Timeframe · ${symbol}` : `Multi-Timeframe Market Structure · ${symbol}`}
            stage="LOCAL"
            asOfUtc={asOfUtc}
            beginnerSummary={
              isId
                ? "Menyelaraskan tren struktur HH/HL (naik) vs LH/LL (turun) dari M15 hingga Daily. Setup probabilitas tertinggi muncul saat timeframe kecil searah dengan H4 dan Daily."
                : "Aligns structural pivots (HH/HL vs LH/LL) from M15 execution up to Daily bias."
            }
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {mtfRows.map((row) => (
                <div key={row.key} className="rounded-[4px] border border-border bg-secondary p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <GitBranch size={13} className="text-[var(--accent-phi)]" />
                      {row.label}
                    </span>
                    <Badge variant={trendTone(row.trend)}>{row.trend}</Badge>
                  </div>
                  <div className="font-mono-num mt-2 text-[11px] text-[var(--ink-secondary)]">
                    {isId ? "Pivot Terbaru: " : "Latest Pivot: "}
                    <strong className="text-foreground">{row.latestPoint}</strong>
                  </div>
                  {row.recent.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {row.recent.map((pt, idx) => {
                        const obj = asRecord(pt)
                        const tag = asString(obj?.type ?? obj?.label) ?? String(pt)
                        return (
                          <Badge key={idx} variant="outline">
                            {tag}
                          </Badge>
                        )
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </FunnelPanel>
        </div>

        <div className="lg:col-span-6">
          <FunnelPanel
            title={isId ? "Penerimaan Harga (Acceptance) & Open Type Multi-Horizon" : "Multi-Horizon Value Acceptance & Open Types"}
            stage="LOCAL"
            beginnerSummary={
              isId
                ? "Acceptance mengecek apakah harga betah bertahan di luar Value Area (breakout valid) atau kembali masuk ke area wajar (fakeout / rotasi)."
                : "Tracks whether price is accepted outside prior Value Areas (true expansion) or rejected back inside value."
            }
          >
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {acceptanceRows.map((a) => (
                  <div
                    key={a.key}
                    className="flex items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary px-2.5 py-2"
                  >
                    <span className="text-[var(--ink-secondary)]">{a.label}</span>
                    <Badge variant={trendTone(a.status)}>{a.status}</Badge>
                  </div>
                ))}
              </div>

              <div>
                <div className="font-mono-num mb-1.5 text-[10px] text-[var(--ink-muted)] uppercase">
                  Open Types
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {openTypes.map((o) => (
                    <div key={o.key} className="rounded-[4px] border border-border bg-secondary/70 p-2">
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">{o.label}</div>
                      <div className="font-mono-num mt-0.5 truncate text-[11px] font-medium" title={o.value}>
                        {o.value.replaceAll("_", " ")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </FunnelPanel>
        </div>
      </div>

      <FunnelPanel
        title={isId ? "Siklus Waktu Quarterly Theory (Daily · 90m · 22.5m · Mingguan)" : "Quarterly Theory Cycle Map (Daily · 90m · 22.5m · Weekly)"}
        stage="LOCAL"
        beginnerSummary={
          isId
            ? "Quarterly Theory membagi sesi menjadi 4 fase: Q1 Akumulasi, Q2 Manipulasi (sweep likuiditas), Q3 Distribusi (tren utama), Q4 Reversal/Lanjutan. Cocok untuk menyaring waktu entry terbaik."
            : "Breaks trading time into 4 phases: Q1 Accumulation, Q2 Manipulation, Q3 Distribution, Q4 Continuation/Reversal."
        }
        headerRight={
          <div className="flex items-center gap-1.5">
            {asString(qt.active_quarter) && <Badge variant="phi">{asString(qt.active_quarter)}</Badge>}
            {asString(qt.active_90m_sub_quarter) && (
              <Badge variant="secondary">{asString(qt.active_90m_sub_quarter)}</Badge>
            )}
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="font-mono-num flex items-center gap-1.5 text-[10px] text-[var(--ink-muted)] uppercase">
                <Clock size={12} className="text-[var(--accent-phi)]" />
                Active 90m Sub-Quarter
              </div>
              <div className="font-mono-num mt-1 font-semibold text-foreground">
                {asString(qt.active_90m_sub_quarter) ?? "—"}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {asString(qt.sub_quarter_role) ?? "—"}
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="font-mono-num flex items-center gap-1.5 text-[10px] text-[var(--ink-muted)] uppercase">
                <Compass size={12} className="text-[var(--accent-phi)]" />
                Active 22.5m Micro-Cycle
              </div>
              <div className="font-mono-num mt-1 font-semibold text-foreground">
                {asString(qt.active_22m_micro_cycle) ?? "—"}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {asString(qt.micro_cycle_role) ?? "—"}
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary p-2.5">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                Macro Calendar Cycle
              </div>
              <div className="font-mono-num mt-1 font-semibold text-foreground">
                {asString(qt.weekly_quarter) ?? "—"} · {asString(qt.monthly_quarter) ?? "—"}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)]">
                {asString(qt.yearly_cycle) ?? "—"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <div>
              <div className="font-mono-num mb-1.5 text-[10px] text-[var(--ink-muted)] uppercase">
                Daily Quarters (6H)
              </div>
              <div className="space-y-1.5">
                {["Q1_ASIA", "Q2_LONDON", "Q3_NY_AM", "Q4_NY_PM"].map((qKey) => {
                  const qObj = asRecord(dailyQuarters[qKey])
                  const active = asString(qt.active_quarter)?.includes(qKey.slice(0, 2))
                  return (
                    <div
                      key={qKey}
                      className="flex items-center justify-between rounded-[4px] border border-border bg-secondary px-2.5 py-1.5"
                    >
                      <span className="font-mono-num font-semibold text-foreground">
                        {qKey.replace("_", " ")}
                      </span>
                      {qObj ? (
                        <span className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
                          POC {formatPrice(shift(asNumber(qObj.poc)))}
                        </span>
                      ) : (
                        <Badge variant={active ? "phi" : "outline"}>
                          {String(dailyQuarters[qKey] ?? "Upcoming")}
                        </Badge>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <div>
              <div className="font-mono-num mb-1.5 text-[10px] text-[var(--ink-muted)] uppercase">
                90m Sub-Quarters (Active 6H)
              </div>
              <div className="space-y-1.5">
                {subQuarters.map((sq, idx) => {
                  const row = asRecord(sq)
                  const st = asString(row?.status) ?? "UPCOMING"
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-[4px] border border-border bg-secondary px-2.5 py-1.5"
                    >
                      <span className="font-mono-num font-semibold">
                        {asString(row?.sub_quarter) ?? `Sub-${idx + 1}`}
                      </span>
                      <div className="flex items-center gap-2">
                        {asNumber(row?.poc) !== null && (
                          <span className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
                            POC {formatPrice(shift(asNumber(row?.poc)))}
                          </span>
                        )}
                        <Badge variant={st === "ACTIVE" ? "phi" : st === "COMPLETED" ? "profit" : "outline"}>
                          {st}
                        </Badge>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div>
              <div className="font-mono-num mb-1.5 text-[10px] text-[var(--ink-muted)] uppercase">
                22.5m Micro-Cycles &amp; Weekly Days
              </div>
              <div className="space-y-1.5">
                {microCycles.map((mc, idx) => {
                  const row = asRecord(mc)
                  const st = asString(row?.status) ?? "UPCOMING"
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-[4px] border border-border bg-secondary px-2.5 py-1.5"
                    >
                      <span className="font-mono-num font-semibold">
                        {asString(row?.micro_cycle) ?? `Micro-${idx + 1}`}
                      </span>
                      <Badge variant={st === "ACTIVE" ? "phi" : st === "COMPLETED" ? "profit" : "outline"}>
                        {st}
                      </Badge>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {Object.keys(weeklyDays).length > 0 && (
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map((day) => {
                const d = asRecord(weeklyDays[day])
                const st = asString(d?.status) ?? "UPCOMING"
                return (
                  <div key={day} className="rounded-[4px] border border-border bg-secondary/70 p-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num text-[10px] font-semibold">{day.slice(0, 3)}</span>
                      <Badge variant={st === "ACTIVE_TODAY" ? "phi" : st === "COMPLETED" ? "secondary" : "outline"}>
                        {st === "ACTIVE_TODAY" ? "TODAY" : st.slice(0, 4)}
                      </Badge>
                    </div>
                    <div className="font-mono-num mt-1 text-[10px] text-[var(--ink-secondary)]">
                      H {formatPrice(shift(asNumber(d?.high)))} · L {formatPrice(shift(asNumber(d?.low)))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </FunnelPanel>

      <FunnelPanel
        title={isId ? "Multi-Desk Initial Balance (IB Asia · Frankfurt · London · US · 90m)" : "Multi-Desk Initial Balance Matrix"}
        stage="LOCAL"
        beginnerSummary={
          isId
            ? "Initial Balance (IB) adalah rentang 1 jam pertama pembukaan sesi. Breakout keluar dari IB disertai volume biasanya memicu ekspansi tren 1.5x–2x lebar IB."
            : "Initial Balance defines each desk's opening balance range; clean range extensions often project 1.5x–2x IB width."
        }
      >
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {initialBalances.map((ib) => (
            <div key={ib.key} className="rounded-[4px] border border-border bg-secondary p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">{ib.label}</span>
                <Badge variant={ib.status === "COMPLETED" ? "profit" : ib.status === "FORMING" ? "phi" : "outline"}>
                  {ib.status}
                </Badge>
              </div>
              <div className="font-mono-num mt-2 grid grid-cols-3 gap-1.5 text-[11px]">
                <div>
                  <div className="text-[10px] text-[var(--ink-muted)]">IBH</div>
                  <div className="font-semibold">{formatPrice(ib.high)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--ink-muted)]">IBL</div>
                  <div className="font-semibold">{formatPrice(ib.low)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--ink-muted)]">Range</div>
                  <div className="text-[var(--ink-secondary)]">{formatPrice(ib.range)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </FunnelPanel>
    </div>
  )
}
