import { useEffect, useMemo, useState } from "react"
import { Warning } from "@phosphor-icons/react"
import type {
  I096CotAssetGroupKey,
  I096CotContractRow,
  I096CotMatrix30Bundle
} from "@/lib/api"
import { isFiniteNum as isNum } from "@/lib/i096Format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { COT_CONTRACT_LABELS } from "./cotHelpers"
import { humanizeFlowToken } from "./flowLabels"

interface FlowI096CotExpandedCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
  readonly activeEntity?: string
  readonly onSelectContract?: (code: string) => void
  readonly cotGroupFilter?: I096CotAssetGroupKey
  readonly allowedGroups?: readonly I096CotAssetGroupKey[]
}

type GroupFilter = "all" | I096CotAssetGroupKey

interface TaggedCotRow extends I096CotContractRow {
  readonly group: I096CotAssetGroupKey
}

const GROUP_SPECS: readonly {
  readonly key: I096CotAssetGroupKey
  readonly labelId: string
  readonly labelEn: string
}[] = [
  { key: "rates", labelId: "Suku Bunga", labelEn: "Rates" },
  { key: "equities_vol", labelId: "Ekuitas & Vol", labelEn: "Equities & Vol" },
  { key: "fx", labelId: "FX", labelEn: "FX" },
  { key: "metals", labelId: "Logam", labelEn: "Metals" },
  { key: "energy", labelId: "Energi", labelEn: "Energy" },
  { key: "crypto", labelId: "Kripto", labelEn: "Crypto" }
]

type ExtendedCotMatrix30Bundle = I096CotMatrix30Bundle & {
  readonly crowded_ust_instruments?: readonly string[]
}

const BASIS_TRADE_INSTRUMENTS = new Set(["ZN", "ZB", "UB"])

function groupLabel(group: I096CotAssetGroupKey, isId: boolean): string {
  const hit = GROUP_SPECS.find((g) => g.key === group)
  if (!hit) return group.toUpperCase()
  return isId ? hit.labelId : hit.labelEn
}

function crowdDirection(row: I096CotContractRow): "long" | "short" | "neutral" {
  if (isNum(row.z_3y)) {
    if (row.z_3y >= 1.5) return "long"
    if (row.z_3y <= -1.5) return "short"
    return "neutral"
  }
  if (typeof row.crowded === "string") {
    const s = row.crowded.toUpperCase()
    if (s.includes("LONG")) return "long"
    if (s.includes("SHORT")) return "short"
  }
  return "neutral"
}

function fmtNet(v: number | null | undefined): string {
  if (!isNum(v)) return "—"
  const rounded = Math.round(v)
  return `${rounded > 0 ? "+" : ""}${rounded.toLocaleString("en-US")}`
}

function fmtSigned(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isNum(v)) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}`
}

function ZScoreHeatbar({ z }: { readonly z: number | null | undefined }) {
  if (!isNum(z)) {
    return <span className="text-[var(--ink-muted)]">—</span>
  }
  const clamped = Math.max(-3, Math.min(3, z))
  const widthPct = (Math.abs(clamped) / 3) * 50
  const leftPct = clamped >= 0 ? 50 : 50 - widthPct
  const barColor =
    z >= 1.5
      ? "var(--semantic-loss)"
      : z <= -1.5
        ? "var(--semantic-profit)"
        : z > 0
          ? "var(--semantic-warn)"
          : z < 0
            ? "var(--accent-phi)"
            : "var(--ink-muted)"

  return (
    <div className="flex items-center gap-2">
      <div className="relative h-2 w-24 shrink-0 overflow-hidden rounded-full bg-secondary">
        <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[var(--border-strong)]" />
        <div
          className="absolute top-0 bottom-0 rounded-full"
          style={{
            left: `${leftPct}%`,
            width: `${Math.max(widthPct, 2)}%`,
            background: barColor
          }}
        />
      </div>
      <span
        className="font-mono-num w-12 text-right text-[11px] font-semibold"
        style={{
          color:
            z >= 1.5
              ? "var(--semantic-loss)"
              : z <= -1.5
                ? "var(--semantic-profit)"
                : "var(--ink-primary)"
        }}
      >
        {fmtSigned(z, 2, "σ")}
      </span>
    </div>
  )
}

export function FlowI096CotExpandedCard({
  isId,
  deepBundles,
  asOfUtc,
  activeEntity,
  onSelectContract,
  cotGroupFilter,
  allowedGroups
}: FlowI096CotExpandedCardProps) {
  const [filter, setFilter] = useState<GroupFilter>(cotGroupFilter ?? "all")
  useEffect(() => {
    if (cotGroupFilter) setFilter(cotGroupFilter)
  }, [cotGroupFilter])
  const data = (deepBundles?.i096_cot_matrix_30 ?? null) as ExtendedCotMatrix30Bundle | null
  const crowdedUstInstruments = useMemo(
    () =>
      Array.isArray(data?.crowded_ust_instruments)
        ? data.crowded_ust_instruments.filter((x): x is string => typeof x === "string" && x.length > 0)
        : [],
    [data?.crowded_ust_instruments]
  )
  const isLockedSingleGroup = Boolean(cotGroupFilter && (!allowedGroups || allowedGroups.length <= 1))
  const visibleGroupSpecs = useMemo(
    () =>
      allowedGroups && allowedGroups.length > 0
        ? GROUP_SPECS.filter((g) => allowedGroups.includes(g.key))
        : GROUP_SPECS,
    [allowedGroups]
  )

  const { allRows, countsByGroup, squeezeRows } = useMemo(() => {
    const groups = data?.groups
    const out: TaggedCotRow[] = []
    const counts: Record<I096CotAssetGroupKey, number> = {
      rates: 0,
      equities_vol: 0,
      fx: 0,
      metals: 0,
      energy: 0,
      crypto: 0
    }
    if (groups) {
      for (const spec of GROUP_SPECS) {
        const list = groups[spec.key] ?? []
        counts[spec.key] = list.length
        for (const row of list) {
          out.push({ ...row, group: spec.key })
        }
      }
    }
    const sq = out.filter(
      (r) =>
        BASIS_TRADE_INSTRUMENTS.has(r.instrument.toUpperCase()) &&
        isNum(r.z_3y) &&
        r.z_3y <= -1.5
    )
    return { allRows: out, countsByGroup: counts, squeezeRows: sq }
  }, [data])

  const visibleRows = useMemo(() => {
    const allowedSet =
      allowedGroups && allowedGroups.length > 0 ? new Set(allowedGroups) : null
    const base =
      filter === "all"
        ? allowedSet
          ? allRows.filter((r) => allowedSet.has(r.group))
          : allRows
        : allRows.filter((r) => r.group === filter)
    return [...base].sort((a, b) => Math.abs(b.z_3y ?? 0) - Math.abs(a.z_3y ?? 0))
  }, [allRows, filter, allowedGroups])

  const totalCount = data?.total_contracts ?? allRows.length
  const crowdedCount =
    data?.crowded_count ??
    allRows.filter((r) => crowdDirection(r) !== "neutral").length
  const hasRatesVisible = isLockedSingleGroup
    ? cotGroupFilter === "rates"
    : visibleGroupSpecs.some((g) => g.key === "rates")
  const showRedSqueezeAlert = Boolean(data?.basis_trade_squeeze) && hasRatesVisible
  const showAmberCrowdedUst =
    !data?.basis_trade_squeeze &&
    (squeezeRows.length > 0 || crowdedUstInstruments.length > 0) &&
    hasRatesVisible
  const countTagId = totalCount > 0 ? `${totalCount}-Kontrak` : "Multi-Kontrak"
  const countTagEn = totalCount > 0 ? `${totalCount}-Contract` : "Multi-Contract"

  return (
    <FunnelPanel
      title={
        isId
          ? `Matriks COT Multi-Aset ${countTagId} (3Y Futures-Only Z-Score & Basis-Trade)`
          : `${countTagEn} Multi-Asset COT Matrix (3Y Futures-Only Z-Score & Basis-Trade)`
      }
      stage="LOCAL"
      glossaryKey="cot_leveraged_funds"
      asOfUtc={data?.as_of ?? asOfUtc}
      beginnerSummary={
        isId
          ? `Menampilkan posisi spekulan CFTC (3Y Futures-Only) untuk ${totalCount > 0 ? `seluruh ${totalCount}` : "seluruh"} kontrak lintas Suku Bunga, Ekuitas, FX, Logam, Energi, dan Kripto. Z-score >= +1.5σ menandakan Crowded Long (rawan pullback), sedangkan <= -1.5σ menandakan Crowded Short (rawan short-squeeze). Peringatan Basis-Trade merah aktif saat short ekstrem UST (ZN/ZB/UB) dibarengi stres pendanaan repo.`
          : `Displays CFTC speculator positioning (3Y Futures-Only) across all ${totalCount > 0 ? totalCount : "tracked"} contracts spanning Rates, Equities & Vol, FX, Metals, Energy, and Crypto. Z-scores >= +1.5σ flag Crowded Long (shakeout risk) while <= -1.5σ flag Crowded Short (squeeze asymmetry). The red Basis-Trade Squeeze alert triggers when extreme Treasury shorts (ZN/ZB/UB) coincide with repo funding stress.`
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="phi">
            {totalCount} {isId ? "Kontrak" : "Contracts"}
          </Badge>
          <Badge variant={crowdedCount > 0 ? "warn" : "secondary"}>
            {crowdedCount} {isId ? "Crowded (|z|>=1.5)" : "Crowded (|z|>=1.5)"}
          </Badge>
          {hasRatesVisible && crowdedUstInstruments.length > 0 && (
            <Badge variant={data?.basis_trade_squeeze ? "loss" : "warn"}>
              {isId ? "UST Crowded" : "Crowded UST"}: {crowdedUstInstruments.join(", ")}
            </Badge>
          )}
        </div>
      }
    >
      {allRows.length === 0 ? (
        <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId
            ? `Menunggu sinkronisasi matriks COT ${countTagId} dari pipeline server.`
            : `Awaiting ${countTagEn} COT matrix synchronization from server pipeline.`}
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          {showRedSqueezeAlert && (
            <div className="flex flex-wrap items-start justify-between gap-2 rounded-[4px] border border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/35 px-3 py-2">
              <div className="flex items-start gap-2">
                <Warning
                  size={16}
                  weight="fill"
                  className="mt-0.5 shrink-0 text-[var(--semantic-loss)]"
                />
                <div className="space-y-0.5">
                  <div className="font-mono-num text-[11px] font-semibold text-[var(--semantic-loss)] uppercase">
                    {isId
                      ? "Peringatan Treasury Basis-Trade Squeeze (Short Ekstrem UST)"
                      : "Treasury Basis-Trade Squeeze Alert (Extreme UST Shorts)"}
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    {isId
                      ? "Leveraged funds berada pada posisi short ekstrem di futures US Treasury (ZN/ZB/UB <= -1.5σ) disertai stres pendanaan repo. Reli obligasi mendadak dapat memicu deleveraging paksa."
                      : "Leveraged funds are at extreme shorts in US Treasury futures (ZN/ZB/UB <= -1.5σ) alongside repo funding stress. Bond rallies can trigger forced basis-trade unwinds."}
                  </div>
                </div>
              </div>
              {(squeezeRows.length > 0 || crowdedUstInstruments.length > 0) && (
                <div className="flex flex-wrap items-center gap-1">
                  {squeezeRows.length > 0
                    ? squeezeRows.map((r) => (
                        <Badge key={r.code} variant="loss">
                          <span>
                            {r.instrument} {fmtSigned(r.z_3y, 2)}
                            <span className="normal-case">σ</span>
                          </span>
                        </Badge>
                      ))
                    : crowdedUstInstruments.map((inst) => (
                        <Badge key={inst} variant="loss">
                          {inst}
                        </Badge>
                      ))}
                </div>
              )}
            </div>
          )}

          {showAmberCrowdedUst && (
            <div className="flex flex-wrap items-start justify-between gap-2 rounded-[4px] border border-[var(--semantic-warn)]/45 bg-[var(--semantic-warn-soft)]/30 px-3 py-2">
              <div className="flex items-start gap-2">
                <Warning
                  size={16}
                  weight="fill"
                  className="mt-0.5 shrink-0 text-[var(--semantic-warn)]"
                />
                <div className="space-y-0.5">
                  <div className="font-mono-num text-[11px] font-semibold text-[var(--semantic-warn)] uppercase">
                    {isId
                      ? "Crowded UST Shorts (Repo Calm) · Waspada Basis-Trade"
                      : "Crowded UST Shorts (Repo Calm)"}
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    {isId
                      ? "Leveraged funds padat di sisi short US Treasury (ZN/ZB/UB <= -1.5σ), namun pasar repo masih tenang. Pantau spread repo sebelum mengonfirmasi squeeze aktif."
                      : "Leveraged funds hold crowded shorts in US Treasury futures (ZN/ZB/UB <= -1.5σ), while repo funding remains calm. Monitor repo spreads for active squeeze confirmation."}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {squeezeRows.length > 0
                  ? squeezeRows.map((r) => (
                      <Badge key={r.code} variant="warn">
                        <span>
                          {r.instrument} {fmtSigned(r.z_3y, 2)}
                          <span className="normal-case">σ</span>
                        </span>
                      </Badge>
                    ))
                  : crowdedUstInstruments.map((inst) => (
                      <Badge key={inst} variant="warn">
                        {inst}
                      </Badge>
                    ))}
              </div>
            </div>
          )}

          {!isLockedSingleGroup && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(!allowedGroups || allowedGroups.length > 1) && (
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 py-0.5 text-[10px] uppercase transition-colors sm:min-h-6"
                  style={{
                    background: filter === "all" ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                    color: filter === "all" ? "var(--accent-phi)" : "var(--ink-secondary)",
                    borderColor: filter === "all" ? "var(--accent-phi)" : "var(--border-subtle)"
                  }}
                >
                  {isId ? `Semua (${visibleGroupSpecs.reduce((a, g) => a + countsByGroup[g.key], 0)})` : `All (${visibleGroupSpecs.reduce((a, g) => a + countsByGroup[g.key], 0)})`}
                </button>
              )}
              {visibleGroupSpecs.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setFilter(g.key)}
                  className="font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 py-0.5 text-[10px] uppercase transition-colors sm:min-h-6"
                  style={{
                    background: filter === g.key ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                    color: filter === g.key ? "var(--accent-phi)" : "var(--ink-secondary)",
                    borderColor: filter === g.key ? "var(--accent-phi)" : "var(--border-subtle)"
                  }}
                >
                  {isId ? g.labelId : g.labelEn} ({countsByGroup[g.key]})
                </button>
              ))}
            </div>
          )}

          <div className="overflow-x-auto rounded-[4px] border border-border">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="px-2.5 py-1.5">{isId ? "Kontrak" : "Contract"}</th>
                  <th className="px-2 py-1.5">{isId ? "Kelas" : "Class"}</th>
                  <th className="px-2 py-1.5">{isId ? "Laporan" : "Report"}</th>
                  <th className="px-2 py-1.5 text-right">Net</th>
                  <th className="px-2 py-1.5 text-right">% OI</th>
                  <th className="px-2 py-1.5">
                    3Y Futures-Only Z (<span className="normal-case">−3σ · +3σ</span>)
                  </th>
                  <th className="px-2 py-1.5">{isId ? "Status" : "Crowding"}</th>
                  <th className="px-2 py-1.5 text-right">Top4</th>
                  <th className="px-2 py-1.5 text-right">{isId ? "Tgl Selasa" : "As-Of"}</th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-border/60">
                {visibleRows.map((row) => {
                  const dir = crowdDirection(row)
                  const selected = activeEntity === row.code
                  return (
                    <tr
                      key={row.code}
                      tabIndex={onSelectContract ? 0 : undefined}
                      onClick={onSelectContract ? () => onSelectContract(row.code) : undefined}
                      onKeyDown={
                        onSelectContract
                          ? (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault()
                                onSelectContract(row.code)
                              }
                            }
                          : undefined
                      }
                      className={
                        onSelectContract
                          ? "cursor-pointer transition-colors hover:bg-secondary/60 focus-visible:bg-secondary/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-phi)]"
                          : undefined
                      }
                      style={selected ? { background: "var(--accent-phi-soft)" } : undefined}
                    >
                      <td className="px-2.5 py-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[var(--accent-phi)]">
                            {row.instrument}
                          </span>
                          <span className="truncate font-sans text-[11px] text-foreground">
                            {row.name && row.name !== row.code && !/^\d/.test(row.name.trim())
                              ? row.name
                              : (COT_CONTRACT_LABELS[row.code] ?? row.name ?? row.code)}
                          </span>
                        </div>
                        <div className="text-[9px] text-[var(--ink-muted)]">{row.code}</div>
                      </td>
                      <td className="px-2 py-1.5 text-[10px] text-[var(--ink-secondary)]">
                        {groupLabel(row.group, isId)}
                      </td>
                      <td className="px-2 py-1.5 text-[10px] text-[var(--ink-muted)]">
                        {humanizeFlowToken(row.report_type)}
                      </td>
                      <td
                        className="px-2 py-1.5 text-right font-semibold"
                        style={{
                          color:
                            isNum(row.net) && row.net !== 0
                              ? row.net > 0
                                ? "var(--semantic-profit)"
                                : "var(--semantic-loss)"
                              : "var(--ink-muted)"
                        }}
                      >
                        {fmtNet(row.net)}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                        {fmtSigned(row.pct_oi, 1, "%")}
                      </td>
                      <td className="px-2 py-1.5">
                        <ZScoreHeatbar z={row.z_3y} />
                      </td>
                      <td className="px-2 py-1.5">
                        {dir === "long" ? (
                          <Badge variant="loss">
                            {isId ? "Crowded Long" : "Crowded Long"}
                          </Badge>
                        ) : dir === "short" ? (
                          <Badge variant="profit">
                            {isId ? "Crowded Short" : "Crowded Short"}
                          </Badge>
                        ) : (
                          <Badge variant="outline">
                            {isId ? "Netral" : "Balanced"}
                          </Badge>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                        {isNum(row.conc_top4) ? `${row.conc_top4.toFixed(1)}%` : "—"}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[10px] text-[var(--ink-muted)]">
                        <div>{(row.ts ?? "—").slice(0, 10)}</div>
                        {row.release_ts && (
                          <div className="text-[9px]">Rel {row.release_ts.slice(0, 10)}</div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </FunnelPanel>
  )
}
