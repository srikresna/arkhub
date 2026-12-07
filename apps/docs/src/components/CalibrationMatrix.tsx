import { useMemo, useState } from "react"

export interface ImpactAssetRow {
  symbol: string
  group: string
  best_horizon: number
  long_n_signals: number
  long_win_rate: number
  before_20d_sharpe: number
  after_20d_sharpe: number
  before_20d_ic: number
  after_20d_ic: number
  after_20d_hac_p: number
  before_20d_max_dd: number
  after_20d_max_dd: number
  status: string
  note_id: string
  note_en: string
}

interface CalibrationMatrixProps {
  rows: ImpactAssetRow[]
  lang: "id" | "en"
}

const GROUPS = ["ALL", "INDICES", "CRYPTO", "FX", "ENERGY", "METALS"] as const

function formatSigned(value: number, digits = 2): string {
  const fixed = value.toFixed(digits)
  return value >= 0 ? `+${fixed}` : fixed
}

function statusClass(status: string): string {
  if (status === "CONFIRMED_EDGE") {
    return "ark-badge ark-badge-profit"
  }
  if (status === "IMPROVED") {
    return "ark-badge ark-badge-accent"
  }
  if (status === "NOISE") {
    return "ark-badge ark-badge-loss"
  }
  return "ark-badge"
}

export function CalibrationMatrix({ rows, lang }: CalibrationMatrixProps) {
  const [group, setGroup] = useState<string>("ALL")
  const [activeMetric, setActiveMetric] = useState<"n" | "hac" | "maxdd" | null>(null)

  const metricDescriptions = useMemo(
    () => ({
      n:
        lang === "en"
          ? "Number of historical signal observations"
          : "Jumlah observasi sinyal historis",
      hac:
        lang === "en"
          ? "Newey-West autocorrelation and heteroskedasticity-adjusted p-value"
          : "Nilai-p Newey-West HAC (tahan autokorelasi dan heteroskedastisitas)",
      maxdd:
        lang === "en"
          ? "Maximum historical peak-to-trough drawdown"
          : "Penurunan maksimum dari puncak ke lembah historis",
    }),
    [lang],
  )

  const filtered = useMemo(() => {
    if (group === "ALL") {
      return rows
    }
    return rows.filter((r) => r.group === group)
  }, [rows, group])

  return (
    <div className="not-content">
      <div className="ark-filter-row">
        {GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            className="ark-filter-btn"
            data-active={group === g ? "true" : "false"}
            onClick={() => setGroup(g)}
          >
            {g === "ALL" ? (lang === "en" ? `All (${rows.length})` : `Semua (${rows.length})`) : g}
          </button>
        ))}
      </div>

      <p className="ark-scroll-hint">
        {lang === "en"
          ? "Scroll horizontally to inspect all 9 columns →"
          : "Geser horizontal untuk melihat semua 9 kolom →"}
      </p>

      <div className="ark-table-scroll">
        <table>
          <thead>
            <tr>
              <th>{lang === "en" ? "Asset" : "Aset"}</th>
              <th>{lang === "en" ? "Group" : "Grup"}</th>
              <th>{lang === "en" ? "Status" : "Status"}</th>
              <th>
                <button
                  type="button"
                  className="ark-th-help"
                  aria-describedby="ark-cal-desc-n"
                  onFocus={() => setActiveMetric("n")}
                  onBlur={() => setActiveMetric(null)}
                  onMouseEnter={() => setActiveMetric("n")}
                  onMouseLeave={() => setActiveMetric(null)}
                  onClick={() => setActiveMetric((prev) => (prev === "n" ? null : "n"))}
                >
                  n
                </button>
              </th>
              <th>{lang === "en" ? "20d Sharpe (Before → After)" : "Sharpe 20d (Sebelum → Sesudah)"}</th>
              <th>{lang === "en" ? "20d IC" : "IC 20d"}</th>
              <th>
                <button
                  type="button"
                  className="ark-th-help"
                  aria-describedby="ark-cal-desc-hac"
                  onFocus={() => setActiveMetric("hac")}
                  onBlur={() => setActiveMetric(null)}
                  onMouseEnter={() => setActiveMetric("hac")}
                  onMouseLeave={() => setActiveMetric(null)}
                  onClick={() => setActiveMetric((prev) => (prev === "hac" ? null : "hac"))}
                >
                  HAC p
                </button>
              </th>
              <th>
                <button
                  type="button"
                  className="ark-th-help"
                  aria-describedby="ark-cal-desc-maxdd"
                  onFocus={() => setActiveMetric("maxdd")}
                  onBlur={() => setActiveMetric(null)}
                  onMouseEnter={() => setActiveMetric("maxdd")}
                  onMouseLeave={() => setActiveMetric(null)}
                  onClick={() => setActiveMetric((prev) => (prev === "maxdd" ? null : "maxdd"))}
                >
                  MaxDD
                </button>
              </th>
              <th>{lang === "en" ? "Note" : "Catatan"}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={row.symbol}>
                <td>
                  <strong>{row.symbol}</strong>
                </td>
                <td>{row.group}</td>
                <td>
                  <span className={statusClass(row.status)}>{row.status}</span>
                </td>
                <td>{row.long_n_signals.toLocaleString("en-US")}</td>
                <td>
                  {formatSigned(row.before_20d_sharpe, 3)} → <strong>{formatSigned(row.after_20d_sharpe, 3)}</strong>
                </td>
                <td>
                  {formatSigned(row.before_20d_ic, 3)} → {formatSigned(row.after_20d_ic, 3)}
                </td>
                <td>{row.after_20d_hac_p.toFixed(4)}</td>
                <td>
                  {row.before_20d_max_dd.toFixed(1)}% → {row.after_20d_max_dd.toFixed(1)}%
                </td>
                <td>{lang === "en" ? row.note_en : row.note_id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="ark-table-legend">
        <div className="ark-table-legend-item" data-active={activeMetric === "n" ? "true" : "false"}>
          <dt className="ark-table-legend-term">n:</dt>
          <dd id="ark-cal-desc-n" style={{ margin: 0 }}>{metricDescriptions.n}</dd>
        </div>
        <div className="ark-table-legend-item" data-active={activeMetric === "hac" ? "true" : "false"}>
          <dt className="ark-table-legend-term">HAC p:</dt>
          <dd id="ark-cal-desc-hac" style={{ margin: 0 }}>{metricDescriptions.hac}</dd>
        </div>
        <div className="ark-table-legend-item" data-active={activeMetric === "maxdd" ? "true" : "false"}>
          <dt className="ark-table-legend-term">MaxDD:</dt>
          <dd id="ark-cal-desc-maxdd" style={{ margin: 0 }}>{metricDescriptions.maxdd}</dd>
        </div>
      </dl>
    </div>
  )
}
