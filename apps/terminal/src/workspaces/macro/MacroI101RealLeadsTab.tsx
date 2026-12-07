import { useMemo } from "react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { useChartPalette } from "@/lib/chartPalette"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import {
  fmtFixed,
  fmtSigned,
  isNum,
  type EcbWageTrackerPayload,
  type FredMacroAdditionsPayload,
  type RegionalFedMfg5Payload,
  type ZillowZoriPayload
} from "./useMacroExpansionData"

const DISTRICT_META: readonly { readonly key: string; readonly label: string; readonly fallbackSid: string }[] = [
  { key: "empire", label: "Empire (NY)", fallbackSid: "NYFED:ESMS_HEADLINE" },
  { key: "philly", label: "Philly Fed", fallbackSid: "FRED:GACDFSA066MSFRBPHI" },
  { key: "dallas", label: "Dallas Fed", fallbackSid: "FRED:BACTSAMFRBDAL" },
  { key: "richmond", label: "Richmond Fed", fallbackSid: "RICHMOND:MFG_COMPOSITE" },
  { key: "kansasCity", label: "Kansas City", fallbackSid: "KCFED:MFG_COMPOSITE" }
]

function deltaToneColor(v: number | null | undefined): string {
  if (!isNum(v) || Math.abs(v) < 0.5) return "var(--ink-secondary)"
  return v > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)"
}

function formatUnitSuffix(unit: string | null | undefined): string {
  const u = (unit ?? "").trim()
  if (!u) return ""
  if (u === "%" || u.toLowerCase() === "pct") return "%"
  return ` ${u}`
}

interface RealLeadsTabProps {
  readonly isId: boolean
  readonly regionalFed: RegionalFedMfg5Payload | null | undefined
  readonly fredAdd: FredMacroAdditionsPayload | null | undefined
  readonly zori: ZillowZoriPayload | null | undefined
  readonly ecbEwt: EcbWageTrackerPayload | null | undefined
}

export function MacroI101RealLeadsTab({
  isId,
  regionalFed,
  fredAdd,
  zori,
  ecbEwt
}: RealLeadsTabProps) {
  const { theme, openSeriesProvenance } = useTerminal()
  const palette = useChartPalette(theme)

  const regHist = useMemo(() => [...(regionalFed?.history ?? [])], [regionalFed?.history])
  const cccHist = useMemo(() => [...(fredAdd?.cccMinusBbOas?.history ?? [])], [fredAdd?.cccMinusBbOas?.history])
  const zoriHist = useMemo(() => [...(zori?.history ?? [])], [zori?.history])
  const ewtRealHist = useMemo(() => [...(ecbEwt?.realizedHistory ?? [])], [ecbEwt?.realizedHistory])
  const ewtForward = ecbEwt?.forwardGuidance ?? []
  const ccc = fredAdd?.cccMinusBbOas ?? null

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[4px] border border-border bg-secondary/40 p-3 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => openSeriesProvenance("DIY:REGIONAL_FED_MFG_5")}
              className="cursor-pointer font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase hover:underline"
            >
              {isId ? "Komposit Manufaktur 5-Distrik Fed Regional" : "5-District Regional Fed Manufacturing Composite"}
            </button>
            <Badge
              variant={
                isNum(regionalFed?.latestComposite)
                  ? regionalFed.latestComposite >= 0.5
                    ? "profit"
                    : regionalFed.latestComposite <= -0.5
                      ? "loss"
                      : "outline"
                  : "outline"
              }
            >
              {fmtSigned(regionalFed?.latestComposite, 1)} idx ({regionalFed?.districtCount ?? 0}/5)
            </Badge>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {DISTRICT_META.map((d) => {
              const row = regionalFed?.districts?.[d.key]
              const sid = row?.seriesId ?? d.fallbackSid
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => openSeriesProvenance(sid)}
                  className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
                >
                  <div className="truncate text-[10px] text-[var(--ink-muted)]">{d.label}</div>
                  <div
                    className="font-mono-num mt-0.5 text-sm font-semibold"
                    style={{ color: deltaToneColor(row?.value) }}
                  >
                    {fmtSigned(row?.value, 1)}
                  </div>
                  <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{row?.ts ?? "—"}</div>
                </button>
              )
            })}
          </div>

          {regionalFed?.subcomponents && Object.keys(regionalFed.subcomponents).length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {Object.entries(regionalFed.subcomponents).map(([sid, sc]) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => openSeriesProvenance(sid)}
                  className="font-mono-num cursor-pointer rounded-[3px] border border-border bg-background/70 px-1.5 py-0.5 text-[9px] text-[var(--ink-secondary)] hover:border-[var(--accent-phi)]"
                >
                  {sid.replace("RICHMOND:MFG_", "RIC ").replace("KCFED:MFG_", "KC ")}:{" "}
                  <strong className="text-foreground">{fmtSigned(sc.value, 1)}</strong>
                </button>
              ))}
            </div>
          )}

          {regHist.length >= 2 && (
            <div className="mt-3 h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={regHist} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                  <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={34} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Area type="monotone" dataKey="value" name="5-Fed Mfg Composite" stroke={palette.blue} fill={palette.blueFill} strokeWidth={1.8} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/40 p-3 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              FRED WEI · STLENI · HY Quality (CCC − BB OAS)
            </span>
            {isNum(ccc?.z252d) && (
              <Badge variant={ccc.z252d >= 1.5 ? "loss" : ccc.z252d <= -0.5 ? "profit" : "outline"}>
                CCC−BB z({ccc.zWindowDays ?? 252}D) {fmtSigned(ccc.z252d, 2)}
              </Badge>
            )}
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => openSeriesProvenance(ccc?.seriesId ?? "DIY:HY_CCC_BB_SPREAD")}
              className="cursor-pointer rounded-[4px] border border-[var(--accent-phi)]/40 bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">CCC − BB HY Spread</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                {fmtFixed(ccc?.valuePct, 2, "%")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{ccc?.asOf ?? "—"}</div>
            </button>

            {(fredAdd?.series ?? []).map((item) => (
              <button
                key={item.seriesId}
                type="button"
                onClick={() => openSeriesProvenance(item.seriesId)}
                className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
              >
                <div className="truncate text-[10px] text-[var(--ink-muted)]" title={item.label}>
                  {item.label}
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                  {fmtFixed(item.value, 2, formatUnitSuffix(item.unit))}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{item.ts}</div>
              </button>
            ))}
          </div>

          {cccHist.length >= 2 && (
            <div className="mt-3 h-32 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cccHist} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                  <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                  <Area type="monotone" dataKey="value" name="CCC − BB OAS (%)" stroke={palette.rose} fill={palette.roseFill} strokeWidth={1.8} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="mt-2 rounded-[4px] border border-[var(--semantic-warn)]/35 bg-[var(--semantic-warn-soft)]/25 px-2.5 py-1.5 text-[10px] leading-snug text-[var(--ink-secondary)]">
            <span className="font-mono-num mr-1 font-semibold text-[var(--semantic-warn)] uppercase">
              ICE 3Y Window:
            </span>
            {ccc?.licenseNote ??
              (isId
                ? "Histori ICE BofA OAS di FRED terpotong lisensi 3 tahun bergulir; z-score memakai jendela 252 hari."
                : "ICE BofA OAS history is 3Y rolling-truncated on FRED; 252D z-window applied.")}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[4px] border border-border bg-secondary/40 p-3 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              {isId ? "Zillow ZORI Sewa Nasional AS (Lead Shelter 9–12B)" : "Zillow ZORI National US Rent (9–12M Shelter CPI Lead)"}
            </span>
            {zori?.asOf && <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">{zori.asOf}</span>}
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => openSeriesProvenance("ZILLOW:US_ZORI")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">ZORI Level</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                {isNum(zori?.latestUsd) ? `$${zori.latestUsd.toFixed(0)}` : "—"}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">USD/mo</div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("ZILLOW:US_ZORI_YOY_PCT")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">ZORI YoY</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
                {fmtFixed(zori?.yoyPct, 2, "%")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">12M %</div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance("ZILLOW:US_ZORI_3M_ANN_PCT")}
              className="cursor-pointer rounded-[4px] border border-border bg-secondary p-2 text-left hover:border-[var(--accent-phi)]"
            >
              <div className="text-[10px] text-[var(--ink-muted)]">3M Ann.</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--accent-phi)]">
                {fmtFixed(zori?.ann3mPct, 2, "%")}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">Momentum</div>
            </button>
          </div>

          {zoriHist.length >= 2 && (
            <div className="mt-3 h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={zoriHist} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={22} />
                  <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={36} />
                  <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Line type="monotone" dataKey="yoyPct" name="ZORI YoY (%)" stroke={palette.gold} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                  <Line type="monotone" dataKey="ann3mPct" name="ZORI 3M Ann (%)" stroke={palette.violet} strokeWidth={1.6} dot={false} connectNulls isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="mt-2 text-[10px] text-[var(--ink-muted)]">
            {zori?.shelterLeadNote ??
              (isId
                ? "Zillow ZORI Nasional AS (RegionID 102001) mendahului inflasi CPI Shelter sekitar 9–12 bulan."
                : "US National ZORI (RegionID 102001) leads CPI Shelter by 9–12 months.")}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-secondary/40 p-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              {isId ? "ECB Wage Tracker (EWT) · Pemisahan Ketat PIT" : "ECB Wage Tracker (EWT) · Strict PIT Split"}
            </span>
            <Badge variant="phi">
              {isId ? "Terealisasi (≤ hari ini) vs Kontrak Maju (> hari ini)" : "Realized (≤ today) vs Forward (> today)"}
            </Badge>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-[4px] border border-border bg-background/60 p-2.5">
              <div className="mb-2 flex items-center justify-between gap-1">
                <span className="font-mono-num text-[10px] font-semibold text-foreground uppercase">
                  {isId ? "1 · Histori Terealisasi (ts ≤ hari ini)" : "1 · Realized History (ts ≤ today)"}
                </span>
                <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                  {ecbEwt?.realizedLatest?.ts ?? "—"}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                {[
                  { sid: "ECB:EWT_INWS_YOY", lbl: "INWS", val: ecbEwt?.realizedLatest?.inws },
                  { sid: "ECB:EWT_INWX_YOY", lbl: "INWX", val: ecbEwt?.realizedLatest?.inwx },
                  { sid: "ECB:EWT_INWR_YOY", lbl: "INWR", val: ecbEwt?.realizedLatest?.inwr }
                ].map((m) => (
                  <button
                    key={m.sid}
                    type="button"
                    onClick={() => openSeriesProvenance(m.sid)}
                    className="cursor-pointer rounded-[3px] border border-border bg-secondary p-1.5 text-left hover:border-[var(--accent-phi)]"
                  >
                    <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">{m.lbl}</div>
                    <div className="font-mono-num text-xs font-semibold text-foreground">
                      {fmtFixed(m.val, 2, "%")}
                    </div>
                  </button>
                ))}
              </div>
              {ewtRealHist.length >= 2 && (
                <div className="mt-2.5 h-32 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={ewtRealHist} margin={{ left: 0, right: 6, top: 4, bottom: 0 }}>
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 9 }} minTickGap={20} />
                      <YAxis unit="%" tick={{ fill: "var(--ink-muted)", fontSize: 9 }} width={34} />
                      <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                      <Line type="monotone" dataKey="inws" name="INWS (%)" stroke={palette.blue} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                      <Line type="monotone" dataKey="inwx" name="INWX (%)" stroke={palette.amber} strokeWidth={1.5} dot={false} connectNulls isAnimationActive={false} />
                      <Line type="monotone" dataKey="inwr" name="INWR (%)" stroke={palette.emerald} strokeWidth={1.5} dot={false} connectNulls isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-[4px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/15 p-2.5">
              <div className="mb-2 flex items-center justify-between gap-1">
                <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
                  {isId ? "2 · Panduan Kontrak Maju (ts > hari ini)" : "2 · Forward Signed-Contract Guidance (ts > today)"}
                </span>
                <Badge variant="outline">{ewtForward.length} mo</Badge>
              </div>
              {ewtForward.length > 0 ? (
                <div className="max-h-44 overflow-auto rounded-[3px] border border-border bg-background/70">
                  <table className="w-full text-left font-mono-num text-[10px]">
                    <thead className="sticky top-0 bg-secondary">
                      <tr className="border-b border-border text-[9px] text-[var(--ink-muted)] uppercase">
                        <th className="px-2 py-1">{isId ? "Bulan" : "Month"}</th>
                        <th className="px-1.5 py-1 text-right">INWS</th>
                        <th className="px-1.5 py-1 text-right">INWX</th>
                        <th className="px-1.5 py-1 text-right">INWR</th>
                        <th className="px-1.5 py-1 text-right">Cov%</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {ewtForward.map((fw) => (
                        <tr key={fw.ts}>
                          <td className="px-2 py-1 text-foreground">{fw.ts.slice(0, 7)}</td>
                          <td className="px-1.5 py-1 text-right font-semibold text-[var(--accent-phi)]">
                            {fmtFixed(fw.inws, 2, "%")}
                          </td>
                          <td className="px-1.5 py-1 text-right text-[var(--ink-secondary)]">
                            {fmtFixed(fw.inwx, 2, "%")}
                          </td>
                          <td className="px-1.5 py-1 text-right text-[var(--ink-secondary)]">
                            {fmtFixed(fw.inwr, 2, "%")}
                          </td>
                          <td className="px-1.5 py-1 text-right text-[var(--ink-muted)]">
                            {fmtFixed(fw.coveragePct, 0, "%")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="hairline-subtle flex h-36 items-center justify-center px-2 text-center text-[11px] text-[var(--ink-muted)]">
                  {isId
                    ? "Belum ada titik panduan kontrak maju EWT (ts > hari ini)."
                    : "No forward signed-contract EWT guidance rows (ts > today) available."}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
