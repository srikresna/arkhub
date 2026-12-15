import { useState } from "react"
import { CaretDown, CaretRight } from "@phosphor-icons/react"
import type { WatchIntradayDailyState } from "@phark/shared"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import {
  CURRENCY_STRENGTH_CODES,
  INDEX_QUAD_KEYS,
  formatAgeFromIso,
  formatFixedNumber,
  formatSignedPct,
  formatSignedNumber
} from "./deskModel"

export interface DailyDeskContextPanelProps {
  readonly isId: boolean
  readonly daily: WatchIntradayDailyState | null
  readonly now: Date
  readonly contextAsOfUtc: string | null
  readonly defaultOpen?: boolean
}

function Missing({ isId, reason }: { readonly isId: boolean; readonly reason: string }) {
  return (
    <span className="text-[10px] text-[var(--ink-muted)]">
      — · {isId ? reason : reason.replace("belum mengirim", "has not sent").replace("tidak ada", "unavailable")}
    </span>
  )
}

export function DailyDeskContextPanel({
  isId,
  daily,
  now,
  contextAsOfUtc,
  defaultOpen = false
}: DailyDeskContextPanelProps) {
  const [open, setOpen] = useState(defaultOpen)
  const dxy = daily?.syntheticDxy ?? null
  const strength = daily?.currencyStrength ?? null
  const quad = daily?.indexQuad ?? null
  const shockScores = daily?.shockScores ?? null
  const activeShock = daily?.activeShock ?? null
  const playability = daily?.playabilityRegime ?? null
  const dispersion = daily?.dispersionRegime ?? null
  const cboe = daily?.cboe0dte ?? null
  const letf = daily?.letfEodFlow ?? null
  const priceShock = daily?.priceFirstShock ?? null

  const strengthEntries = CURRENCY_STRENGTH_CODES.map((code) => ({
    code,
    value: strength && typeof strength[code] === "number" && Number.isFinite(strength[code]) ? strength[code] : null
  }))
  const hasStrength = strengthEntries.some((entry) => entry.value !== null)
  const maxAbsStrength = Math.max(
    0.01,
    ...strengthEntries.map((entry) => (entry.value === null ? 0 : Math.abs(entry.value)))
  )

  const shockEntries = Object.entries(shockScores ?? {}).filter(
    (entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1])
  )

  const charmUnit = cboe?.charmUnit === "DELTA_USD_PER_HOUR" ? "ΔUSD/jam" : cboe?.charmUnit ?? "—"
  const cboeIsCurrent = cboe?.isCurrentSession === false ? false : cboe?.isCurrentSession === true ? true : null

  return (
    <section className="rounded-[6px] border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="font-mono-num inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
        >
          {open ? <CaretDown size={12} /> : <CaretRight size={12} />}
          <span>{isId ? "Panel konteks" : "Context panel"}</span>
        </button>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {isId ? "konteks EOD" : "EOD context"}{" "}
          {formatAgeFromIso(daily?.deskContextAsOfUtc ?? contextAsOfUtc, now, isId)}
        </span>
      </div>

      {open ? (
        <div className="grid grid-cols-1 gap-2 border-t border-border/70 p-3 text-[11px] sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[4px] border border-border/70 p-2">
            <div className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "DXY sintetis" : "Synthetic DXY"}
            </div>
            {dxy ? (
              <div className="mt-1 space-y-0.5">
                <div className="font-mono-num text-sm font-semibold text-[var(--ink-primary)]">
                  {dxy.price !== null ? formatFixedNumber(dxy.price, 3) : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                  {formatSignedPct(dxy.changePct)} · {dxy.status}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {isId ? "kaki basi" : "stale legs"}:{" "}
                  {dxy.staleLegs.length > 0 ? dxy.staleLegs.join(", ") : isId ? "tidak ada" : "none"}
                </div>
              </div>
            ) : (
              <div className="mt-1">
                <Missing isId={isId} reason="data DXY belum mengirim" />
              </div>
            )}
          </div>

          <div className="rounded-[4px] border border-border/70 p-2">
            <div className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "Kekuatan 8 mata uang" : "8-currency strength"}
            </div>
            {hasStrength ? (
              <div className="mt-1 space-y-0.5">
                {strengthEntries.map((entry) => {
                  const value = entry.value
                  const width = value === null ? 0 : (Math.abs(value) / maxAbsStrength) * 100
                  return (
                    <div key={entry.code} className="flex items-center gap-1.5 font-mono-num text-[10px]">
                      <span className="w-7 shrink-0 text-[var(--ink-secondary)]">{entry.code}</span>
                      <span className="relative h-1.5 min-w-0 flex-1 rounded-[1px] bg-secondary">
                        {value !== null ? (
                          <span
                            className="absolute top-0 h-full rounded-[1px]"
                            style={{
                              width: `${Math.max(2, width / 2)}%`,
                              left: value >= 0 ? "50%" : `${50 - Math.max(2, width / 2)}%`,
                              background:
                                value >= 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
                            }}
                          />
                        ) : null}
                      </span>
                      <span className="w-9 shrink-0 text-right text-[var(--ink-primary)]">
                        {value !== null ? formatSignedNumber(value, 2) : "—"}
                      </span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="mt-1">
                <Missing isId={isId} reason="kekuatan mata uang belum mengirim" />
              </div>
            )}
          </div>

          <div className="rounded-[4px] border border-border/70 p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                {isId ? "Quad indeks" : "Index quad"}
              </span>
              {quad ? (
                <Badge variant="secondary" className="text-[9px]">
                  {quad.regime}
                </Badge>
              ) : null}
            </div>
            {quad ? (
              <div className="mt-1 space-y-1">
                <div className="grid grid-cols-2 gap-1">
                  {INDEX_QUAD_KEYS.map((key) => {
                    const item = quad.assets?.[key]
                    return (
                      <div key={key} className="font-mono-num text-[10px]">
                        <span className="text-[var(--ink-primary)]">{key}</span>{" "}
                        <span className="text-[var(--ink-secondary)]">{formatSignedPct(item?.changePct)}</span>{" "}
                        <span className="text-[var(--ink-muted)]">
                          {item?.stretchSigma != null ? `${item.stretchSigma.toFixed(2)}σ` : "—σ"}
                        </span>
                      </div>
                    )
                  })}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  NQ/RTY {formatSignedPct(quad.nqToRtyPct)} · RSP/SPY {formatSignedPct(quad.rspToSpyPct)} · RVX/VIX{" "}
                  {quad.rvxToVix != null ? quad.rvxToVix.toFixed(2) : "—"}
                </div>
              </div>
            ) : (
              <div className="mt-1">
                <Missing isId={isId} reason="quad indeks tidak ada" />
              </div>
            )}
          </div>

          <div className="rounded-[4px] border border-border/70 p-2">
            <div className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "Skor 4-Shock" : "4-Shock scores"}
            </div>
            {shockEntries.length > 0 ? (
              <div className="mt-1 flex flex-wrap gap-1">
                {shockEntries.map(([key, value]) => (
                  <span
                    key={key}
                    className={cn(
                      "font-mono-num rounded-[2px] border px-1 py-0.5 text-[9px]",
                      activeShock === key
                        ? "border-[var(--accent-phi)] text-[var(--accent-phi)]"
                        : "border-border text-[var(--ink-secondary)]"
                    )}
                  >
                    {key} {formatSignedNumber(value, 2)}
                  </span>
                ))}
                <span className="font-mono-num w-full text-[10px] text-[var(--ink-muted)]">
                  {isId ? "aktif" : "active"}: {activeShock ?? "—"}
                </span>
              </div>
            ) : (
              <div className="mt-1">
                <Missing isId={isId} reason="skor shock tidak ada" />
              </div>
            )}
          </div>

          <div className="rounded-[4px] border border-border/70 p-2">
            <div className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "Rezim vol ekuitas AS" : "US equity vol regime"}
            </div>
            {playability || dispersion ? (
              <div className="mt-1 space-y-0.5">
                <div className="font-mono-num text-[var(--ink-primary)]">
                  {playability ? playability : "—"}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                  {isId ? "dispersi" : "dispersion"}: {dispersion ?? "—"}
                </div>
              </div>
            ) : (
              <div className="mt-1">
                <Missing isId={isId} reason="rezim vol belum mengirim" />
              </div>
            )}
          </div>

          <div className="rounded-[4px] border border-border/70 p-2">
            <div className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
              0DTE SPX
            </div>
            {cboe ? (
              <div className="mt-1 space-y-0.5 font-mono-num text-[10px]">
                <div className="text-[var(--ink-primary)]">
                  {cboe.expiry ?? "—"} · {cboe.status}
                </div>
                <div className="text-[var(--ink-secondary)]">
                  {isId ? "umur" : "age"} {formatAgeFromIso(cboe.asOfUtc, now, isId)} ·{" "}
                  {cboeIsCurrent === false
                    ? isId
                      ? "sesi sebelumnya"
                      : "previous session"
                    : cboeIsCurrent === true
                      ? isId
                        ? "sesi ini"
                        : "current session"
                      : "—"}
                </div>
                <div className="text-[var(--ink-secondary)]">
                  {isId ? "charm" : "charm"}{" "}
                  {cboe.unsignedCharmHotspotUsdM != null
                    ? `${formatFixedNumber(cboe.unsignedCharmHotspotUsdM, 1)} (${charmUnit})`
                    : "—"}
                </div>
                <div className="text-[var(--ink-muted)]">
                  {isId ? "magnet gamma" : "gamma magnet"}{" "}
                  {cboe.topGammaMagnets?.[0]
                    ? `${cboe.topGammaMagnets[0].strike.toFixed(0)} · $${formatFixedNumber(cboe.topGammaMagnets[0].exposureUsdM, 1)}M`
                    : "—"}
                </div>
              </div>
            ) : (
              <div className="mt-1">
                <Missing isId={isId} reason="data 0DTE tidak ada" />
              </div>
            )}
          </div>

          <div className="rounded-[4px] border border-border/70 p-2">
            <div className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "Aliran LETF" : "LETF flow"}
            </div>
            {letf ? (
              <div className="mt-1 space-y-0.5 font-mono-num text-[10px]">
                <div className="text-[var(--ink-primary)]">
                  {letf.totalFlowUsdB != null ? `${formatSignedNumber(letf.totalFlowUsdB, 1)}B` : "—"} ·{" "}
                  {letf.direction}
                </div>
                <div className="text-[var(--ink-secondary)]">
                  {isId ? "kaskade" : "cascade"}: {letf.cascadeActive ? (isId ? "aktif" : "active") : isId ? "tidak" : "no"}
                </div>
              </div>
            ) : (
              <div className="mt-1">
                <Missing isId={isId} reason="aliran LETF tidak ada" />
              </div>
            )}
          </div>

          <div className="rounded-[4px] border border-border/70 p-2">
            <div className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
              Price-first shock
            </div>
            {priceShock ? (
              <div className="mt-1 space-y-0.5 font-mono-num text-[10px]">
                <div className="flex flex-wrap items-center gap-1">
                  <Badge variant={priceShock.active ? "loss" : "outline"} className="text-[9px]">
                    {priceShock.active ? (isId ? "aktif" : "active") : isId ? "tenang" : "quiet"}
                  </Badge>
                  <span className="text-[var(--ink-secondary)]">
                    {priceShock.direction} · {formatSignedNumber(priceShock.maxZ, 2)}σ
                  </span>
                </div>
                <div className="text-[var(--ink-muted)]">
                  {priceShock.badge} · n={priceShock.sampleN != null ? priceShock.sampleN : "—"}
                </div>
              </div>
            ) : (
              <div className="mt-1">
                <Missing isId={isId} reason="price-first shock tidak ada" />
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  )
}
