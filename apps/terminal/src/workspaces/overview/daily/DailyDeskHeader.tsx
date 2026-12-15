import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  formatFixedNumber,
  formatRiskGateLabel,
  formatRiskGateReason,
  formatSignedNumber,
  riskGateVariant,
  type DeskFeedSummary,
  type DeskKillzoneSummary,
  type DeskRiskView,
  type DeskSizingSettings
} from "./deskModel"

export interface DailyDeskHeaderProps {
  readonly isId: boolean
  readonly now: Date
  readonly killzone: DeskKillzoneSummary
  readonly risk: DeskRiskView | null
  readonly riskUnavailableReason: string | null
  readonly feeds: DeskFeedSummary
  readonly sseDisconnected: boolean
  readonly feedStale: boolean
  readonly sizingSettings: DeskSizingSettings
  readonly equityFromJournal: boolean
  readonly onSizingChange: (field: "equityUsd" | "riskPct", raw: string) => void
}

export function DailyDeskHeader({
  isId,
  now,
  killzone,
  risk,
  riskUnavailableReason,
  feeds,
  sseDisconnected,
  feedStale,
  sizingSettings,
  equityFromJournal,
  onSizingChange
}: DailyDeskHeaderProps) {
  const breaker = risk?.breaker ?? null
  return (
    <section
      aria-label={isId ? "Header Daily Desk" : "Daily Desk header"}
      className="flex flex-col gap-2 rounded-[6px] border border-border bg-card px-3 py-2.5 text-[11px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-mono-num text-sm font-semibold text-[var(--ink-primary)]">
            {killzone.timeLabel} WIB
          </span>
          <span className="text-[var(--ink-secondary)]">{killzone.dateLabel}</span>
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {now.toISOString().slice(11, 19)} UTC
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="phi" className="text-[10px]">
            {killzone.inSessionWindow
              ? isId
                ? `Sesi ${killzone.activeSessionLabel}`
                : `${killzone.activeSessionLabel} session`
              : isId
                ? "Di luar jendela sesi"
                : "Between sessions"}
          </Badge>
          <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
            {killzone.isWeekendClosed
              ? isId
                ? "Pasar akhir pekan tutup"
                : "Weekend market closed"
              : killzone.nextSessionLabel
                ? isId
                  ? `Berikutnya ${killzone.nextSessionLabel} · ${killzone.nextSessionCountdown}`
                  : `Next ${killzone.nextSessionLabel} · ${killzone.nextSessionCountdown}`
                : isId
                  ? "Sesi berikutnya —"
                  : "Next session —"}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border/70 pt-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {breaker && risk ? (
            <>
              <Badge variant={riskGateVariant(breaker.gate)} className="text-[10px]">
                {formatRiskGateLabel(breaker.gate, isId)} · {formatFixedNumber(breaker.riskScalar, 2)}×
              </Badge>
              <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                {isId
                  ? `R hari ini ${formatSignedNumber(risk.realizedRToday, 2)} · terbuka ${risk.openCount} · korelasi: default`
                  : `Today R ${formatSignedNumber(risk.realizedRToday, 2)} · open ${risk.openCount} · correlation: default`}
              </span>
              {breaker.reasons.length > 0 ? (
                <span className="text-[10px] text-[var(--semantic-warn)]">
                  {breaker.reasons.map((code) => formatRiskGateReason(code, isId)).join(" · ")}
                </span>
              ) : null}
              {risk.meta.unpricedOpen.length > 0 ? (
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {isId
                    ? `Tanpa harga live: ${risk.meta.unpricedOpen.join(", ")}`
                    : `No live price: ${risk.meta.unpricedOpen.join(", ")}`}
                </span>
              ) : null}
            </>
          ) : (
            <>
              <Badge variant="outline" className="text-[10px]">
                {isId ? "Gate risiko —" : "Risk gate —"}
              </Badge>
              <span className="text-[10px] text-[var(--ink-muted)]">
                {riskUnavailableReason ?? (isId ? "Jurnal belum termuat" : "Journal not loaded yet")}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[10px] text-[var(--ink-secondary)]">
          <label className="inline-flex items-center gap-1">
            {isId ? "Ekuitas $" : "Equity $"}
            <Input
              key={`eq-${sizingSettings.equityUsd ?? "none"}`}
              defaultValue={sizingSettings.equityUsd !== null ? String(sizingSettings.equityUsd) : ""}
              onBlur={(event) => onSizingChange("equityUsd", event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur()
              }}
              inputMode="decimal"
              placeholder={isId ? "isi" : "enter"}
              className="h-6 w-24 font-mono-num text-[11px]"
            />
          </label>
          <label className="inline-flex items-center gap-1">
            {isId ? "Risiko %" : "Risk %"}
            <Input
              key={`rk-${sizingSettings.riskPct ?? "none"}`}
              defaultValue={sizingSettings.riskPct !== null ? String(sizingSettings.riskPct) : ""}
              onBlur={(event) => onSizingChange("riskPct", event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur()
              }}
              inputMode="decimal"
              placeholder="1"
              className="h-6 w-14 font-mono-num text-[11px]"
            />
          </label>
          {equityFromJournal ? (
            <span className="text-[var(--ink-muted)]">{isId ? "ekuitas dari jurnal terakhir" : "equity from latest journal trade"}</span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
            {isId ? "Feed" : "Feeds"} LIVE {feeds.live} · STALE {feeds.stale} · CLOSED {feeds.closed}
            {feeds.other > 0 ? ` · ${isId ? "lain" : "other"} ${feeds.other}` : ""}
          </span>
          {sseDisconnected ? (
            <Badge variant="loss" className="text-[10px]">
              {isId ? "SSE terputus" : "SSE disconnected"}
            </Badge>
          ) : feedStale ? (
            <Badge variant="warn" className="text-[10px]">
              {isId ? "Umpan basi" : "Feed stale"}
            </Badge>
          ) : null}
        </div>
      </div>
    </section>
  )
}
