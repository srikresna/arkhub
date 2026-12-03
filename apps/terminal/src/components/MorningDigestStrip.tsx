import { useState } from "react"
import {
  ArrowRight,
  BookOpen,
  CalendarBlank,
  CaretDown,
  CaretUp,
  Clock,
  Lightning,
  SunHorizon,
  TrendDown,
  TrendUp,
  WarningCircle
} from "@phosphor-icons/react"
import type { MorningDigestPayload } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

function severityVariant(severity: string): "loss" | "warn" | "secondary" {
  const upper = severity.toUpperCase()
  if (upper === "HIGH") return "loss"
  if (upper === "MEDIUM") return "warn"
  return "secondary"
}

function importanceVariant(importance: string | null | undefined): "loss" | "warn" | "outline" {
  const upper = (importance ?? "").toUpperCase()
  if (upper === "HIGH") return "loss"
  if (upper === "MEDIUM") return "warn"
  return "outline"
}

function liquidityVariant(status: string | null | undefined): "profit" | "loss" | "warn" | "secondary" {
  const upper = (status ?? "").toUpperCase()
  if (upper === "ACUTE_SCARCITY") return "loss"
  if (upper === "TIGHTENING") return "warn"
  if (upper === "WATCH") return "secondary"
  return "profit"
}

function jkVariant(regime: string | null | undefined): "profit" | "loss" | "warn" | "secondary" {
  const upper = (regime ?? "").toUpperCase()
  if (upper === "DOVISH_EASING" || upper === "GROWTH_UP") return "profit"
  if (upper === "MONETARY_HAWKISH" || upper === "INFLATION_SUPPLY") return "loss"
  if (upper === "RISK_OFF_FLIGHT") return "warn"
  return "secondary"
}

function formatEventNumber(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, "")
}

export function MorningDigestStrip({
  digest,
  isId,
  activeSymbol,
  onSelectAsset,
  openGlossary,
  defaultOpen = true
}: {
  readonly digest: MorningDigestPayload | null | undefined
  readonly isId: boolean
  readonly activeSymbol?: string
  readonly onSelectAsset: (symbol: string) => void
  readonly openGlossary: (key: string) => void
  readonly defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)

  if (!digest || !digest.ok) return null

  const summary = digest.summary
  const changes = digest.material_changes ?? []
  const aligned = digest.aligned_assets ?? []
  const divergent = digest.divergent_assets ?? []
  const events = digest.today_events_wib?.events ?? []
  const auctions = digest.today_events_wib?.upcoming_auctions ?? []
  const auctionsTotalB =
    digest.today_events_wib?.upcoming_auctions_total_b ?? summary?.upcoming_auctions_total_b ?? null

  return (
    <Card className="overflow-hidden border-[var(--accent-phi)]/35">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-[var(--accent-phi-soft)]/25 px-3.5 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <SunHorizon size={15} className="shrink-0 text-[var(--accent-phi)]" />
            <span className="font-mono-num text-[11px] font-semibold tracking-wider text-foreground uppercase">
              {isId ? "Ringkasan Pagi Hari · Apa yang Berubah Hari Ini?" : "Morning Digest · What Changed Today?"}
            </span>
            {digest.as_of_wib && (
              <Badge variant="outline" className="gap-1">
                <Clock size={10} />
                {digest.as_of_wib}
              </Badge>
            )}
            {summary?.dalio_quadrant && <Badge variant="phi">{summary.dalio_quadrant}</Badge>}
            {summary?.daily_liquidity_status && (
              <Badge variant={liquidityVariant(summary.daily_liquidity_status)}>
                {summary.daily_liquidity_status}
              </Badge>
            )}
            {summary?.jk_regime && summary.jk_regime !== "NEUTRAL" && summary.jk_regime !== "QUIET" && (
              <Badge variant={jkVariant(summary.jk_regime)}>{summary.jk_regime}</Badge>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
            {isId ? digest.headline_id : digest.headline_en}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => openGlossary("morning_digest")}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] border border-border bg-card/80 text-[var(--ink-muted)] transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
            aria-label={isId ? "Glosarium Ringkasan Pagi Hari" : "Morning Digest Glossary"}
          >
            <BookOpen size={13} />
          </button>
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="font-mono-num inline-flex h-7 cursor-pointer items-center gap-1 rounded-[4px] border border-border bg-card/80 px-2 text-[10px] font-semibold text-[var(--ink-secondary)] uppercase transition-colors hover:border-[var(--accent-phi)] hover:text-foreground"
            aria-expanded={open}
          >
            <span>{open ? (isId ? "Lipat" : "Fold") : isId ? "Buka" : "Expand"}</span>
            {open ? <CaretUp size={12} /> : <CaretDown size={12} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="grid grid-cols-1 gap-3 p-3.5 lg:grid-cols-3">
          <div className="min-w-0 space-y-2 rounded-[6px] border border-border bg-secondary/35 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <Lightning size={14} className="shrink-0 text-[var(--accent-phi)]" />
                <span className="font-mono-num truncate text-[10px] font-semibold tracking-wider text-foreground uppercase">
                  {isId ? "1 · Perubahan Material Sejak Kemarin" : "1 · Material Changes Since Yesterday"}
                </span>
              </div>
              <Badge variant={summary?.high_severity_count > 0 ? "loss" : "secondary"}>
                {changes.length}
              </Badge>
            </div>

            {changes.length === 0 ? (
              <div className="rounded-[4px] border border-dashed border-border px-2.5 py-3 text-[11px] text-[var(--ink-muted)]">
                {isId
                  ? "Tidak ada perubahan makro atau shock material yang melewati ambang batas sejak kemarin."
                  : "No material macro regime shifts or shocks exceeded thresholds since yesterday."}
              </div>
            ) : (
              <div className="space-y-1.5">
                {changes.slice(0, 5).map((item, idx) => (
                  <div
                    key={`${item.id}-${idx}`}
                    className="rounded-[4px] border border-border bg-card/85 px-2.5 py-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Badge variant={severityVariant(item.severity)}>{item.severity}</Badge>
                        <span className="truncate text-xs font-semibold text-foreground">
                          {isId ? item.title_id : item.title_en}
                        </span>
                      </div>
                      {item.metric && (
                        <span className="font-mono-num shrink-0 text-[10px] font-semibold text-[var(--accent-phi)]">
                          {item.metric}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[var(--ink-secondary)]">
                      {isId ? item.detail_id : item.detail_en}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-2 rounded-[6px] border border-border bg-secondary/35 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <TrendUp size={14} className="shrink-0 text-[var(--semantic-profit)]" />
                <span className="font-mono-num truncate text-[10px] font-semibold tracking-wider text-foreground uppercase">
                  {isId ? "2 · Aset Paling Searah (20D + 1–5D)" : "2 · Most Aligned Assets (20D + 1–5D)"}
                </span>
              </div>
              <Badge variant={aligned.length > 0 ? "profit" : "secondary"}>{aligned.length}</Badge>
            </div>

            {aligned.length === 0 ? (
              <div className="rounded-[4px] border border-dashed border-border px-2.5 py-3 text-[11px] text-[var(--ink-muted)]">
                {isId
                  ? "Belum ada aset dengan skor 20D dan bias cepat 1–5D yang searah kuat (≥ 15)."
                  : "No assets currently align strongly (≥ 15) across both 20D swing and 1–5D fast bias."}
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {aligned.slice(0, 6).map((item) => {
                  const bullish = item.direction === "BULLISH_ALIGNED"
                  const isActive = activeSymbol === item.symbol
                  return (
                    <button
                      key={item.symbol}
                      type="button"
                      onClick={() => onSelectAsset(item.symbol)}
                      className={cn(
                        "group flex min-w-0 flex-1 basis-[calc(50%-0.25rem)] cursor-pointer flex-col rounded-[4px] border px-2.5 py-2 text-left transition-colors",
                        isActive
                          ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/45"
                          : bullish
                            ? "border-[var(--semantic-profit)]/30 bg-card/85 hover:border-[var(--semantic-profit)]"
                            : "border-[var(--semantic-loss)]/30 bg-card/85 hover:border-[var(--semantic-loss)]"
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex min-w-0 items-center gap-1">
                          {bullish ? (
                            <TrendUp size={12} className="shrink-0 text-[var(--semantic-profit)]" />
                          ) : (
                            <TrendDown size={12} className="shrink-0 text-[var(--semantic-loss)]" />
                          )}
                          <span className="font-mono-num truncate text-xs font-semibold text-foreground">
                            {item.symbol}
                          </span>
                        </div>
                        <ArrowRight
                          size={11}
                          className="shrink-0 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-phi)]"
                        />
                      </div>
                      <div className="font-mono-num mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                        <span
                          style={{
                            color: bullish ? "var(--semantic-profit)" : "var(--semantic-loss)"
                          }}
                        >
                          20D {formatSigned(item.score_20d, 0)}
                        </span>
                        <span className="text-[var(--ink-muted)]">·</span>
                        <span
                          style={{
                            color: bullish ? "var(--semantic-profit)" : "var(--semantic-loss)"
                          }}
                        >
                          1–5D {formatSigned(item.score_1_5d, 0)}
                        </span>
                      </div>
                      {(item.top_driver_label || item.top_fast_trigger) && (
                        <div className="mt-0.5 truncate text-[10px] text-[var(--ink-muted)]">
                          {item.top_driver_label
                            ? `${item.top_driver_label}${typeof item.top_driver_share_pct === "number" ? ` (${item.top_driver_share_pct.toFixed(0)}%)` : ""}`
                            : item.top_fast_trigger}
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            )}

            {divergent.length > 0 && (
              <div className="rounded-[4px] border border-[var(--semantic-warn)]/30 bg-[var(--semantic-warn-soft)]/30 px-2.5 py-2">
                <div className="flex items-center gap-1 text-[10px] font-semibold text-[var(--semantic-warn)] uppercase">
                  <WarningCircle size={12} className="shrink-0" />
                  <span className="font-mono-num">
                    {isId ? "Divergen (20D vs 1–5D)" : "Divergent (20D vs 1–5D)"}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {divergent.slice(0, 4).map((item) => (
                    <button
                      key={item.symbol}
                      type="button"
                      onClick={() => onSelectAsset(item.symbol)}
                      className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-border bg-card/90 px-1.5 py-0.5 text-[10px] text-foreground transition-colors hover:border-[var(--accent-phi)]"
                    >
                      <span className="font-semibold">{item.symbol}</span>
                      <span className="text-[var(--ink-muted)]">
                        {formatSigned(item.score_20d, 0)}/{formatSigned(item.score_1_5d, 0)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-2 rounded-[6px] border border-border bg-secondary/35 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <CalendarBlank size={14} className="shrink-0 text-[var(--accent-phi)]" />
                <span className="font-mono-num truncate text-[10px] font-semibold tracking-wider text-foreground uppercase">
                  {isId ? "3 · Agenda Hari Ini (WIB)" : "3 · Today's Schedule (WIB)"}
                </span>
              </div>
              <Badge variant={events.length > 0 ? "phi" : "secondary"}>{events.length}</Badge>
            </div>

            {events.length === 0 ? (
              <div className="rounded-[4px] border border-dashed border-border px-2.5 py-2.5 text-[11px] text-[var(--ink-muted)]">
                {isId
                  ? "Tidak ada rilis ekonomi terjadwal dalam jendela 24 jam ke depan."
                  : "No scheduled economic releases within the next 24-hour window."}
              </div>
            ) : (
              <div className="space-y-1.5">
                {events.slice(0, 5).map((ev) => (
                  <div
                    key={ev.event_uid}
                    className="rounded-[4px] border border-border bg-card/85 px-2.5 py-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="font-mono-num shrink-0 text-[10px] font-semibold text-[var(--accent-phi)]">
                          {ev.time_wib}
                        </span>
                        <Badge variant={importanceVariant(ev.importance)}>
                          {ev.importance ?? "INFO"}
                        </Badge>
                      </div>
                      <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        {ev.country}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-xs font-medium text-foreground">
                      {ev.name}
                    </div>
                    {(ev.actual !== null || ev.consensus !== null || ev.previous !== null) && (
                      <div className="font-mono-num mt-0.5 flex flex-wrap gap-2 text-[10px] text-[var(--ink-muted)]">
                        {ev.actual !== null && (
                          <span className="text-foreground">Act {formatEventNumber(ev.actual)}</span>
                        )}
                        {ev.consensus !== null && (
                          <span>Cons {formatEventNumber(ev.consensus)}</span>
                        )}
                        {ev.previous !== null && <span>Prev {formatEventNumber(ev.previous)}</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-[4px] border border-border bg-card/70 px-2.5 py-2">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-secondary)] uppercase">
                  {isId ? "Lelang US Treasury (5 Hari Kerja)" : "US Treasury Auctions (5BD)"}
                </span>
                <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)]">
                  {typeof auctionsTotalB === "number" ? `$${auctionsTotalB.toFixed(1)}B` : "—"}
                </span>
              </div>
              {auctions.length === 0 ? (
                <div className="mt-1 text-[10px] text-[var(--ink-muted)]">
                  {isId
                    ? "Belum ada jadwal settlement lelang Treasury dalam 5 hari kerja."
                    : "No Treasury auction settlements scheduled in the next 5 business days."}
                </div>
              ) : (
                <div className="mt-1.5 space-y-1">
                  {auctions.slice(0, 4).map((auc, idx) => (
                    <div
                      key={`${auc.cusip ?? auc.issue_date ?? idx}-${idx}`}
                      className="font-mono-num flex items-center justify-between gap-2 text-[10px]"
                    >
                      <span className="truncate text-[var(--ink-secondary)]">
                        {(auc.issue_date ?? auc.auction_date ?? "—").slice(5)}{" "}
                        {auc.security_term ?? ""} {auc.security_type ?? ""}
                      </span>
                      <span className="shrink-0 font-semibold text-foreground">
                        {typeof auc.offering_amt_b === "number"
                          ? `$${auc.offering_amt_b.toFixed(1)}B`
                          : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}
