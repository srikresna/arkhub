import { useState, type MouseEvent, type ReactNode } from "react"
import { Star } from "@phosphor-icons/react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import {
  buildDeskRangeLadderModel,
  formatAgeSec,
  formatDeskPrice,
  formatDeskProbability,
  formatDeskSizeUnit,
  formatSizingUnavailable,
  formatDeskVerdictTone,
  formatEventCountdown,
  formatFixedNumber,
  formatOpenLocation,
  formatSignedNumber,
  formatSignedPct,
  formatSignedSigma,
  formatSigmaDistance,
  formatSwingBucket,
  type DeskCardModel,
  type DeskCardSizing,
  type DeskRangeLadderModel
} from "./deskModel"
import type { WatchDeskLevel, WatchDeskLevelId } from "@phark/shared"

export const LEVEL_LABEL: Readonly<Record<WatchDeskLevelId, string>> = {
  PDH: "PDH",
  PDL: "PDL",
  PDC: "PDC",
  DAY_OPEN: "Open",
  WEEK_OPEN: "W-Open",
  PWH: "PWH",
  PWL: "PWL",
  ASIA_H: "Asia H",
  ASIA_L: "Asia L",
  LONDON_H: "Ldn H",
  LONDON_L: "Ldn L"
}

export const VERDICT_VARIANT: Readonly<Record<DeskCardModel["verdict"]["tone"], "profit" | "warn" | "loss" | "outline">> = {
  GO: "profit",
  CAUTION: "warn",
  STOP: "loss",
  OFF: "outline"
}

function scaleX(value: number, min: number, max: number): number {
  return ((value - min) / (max - min)) * 200
}

function RangeLadder({ ladder }: { readonly ladder: DeskRangeLadderModel }) {
  const x = (value: number | null) => (value === null ? null : scaleX(value, ladder.min, ladder.max))
  const bandRect = (lo: number | null, hi: number | null, y: number) => {
    if (lo === null || hi === null) return null
    const x1 = x(Math.min(lo, hi))
    const x2 = x(Math.max(lo, hi))
    if (x1 === null || x2 === null) return null
    return { x: x1, width: Math.max(1, x2 - x1), y }
  }
  const pdlPdh = bandRect(ladder.pdl, ladder.pdh, 4)
  const dayBand = bandRect(ladder.dayLow, ladder.dayHigh, 14)
  const expected = bandRect(ladder.expectedLow, ladder.expectedHigh, 24)
  const priceX = x(ladder.price)
  return (
    <svg
      viewBox="0 0 200 36"
      role="img"
      aria-label="Tangga range"
      className="h-9 w-full overflow-visible"
      preserveAspectRatio="none"
    >
      <line x1="0" y1="34" x2="200" y2="34" stroke="var(--border-subtle)" strokeWidth="1" />
      {pdlPdh ? (
        <rect
          x={pdlPdh.x}
          y={pdlPdh.y}
          width={pdlPdh.width}
          height="4"
          rx="1"
          fill="var(--border-strong)"
          fillOpacity="0.55"
        />
      ) : null}
      {expected ? (
        <rect
          x={expected.x}
          y={expected.y}
          width={expected.width}
          height="4"
          rx="1"
          fill="var(--accent-phi)"
          fillOpacity="0.35"
        />
      ) : null}
      {dayBand ? (
        <rect
          x={dayBand.x}
          y={dayBand.y}
          width={dayBand.width}
          height="4"
          rx="1"
          fill="var(--accent-phi)"
          fillOpacity="0.8"
        />
      ) : null}
      {priceX !== null ? (
        <line
          x1={priceX}
          y1="1"
          x2={priceX}
          y2="33"
          stroke="var(--ink-primary)"
          strokeWidth="1.5"
        />
      ) : null}
    </svg>
  )
}

function LevelRow({
  level,
  decimals,
  isId
}: {
  readonly level: WatchDeskLevel
  readonly decimals: number
  readonly isId: boolean
}) {
  const takenText =
    level.taken === true
      ? isId
        ? "sudah diambil"
        : "taken"
      : level.taken === false
        ? isId
          ? "belum"
          : "not yet"
        : "—"
  return (
    <div className="flex items-center justify-between gap-2 font-mono-num text-[10px]">
      <span className="text-[var(--ink-secondary)]">{LEVEL_LABEL[level.id] ?? level.id}</span>
      <span className="text-[var(--ink-primary)]">{formatDeskPrice(level.price, decimals)}</span>
      <span className="text-[var(--ink-muted)]">{formatSigmaDistance(level.distSigma)}</span>
      <span className={cn(level.taken === true ? "text-[var(--accent-phi)]" : "text-[var(--ink-muted)]")}>
        {takenText}
      </span>
    </div>
  )
}

const USD_FORMATTER = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })

function formatQuantity(value: number): string {
  const abs = Math.abs(value)
  const digits = abs >= 1000 ? 0 : abs >= 10 ? 2 : abs >= 1 ? 3 : 4
  return value.toLocaleString("en-US", { maximumFractionDigits: digits })
}

export function DeskSizingSummary({
  sizing,
  decimals,
  isId,
  compact = false
}: {
  readonly sizing: DeskCardSizing
  readonly decimals: number
  readonly isId: boolean
  readonly compact?: boolean
}) {
  if (!sizing.ok) {
    if (compact) {
      return (
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]" title={formatSizingUnavailable(sizing.reason, isId)}>
          {sizing.reason === "SIZE_ZERO" ? "0×" : "—"}
        </span>
      )
    }
    return (
      <span className="text-[10px] text-[var(--ink-muted)]">— · {formatSizingUnavailable(sizing.reason, isId)}</span>
    )
  }
  const s = sizing.sizing
  const qty = `${formatQuantity(s.units)} ${formatDeskSizeUnit(s.sizeUnit, isId)}`
  const lots = s.lots !== null ? ` · ${formatQuantity(s.lots)} lot` : ""
  if (compact) {
    return (
      <span className="font-mono-num text-[10px] text-[var(--ink-primary)]">
        {s.lots !== null ? `${formatQuantity(s.lots)} lot` : qty} · ${USD_FORMATTER.format(s.riskUsd)}
      </span>
    )
  }
  const stopLabel =
    s.stopSource === "SWING_INVALIDATION"
      ? isId
        ? "invalidasi swing"
        : "swing invalidation"
      : "1,5×ATR"
  return (
    <div className="space-y-0.5 font-mono-num text-[10px] text-[var(--ink-secondary)]">
      <div className="text-[11px] text-[var(--ink-primary)]">
        {qty}
        {lots}
      </div>
      <div>
        {isId ? "risiko" : "risk"} ${USD_FORMATTER.format(s.riskUsd)} · stop{" "}
        {s.stopPrice !== null
          ? formatDeskPrice(s.stopPrice, decimals)
          : `±${formatDeskPrice(s.stopDistancePrice, decimals)}`}{" "}
        ({stopLabel}, {s.stopDistanceSigma !== null ? `${s.stopDistanceSigma.toFixed(2)}σ` : `${s.stopDistancePct.toFixed(2)}%`})
      </div>
      <div>
        {isId ? "nosional" : "notional"} ${USD_FORMATTER.format(s.notionalUsd)} · leverage{" "}
        {s.leverage.toFixed(2)}×
      </div>
    </div>
  )
}

export interface DeskInstrumentCardProps {
  readonly model: DeskCardModel
  readonly isId: boolean
  readonly onOpenDeepDive: (symbol: string) => void
  readonly onSaveCfdOffset: (deskId: string, raw: string) => Promise<boolean>
  readonly onToggleWatch: (deskId: string) => void
  readonly journalAction: ReactNode
  readonly journalDisabledReason: string | null
}

export function DeskInstrumentCard({
  model,
  isId,
  onOpenDeepDive,
  onSaveCfdOffset,
  onToggleWatch,
  journalAction,
  journalDisabledReason
}: DeskInstrumentCardProps) {
  const [cfdOpen, setCfdOpen] = useState(false)
  const [cfdInput, setCfdInput] = useState(model.cfdOffset !== null ? String(model.cfdOffset) : "")
  const [cfdError, setCfdError] = useState<string | null>(null)
  const [cfdSaving, setCfdSaving] = useState(false)

  const { instrument, live, verdict, swing, nextEvent, cfdOffset, displayPrice, levels, probability } = model
  const decimals = instrument.priceDecimals
  const name = isId ? instrument.nameId : instrument.nameEn
  const ladder = buildDeskRangeLadderModel(instrument, live)
  const targetSymbol = instrument.swingSymbol ?? instrument.deskId

  const stop = (event: MouseEvent) => event.stopPropagation()

  const submitCfd = async () => {
    setCfdSaving(true)
    setCfdError(null)
    const ok = await onSaveCfdOffset(instrument.deskId, cfdInput)
    setCfdSaving(false)
    if (ok) {
      setCfdOpen(false)
    } else {
      setCfdError(isId ? "Angka offset tidak valid" : "Invalid offset number")
    }
  }

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={isId ? `Buka analisis ${name}` : `Open ${name} analysis`}
      onClick={() => onOpenDeepDive(targetSymbol)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onOpenDeepDive(targetSymbol)
        }
      }}
      className="min-w-0 cursor-pointer gap-2 rounded-[6px] p-3 text-xs transition-colors hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[13px] font-semibold text-[var(--ink-primary)]">{name}</span>
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">{instrument.deskId}</span>
          </div>
          <div className="mt-0.5 font-mono-num text-[10px] text-[var(--ink-muted)]">
            {instrument.boundary} · {instrument.eodSymbol}
          </div>
        </div>
        <Badge variant={VERDICT_VARIANT[verdict.tone]} className="text-[10px]">
          {formatDeskVerdictTone(verdict.tone, isId)}
        </Badge>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-mono-num text-lg font-semibold text-[var(--ink-primary)]">
          {displayPrice !== null ? formatDeskPrice(displayPrice, decimals) : "—"}
        </span>
        {cfdOffset !== null ? (
          <span className="font-mono-num rounded-[2px] border border-border px-1 py-0.5 text-[9px] text-[var(--ink-secondary)]">
            CFD {formatSignedNumber(cfdOffset, decimals)}
          </span>
        ) : null}
        <span className="font-mono-num rounded-[2px] border border-border px-1 py-0.5 text-[9px] text-[var(--ink-secondary)]">
          {live?.priceSource ?? "—"}
        </span>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {formatAgeSec(live?.priceAgeSec, isId)}
        </span>
        {live?.marketOpen === false ? (
          <Badge variant="outline" className="text-[9px]">
            {isId ? "tutup" : "closed"}
          </Badge>
        ) : null}
      </div>

      {model.missingLiveReason ? (
        <p className="text-[11px] text-[var(--ink-muted)]">— · {model.missingLiveReason}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-[11px]">
        <span
          className={cn(
            (live?.changePct ?? 0) > 0
              ? "text-[var(--semantic-profit)]"
              : (live?.changePct ?? 0) < 0
                ? "text-[var(--semantic-loss)]"
                : "text-[var(--ink-primary)]"
          )}
        >
          {formatSignedPct(live?.changePct)}
        </span>
        <span className="text-[var(--ink-secondary)]">{formatSignedSigma(live?.changeSigma)}</span>
        <span className="text-[var(--ink-secondary)]">
          {isId ? "sisa 1σ" : "left 1σ"} {live?.remaining1SigmaPct != null ? `${live.remaining1SigmaPct.toFixed(2)}%` : "—"}
        </span>
        <span className="text-[var(--ink-secondary)]">
          {isId ? "range" : "range"}{" "}
          {live?.rangeUsedPct != null ? `${live.rangeUsedPct.toFixed(0)}%` : "—"}
          {live?.rangeBucket ? ` · ${live.rangeBucket}` : ""}
        </span>
      </div>

      {ladder ? (
        <div className="space-y-1">
          <RangeLadder ladder={ladder} />
          <div className="flex flex-wrap items-center gap-x-2 font-mono-num text-[9px] text-[var(--ink-muted)]">
            <span>
              PDL {formatDeskPrice(ladder.pdl, decimals)} · PDH {formatDeskPrice(ladder.pdh, decimals)}
            </span>
            <span>
              {isId ? "hari ini" : "today"} {formatDeskPrice(ladder.dayLow, decimals)}–
              {formatDeskPrice(ladder.dayHigh, decimals)}
            </span>
            <span>
              PDC {formatDeskPrice(ladder.prevClose, decimals)}
            </span>
          </div>
        </div>
      ) : (
        <p className="text-[10px] text-[var(--ink-muted)]">
          {isId ? "Tangga range — data anchor belum ada." : "Range ladder — no anchor data yet."}
        </p>
      )}

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        <div className="space-y-0.5">
          <div className="font-mono-num text-[9px] tracking-wider text-[var(--ink-muted)] uppercase">
            {isId ? "Level terdekat atas" : "Nearest levels above"}
          </div>
          {levels.above.length > 0 ? (
            levels.above.map((level) => (
              <LevelRow key={level.id} level={level} decimals={decimals} isId={isId} />
            ))
          ) : (
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">—</div>
          )}
        </div>
        <div className="space-y-0.5">
          <div className="font-mono-num text-[9px] tracking-wider text-[var(--ink-muted)] uppercase">
            {isId ? "Level terdekat bawah" : "Nearest levels below"}
          </div>
          {levels.below.length > 0 ? (
            levels.below.map((level) => (
              <LevelRow key={level.id} level={level} decimals={decimals} isId={isId} />
            ))
          ) : (
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">—</div>
          )}
        </div>
      </div>

      <div className="space-y-1 border-t border-border/70 pt-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
          <span className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
            {isId ? "Bias swing" : "Swing bias"}
          </span>
          {swing ? (
            <span className="font-mono-num text-[var(--ink-primary)]">
              {swing.direction}
              {swing.horizon && swing.horizon !== swing.direction ? ` ${swing.horizon}` : ""}
              {swing.bucket ? ` · ${formatSwingBucket(swing.bucket, isId)}` : ""}
            </span>
          ) : (
            <span className="text-[var(--ink-muted)]">{isId ? "— belum ada bias" : "— no bias yet"}</span>
          )}
          <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
            {isId ? "ukuran" : "size"}{" "}
            {verdict.sizeScalar !== null ? `${formatFixedNumber(verdict.sizeScalar, 2)}×` : "—"}
          </span>
        </div>
        {verdict.plan ? (
          <p className="text-[11px] text-[var(--ink-secondary)]">
            {isId ? verdict.plan.id : verdict.plan.en}
          </p>
        ) : null}
        {verdict.reasons.length > 0 ? (
          <ul className="list-disc space-y-0.5 pl-4 text-[10px] text-[var(--ink-secondary)]">
            {verdict.reasons.map((reason) => (
              <li key={reason.code}>{isId ? reason.id : reason.en}</li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="space-y-1 border-t border-border/70 pt-2">
        <div className="font-mono-num text-[9px] tracking-wider text-[var(--ink-muted)] uppercase">
          {isId ? "Ukuran posisi (risiko tetap, stop volatilitas)" : "Position size (fixed risk, volatility stop)"}
        </div>
        <DeskSizingSummary sizing={model.sizing} decimals={decimals} isId={isId} />
      </div>

      {probability ? (
        <div className="border-t border-border/70 pt-2">
          <div className="font-mono-num text-[9px] tracking-wider text-[var(--ink-muted)] uppercase">
            {isId ? "Probabilitas lokasi open" : "Open location probability"} ·{" "}
            {formatOpenLocation(probability.openLocation, isId)} · n={probability.n}
          </div>
          <div className="mt-1 grid grid-cols-1 gap-0.5 font-mono-num text-[10px] text-[var(--ink-secondary)] sm:grid-cols-3">
            <span>
              PDH{" "}
              {probability.openLocation === "ABOVE_PDH"
                ? isId
                  ? "tembus sejak open"
                  : "taken at open"
                : formatDeskProbability(probability.takePdh)}
            </span>
            <span>
              PDL{" "}
              {probability.openLocation === "BELOW_PDL"
                ? isId
                  ? "tembus sejak open"
                  : "taken at open"
                : formatDeskProbability(probability.takePdl)}
            </span>
            <span>
              {isId ? "keduanya" : "both"} {formatDeskProbability(probability.takeBoth)}
            </span>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {nextEvent ? (
            <span className="font-mono-num inline-flex max-w-full items-center gap-1 truncate rounded-[2px] border border-border px-1.5 py-0.5 text-[10px] text-[var(--ink-secondary)]">
              <span className="truncate">{nextEvent.title}</span>
              <span className="shrink-0 text-[var(--ink-primary)]">
                {formatEventCountdown(nextEvent.minutesUntil, isId)}
              </span>
            </span>
          ) : (
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId ? "Event terdampak —" : "Affected event —"}
            </span>
          )}
        </div>
        <div
          className="flex flex-wrap items-center gap-1.5"
          onClick={stop}
          onKeyDown={(event) => event.stopPropagation()}
        >
          {journalAction ?? (
            <span className="text-[10px] text-[var(--ink-muted)]">{journalDisabledReason}</span>
          )}
          <Button
            type="button"
            size="xs"
            variant="ghost"
            aria-pressed={model.watchlisted}
            aria-label={
              model.watchlisted
                ? isId
                  ? `Hapus ${instrument.deskId} dari watchlist`
                  : `Remove ${instrument.deskId} from watchlist`
                : isId
                  ? `Tambah ${instrument.deskId} ke watchlist`
                  : `Add ${instrument.deskId} to watchlist`
            }
            className="h-6 min-h-6 px-1.5"
            onClick={() => onToggleWatch(instrument.deskId)}
          >
            <Star size={12} weight={model.watchlisted ? "fill" : "regular"} />
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="h-6 min-h-6 px-1.5 font-mono-num text-[10px]"
            onClick={() => {
              setCfdOpen((prev) => !prev)
              setCfdError(null)
            }}
          >
            CFD
          </Button>
        </div>
      </div>

      {cfdOpen ? (
        <div
          className="flex flex-wrap items-center gap-1.5"
          onClick={stop}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <Input
            value={cfdInput}
            onChange={(event) => setCfdInput(event.target.value)}
            inputMode="decimal"
            aria-label={isId ? `Offset CFD ${instrument.deskId}` : `CFD offset ${instrument.deskId}`}
            placeholder={isId ? "mis. 12.5 atau kosongkan" : "e.g. 12.5 or leave empty"}
            className="h-7 min-w-0 flex-1 font-mono-num text-[11px]"
          />
          <Button
            type="button"
            size="xs"
            variant="phi"
            disabled={cfdSaving}
            className="h-7 min-h-7 px-2 text-[10px]"
            onClick={() => void submitCfd()}
          >
            {isId ? "Simpan" : "Save"}
          </Button>
          {cfdError ? <span className="text-[10px] text-[var(--semantic-loss)]">{cfdError}</span> : null}
        </div>
      ) : null}
    </Card>
  )
}
