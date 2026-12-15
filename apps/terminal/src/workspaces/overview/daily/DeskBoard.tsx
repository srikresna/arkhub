import { Fragment, type ReactNode } from "react"
import { Star } from "@phosphor-icons/react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { WatchDeskLevel } from "@phark/shared"
import { DeskSizingSummary, LEVEL_LABEL, VERDICT_VARIANT } from "./DeskInstrumentCard"
import {
  formatDeskPrice,
  formatDeskVerdictTone,
  formatEventCountdown,
  formatSignedPct,
  formatSignedSigma,
  formatSigmaDistance,
  type DeskBoardSortKey,
  type DeskCardModel
} from "./deskModel"

const SORT_OPTIONS: readonly { readonly key: DeskBoardSortKey; readonly id: string; readonly en: string }[] = [
  { key: "status", id: "Status", en: "Status" },
  { key: "changeSigma", id: "|Δσ|", en: "|Δσ|" },
  { key: "rangeUsed", id: "Range terpakai", en: "Range used" }
]

function changeTone(value: number | null | undefined): string {
  if (typeof value !== "number" || value === 0) return "text-[var(--ink-primary)]"
  return value > 0 ? "text-[var(--semantic-profit)]" : "text-[var(--semantic-loss)]"
}

function LevelCell({ level, decimals }: { readonly level: WatchDeskLevel | undefined; readonly decimals: number }) {
  if (!level) return <span className="text-[var(--ink-muted)]">—</span>
  return (
    <span className="whitespace-nowrap">
      {LEVEL_LABEL[level.id]} {formatDeskPrice(level.price, decimals)}{" "}
      <span className="text-[var(--ink-muted)]">{formatSigmaDistance(level.distSigma)}</span>
    </span>
  )
}

export interface DeskBoardProps {
  readonly models: readonly DeskCardModel[]
  readonly isId: boolean
  readonly sortKey: DeskBoardSortKey
  readonly onSortChange: (key: DeskBoardSortKey) => void
  readonly expandedDeskId: string | null
  readonly onToggleExpand: (deskId: string) => void
  readonly onToggleWatch: (deskId: string) => void
  readonly renderCard: (model: DeskCardModel) => ReactNode
}

export function DeskBoard({
  models,
  isId,
  sortKey,
  onSortChange,
  expandedDeskId,
  onToggleExpand,
  onToggleWatch,
  renderCard
}: DeskBoardProps) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label={isId ? "Urutkan papan" : "Sort board"}>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">{isId ? "urut:" : "sort:"}</span>
        {SORT_OPTIONS.map((option) => (
          <Button
            key={option.key}
            type="button"
            size="xs"
            variant={sortKey === option.key ? "secondary" : "ghost"}
            aria-pressed={sortKey === option.key}
            className="h-6 min-h-6 px-1.5 text-[10px]"
            onClick={() => onSortChange(option.key)}
          >
            {isId ? option.id : option.en}
          </Button>
        ))}
      </div>

      <div className="overflow-hidden rounded-[6px] border border-border bg-card">
        <table className="w-full table-auto border-collapse text-[11px] md:table-fixed">
          <caption className="sr-only">{isId ? "Papan semua instrumen" : "All-instrument board"}</caption>
          <thead className="hidden md:table-header-group">
            <tr className="border-b border-border font-mono-num text-[9px] tracking-wider text-[var(--ink-muted)] uppercase">
              <th scope="col" className="w-8 px-2 py-1.5 text-left"><span className="sr-only">Watchlist</span></th>
              <th scope="col" className="w-[17%] px-2 py-1.5 text-left">{isId ? "Instrumen" : "Instrument"}</th>
              <th scope="col" className="w-[13%] px-2 py-1.5 text-right">{isId ? "Harga · Δ" : "Price · Δ"}</th>
              <th scope="col" className="w-[9%] px-2 py-1.5 text-right">{isId ? "Gerak terpakai" : "Range used"}</th>
              <th scope="col" className="w-[20%] px-2 py-1.5 text-left">{isId ? "Level atas / bawah" : "Level above / below"}</th>
              <th scope="col" className="w-[10%] px-2 py-1.5 text-left">Swing</th>
              <th scope="col" className="w-[11%] px-2 py-1.5 text-left">Event</th>
              <th scope="col" className="w-[12%] px-2 py-1.5 text-left">{isId ? "Ukuran" : "Size"}</th>
              <th scope="col" className="w-[8%] px-2 py-1.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody>
            {models.map((model) => {
              const { instrument, live, verdict, swing, nextEvent, levels, displayPrice } = model
              const decimals = instrument.priceDecimals
              const name = isId ? instrument.nameId : instrument.nameEn
              const expanded = expandedDeskId === instrument.deskId
              const toggle = () => onToggleExpand(instrument.deskId)
              return (
                <Fragment key={instrument.deskId}>
                  <tr
                    className={cn(
                      "border-b border-border/60 align-top transition-colors hover:bg-[var(--surface-hover,transparent)]",
                      expanded && "bg-[var(--surface-hover,transparent)]"
                    )}
                  >
                    <td className="px-2 py-1.5">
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
                        className="h-6 min-h-6 w-6 px-0"
                        onClick={() => onToggleWatch(instrument.deskId)}
                      >
                        <Star size={12} weight={model.watchlisted ? "fill" : "regular"} />
                      </Button>
                    </td>
                    <td className="px-2 py-1.5" colSpan={1}>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={toggle}
                        className="block w-full min-w-0 rounded-[2px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
                      >
                        <span className="block truncate font-semibold text-[var(--ink-primary)]">{name}</span>
                        <span className="block font-mono-num text-[10px] text-[var(--ink-muted)]">
                          {instrument.deskId}
                          <span className="md:hidden">
                            {" · "}
                            {displayPrice !== null ? formatDeskPrice(displayPrice, decimals) : "—"}{" "}
                            <span className={changeTone(live?.changePct)}>{formatSignedPct(live?.changePct)}</span>{" "}
                            {formatSignedSigma(live?.changeSigma)}
                          </span>
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1 md:hidden">
                          <Badge variant={VERDICT_VARIANT[verdict.tone]} className="text-[9px]">
                            {formatDeskVerdictTone(verdict.tone, isId)}
                          </Badge>
                          <DeskSizingSummary sizing={model.sizing} decimals={decimals} isId={isId} compact />
                        </span>
                      </button>
                    </td>
                    <td className="hidden px-2 py-1.5 text-right font-mono-num md:table-cell">
                      <div className="text-[var(--ink-primary)]">
                        {displayPrice !== null ? formatDeskPrice(displayPrice, decimals) : "—"}
                      </div>
                      <div className="text-[10px]">
                        <span className={changeTone(live?.changePct)}>{formatSignedPct(live?.changePct)}</span>{" "}
                        <span className="text-[var(--ink-secondary)]">{formatSignedSigma(live?.changeSigma)}</span>
                      </div>
                    </td>
                    <td className="hidden px-2 py-1.5 text-right font-mono-num text-[var(--ink-secondary)] md:table-cell">
                      <div>{live?.rangeUsedPct != null ? `${live.rangeUsedPct.toFixed(0)}%` : "—"}</div>
                      <div className="truncate text-[10px] text-[var(--ink-muted)]">
                        {live?.rangeBucket === "p80-95"
                          ? isId ? "lebar" : "wide"
                          : live?.rangeBucket === ">p95"
                            ? isId ? "ekstrem" : "extreme"
                            : live?.rangeBucket === "<p20"
                              ? isId ? "sempit" : "narrow"
                              : live?.rangeBucket
                                ? "normal"
                                : "—"}
                      </div>
                    </td>
                    <td className="hidden px-2 py-1.5 font-mono-num text-[10px] text-[var(--ink-secondary)] md:table-cell">
                      <div className="truncate">↑ <LevelCell level={levels.above[0]} decimals={decimals} /></div>
                      <div className="truncate">↓ <LevelCell level={levels.below[0]} decimals={decimals} /></div>
                    </td>
                    <td className="hidden px-2 py-1.5 font-mono-num text-[10px] md:table-cell">
                      {swing ? (
                        <span className="text-[var(--ink-primary)]">
                          {swing.direction}
                          {swing.maxRiskScalar !== null ? ` ${swing.maxRiskScalar.toFixed(2)}×` : ""}
                        </span>
                      ) : (
                        <span className="text-[var(--ink-muted)]">—</span>
                      )}
                    </td>
                    <td className="hidden px-2 py-1.5 font-mono-num text-[10px] md:table-cell">
                      {nextEvent ? (
                        <span className="block truncate text-[var(--ink-secondary)]" title={nextEvent.title}>
                          {formatEventCountdown(nextEvent.minutesUntil, isId)} · {nextEvent.title}
                        </span>
                      ) : (
                        <span className="text-[var(--ink-muted)]">—</span>
                      )}
                    </td>
                    <td className="hidden px-2 py-1.5 md:table-cell">
                      <DeskSizingSummary sizing={model.sizing} decimals={decimals} isId={isId} compact />
                    </td>
                    <td className="hidden px-2 py-1.5 text-right md:table-cell">
                      <Badge variant={VERDICT_VARIANT[verdict.tone]} className="text-[9px]">
                        {formatDeskVerdictTone(verdict.tone, isId)}
                      </Badge>
                    </td>
                  </tr>
                  {expanded ? (
                    <tr className="border-b border-border/60">
                      <td colSpan={9} className="p-2">
                        {renderCard(model)}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
