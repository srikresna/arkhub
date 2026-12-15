import { useState } from "react"
import { CaretDown, CaretRight } from "@phosphor-icons/react"
import { useQuery } from "@tanstack/react-query"
import type { WatchDeskLedgerCell } from "@phark/shared"
import { watchApi } from "@/lib/api"

const KEY_LABEL: Readonly<Record<string, readonly [string, string]>> = {
  GO: ["SIAP", "READY"],
  CAUTION: ["HATI-HATI", "CAUTION"],
  STOP: ["STOP", "STOP"],
  OFF: ["OFF", "OFF"],
  UNKNOWN: ["tanpa snapshot / tanpa status", "no snapshot / no status"],
  STRETCHED_WITH: ["entry searah gerak ≥1,5σ (mengejar)", "entry with a ≥1.5σ move (chasing)"],
  STRETCHED_AGAINST: ["entry melawan gerak ≥1,5σ (fade)", "entry against a ≥1.5σ move (fade)"],
  NOT_STRETCHED: ["gerak < 1,5σ", "move < 1.5σ"],
  WITHIN_60M: ["event ≤60 mnt (atau ≤15 mnt lalu)", "event ≤60 min (or ≤15 min ago)"],
  CLEAR: ["tanpa event dekat", "no nearby event"]
}

function labelFor(key: string, isId: boolean): string {
  const label = KEY_LABEL[key]
  return label ? (isId ? label[0] : label[1]) : key
}

function pct(value: number | null): string {
  return value === null ? "—" : `${(value * 100).toFixed(0)}%`
}

function r2(value: number | null): string {
  return value === null ? "—" : `${value >= 0 ? "+" : ""}${value.toFixed(2)}R`
}

export function LedgerTable({
  title,
  cells,
  minN,
  isId
}: {
  readonly title: string
  readonly cells: readonly WatchDeskLedgerCell[]
  readonly minN: number
  readonly isId: boolean
}) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full border-collapse font-mono-num text-[10px]">
        <caption className="pb-1 text-left text-[9px] tracking-wider text-[var(--ink-muted)] uppercase">{title}</caption>
        <thead>
          <tr className="border-b border-border text-[9px] text-[var(--ink-muted)]">
            <th scope="col" className="py-1 pr-2 text-left font-normal">{isId ? "Kelompok" : "Bucket"}</th>
            <th scope="col" className="px-1 py-1 text-right font-normal">n</th>
            <th scope="col" className="px-1 py-1 text-right font-normal">{isId ? "Menang (CI95)" : "Win (CI95)"}</th>
            <th scope="col" className="px-1 py-1 text-right font-normal">{isId ? "Rata-rata R (CI95)" : "Avg R (CI95)"}</th>
            <th scope="col" className="py-1 pl-1 text-right font-normal">ΣR</th>
          </tr>
        </thead>
        <tbody>
          {cells.map((cell) => (
            <tr key={cell.key} className="border-b border-border/50 text-[var(--ink-secondary)]">
              <th scope="row" className="py-1 pr-2 text-left font-normal text-[var(--ink-primary)]">
                {labelFor(cell.key, isId)}
              </th>
              <td className="px-1 py-1 text-right">{cell.n}</td>
              {cell.n === 0 ? (
                <td colSpan={3} className="py-1 pl-1 text-right text-[var(--ink-muted)]">—</td>
              ) : cell.n < minN ? (
                <td colSpan={3} className="py-1 pl-1 text-right text-[var(--ink-muted)]">
                  {isId ? `belum cukup data (n<${minN}) · ΣR ${r2(cell.sumR)}` : `not enough data (n<${minN}) · ΣR ${r2(cell.sumR)}`}
                </td>
              ) : (
                <>
                  <td className="px-1 py-1 text-right">
                    {pct(cell.winRate)} <span className="text-[var(--ink-muted)]">({pct(cell.winRateLo)}–{pct(cell.winRateHi)})</span>
                  </td>
                  <td className="px-1 py-1 text-right">
                    {r2(cell.avgR)} <span className="text-[var(--ink-muted)]">({r2(cell.avgRLo)} – {r2(cell.avgRHi)})</span>
                  </td>
                  <td className="py-1 pl-1 text-right">{r2(cell.sumR)}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function DailyDeskLedgerPanel({ isId }: { readonly isId: boolean }) {
  const [open, setOpen] = useState(false)
  const ledgerQuery = useQuery({
    queryKey: ["watch", "intraday", "desk-ledger"],
    queryFn: () => watchApi.intradayDeskLedger(),
    enabled: open,
    staleTime: 5 * 60_000,
    retry: false
  })
  const ledger = ledgerQuery.data ?? null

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
          <span>{isId ? "Kalibrasi status" : "Status calibration"}</span>
        </button>
        {ledger ? (
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "trade tertutup bersnapshot" : "closed trades with snapshot"} {ledger.withSnapshot}/{ledger.totalClosed}
          </span>
        ) : null}
      </div>
      {open ? (
        <div className="space-y-3 border-t border-border/70 px-3 py-2.5 text-[11px]">
          <p className="text-[10px] text-[var(--ink-secondary)]">
            {isId
              ? "Hasil trade jurnal (sejak 15 Des 2026) dikelompokkan menurut status desk saat entry. Tujuannya menguji apakah aturan SIAP/HATI-HATI/STOP benar-benar memisahkan hasil. Kesimpulan baru layak setelah n ≥ 20 per kelompok."
              : "Journal trade outcomes (since 15 Dec 2026) grouped by the desk status at entry, to test whether the READY/CAUTION/STOP rules actually separate outcomes. Conclusions need n ≥ 20 per bucket."}
          </p>
          {ledgerQuery.isPending ? (
            <p className="text-[10px] text-[var(--ink-muted)]">{isId ? "memuat ledger…" : "loading ledger…"}</p>
          ) : ledgerQuery.isError || !ledger ? (
            <p className="text-[10px] text-[var(--semantic-loss)]">
              — · {isId ? "ledger gagal dimuat" : "ledger failed to load"}
            </p>
          ) : ledger.totalClosed === 0 ? (
            <p className="text-[10px] text-[var(--ink-muted)]">
              — · {isId ? "belum ada trade tertutup dengan nilai R sejak 15 Des 2026" : "no closed trades with an R value since 15 Dec 2026"}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <LedgerTable title={isId ? "Status saat entry" : "Status at entry"} cells={ledger.byTone} minN={ledger.minNForInference} isId={isId} />
              <LedgerTable title={isId ? "Peregangan (Δσ)" : "Stretch (Δσ)"} cells={ledger.byStretch} minN={ledger.minNForInference} isId={isId} />
              <LedgerTable title={isId ? "Range terpakai" : "Range used"} cells={ledger.byRangeBucket} minN={ledger.minNForInference} isId={isId} />
              <LedgerTable title={isId ? "Jarak ke event" : "Event proximity"} cells={ledger.byEventProximity} minN={ledger.minNForInference} isId={isId} />
            </div>
          )}
        </div>
      ) : null}
    </section>
  )
}
