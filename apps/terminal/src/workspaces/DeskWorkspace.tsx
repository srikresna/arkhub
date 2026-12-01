import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, SlidersHorizontal, WarningCircle } from "@phosphor-icons/react"
import type { WatchCandleInterval, WatchLiveQuote } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatPrice, formatSigned } from "@/lib/format"
import { useLiveQuotes } from "@/lib/liveQuotesStore"
import { useCryptoWsQuote } from "@/hooks/useCryptoWsQuote"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { QuantChart, type ChartPriceOverlay } from "@/components/charts/QuantChart"

interface DeskWorkspaceProps {
  readonly availableSymbols: readonly { readonly symbol: string; readonly isRealtimePlaybook: boolean }[]
}

function asNumber(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null
}

export function DeskWorkspace({ availableSymbols }: DeskWorkspaceProps) {
  const { activeSymbol, setActiveSymbol, theme, locale, timezone, cfdOffsets, setCfdOffset } = useTerminal()
  const [interval, setInterval] = useState<WatchCandleInterval>("5m")
  const [showSessionLevels, setShowSessionLevels] = useState(true)
  const [showValueArea, setShowValueArea] = useState(true)
  const [showPlaybookLines, setShowPlaybookLines] = useState(true)

  const currentOffset = Number(cfdOffsets[activeSymbol] ?? 0)
  const [offsetDraft, setOffsetDraft] = useState<string>(String(currentOffset))
  const liveQuotes = useLiveQuotes()
  const cryptoWsQuote = useCryptoWsQuote(activeSymbol, interval)

  const activeLiveTick = useMemo<WatchLiveQuote | null>(() => {
    const raw = cryptoWsQuote ?? liveQuotes[activeSymbol.toUpperCase()] ?? null
    if (!raw) return null
    if (currentOffset === 0) return raw
    return {
      ...raw,
      price: raw.price + currentOffset,
      open: typeof raw.open === "number" ? raw.open + currentOffset : raw.open,
      high: typeof raw.high === "number" ? raw.high + currentOffset : raw.high,
      low: typeof raw.low === "number" ? raw.low + currentOffset : raw.low
    }
  }, [cryptoWsQuote, liveQuotes, activeSymbol, currentOffset])

  const candlesQuery = useQuery({
    queryKey: ["watch", "candles", activeSymbol, interval, currentOffset],
    queryFn: () => watchApi.candles(activeSymbol, interval, 500, currentOffset)
  })

  const assetQuery = useQuery({
    queryKey: ["watch", "asset", activeSymbol],
    queryFn: () => watchApi.assetDesk(activeSymbol)
  })

  const isId = locale === "id"
  const levelsData = (assetQuery.data?.levels ?? null) as Record<string, unknown> | null
  const playbookData = (assetQuery.data?.playbook ?? null) as Record<string, unknown> | null

  const overlays = useMemo<ChartPriceOverlay[]>(() => {
    const list: ChartPriceOverlay[] = []
    const shift = (n: number | null) => (n !== null ? n + currentOffset : null)
    const outerLevels = (levelsData?.levels ?? levelsData ?? {}) as Record<string, unknown>
    const lv = (
      outerLevels.levels && typeof outerLevels.levels === "object"
        ? outerLevels.levels
        : outerLevels
    ) as Record<string, unknown>

    if (showSessionLevels) {
      for (const [k, label, color] of [
        ["PDH", "PDH", "#d4b26a"],
        ["PDL", "PDL", "#d4b26a"],
        ["ONH", "ONH", "#9898a2"],
        ["ONL", "ONL", "#9898a2"],
        ["IBH", "IBH", "#60a5fa"],
        ["IBL", "IBL", "#60a5fa"]
      ] as const) {
        const val = shift(asNumber(lv[k] ?? lv[k.toLowerCase()]))
        if (val !== null) list.push({ label, price: val, color, dashed: k.startsWith("ON") })
      }
    }

    if (showValueArea) {
      for (const [k, label, color] of [
        ["VAH", "VAH", "#a78bfa"],
        ["POC", "POC", "#fbbf24"],
        ["VAL", "VAL", "#a78bfa"],
        ["VWAP", "VWAP", "#38bdf8"]
      ] as const) {
        const val = shift(asNumber(lv[k] ?? lv[k.toLowerCase()]))
        if (val !== null) list.push({ label, price: val, color, dashed: k !== "POC" })
      }
    }

    if (showPlaybookLines && assetQuery.data?.signals) {
      const top = assetQuery.data.signals.find(
        (s) => s.status === "ACTIVE" || s.status === "PENDING_TRIGGER"
      )
      if (top) {
        const entry = shift(top.entryPrice)
        const sl = shift(top.stopLoss)
        const tp = shift(top.tp1)
        if (entry !== null) list.push({ label: `ENTRY (${top.direction})`, price: entry, color: "#f4f3ef" })
        if (sl !== null) list.push({ label: "SL", price: sl, color: "#f87171", dashed: true })
        if (tp !== null) list.push({ label: "TP1", price: tp, color: "#34d399", dashed: true })
      }
    }

    return list
  }, [levelsData, currentOffset, showSessionLevels, showValueArea, showPlaybookLines, assetQuery.data?.signals])

  const realtimeList = availableSymbols.filter((s) => s.isRealtimePlaybook)
  const delayedList = availableSymbols.filter((s) => !s.isRealtimePlaybook)
  const lastCandle = candlesQuery.data?.candles[candlesQuery.data.candles.length - 1]

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <aside className="hairline-panel flex flex-col gap-3 p-3 xl:col-span-2">
        <div>
          <div className="mb-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--semantic-profit)" }}>
            ◆ {isId ? "Realtime Playbook" : "Realtime Playbook"} ({realtimeList.length})
          </div>
          <div className="grid grid-cols-2 gap-1 xl:grid-cols-1">
            {realtimeList.map((item) => {
              const active = item.symbol === activeSymbol
              const lq = liveQuotes[item.symbol.toUpperCase()]
              const symOffset = Number(cfdOffsets[item.symbol] ?? 0)
              return (
                <button
                  key={item.symbol}
                  type="button"
                  onClick={() => {
                    setActiveSymbol(item.symbol)
                    setOffsetDraft(String(cfdOffsets[item.symbol] ?? 0))
                  }}
                  className="font-mono-num flex items-center justify-between rounded-[4px] px-2.5 py-1.5 text-xs font-medium"
                  style={{
                    background: active ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                    color: active ? "var(--accent-phi)" : "var(--ink-primary)",
                    border: active ? "1px solid var(--border-strong)" : "1px solid var(--border-subtle)"
                  }}
                >
                  <span>{item.symbol}</span>
                  <span className="text-[10px]" style={{ color: "var(--semantic-profit)" }}>
                    {lq ? formatPrice(lq.price + symOffset) : "RT"}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {delayedList.length > 0 && (
          <div>
            <div className="mb-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
              ◇ {isId ? "Konteks (CME 10m)" : "Context (10m Delay)"} ({delayedList.length})
            </div>
            <div className="grid grid-cols-3 gap-1 xl:grid-cols-2">
              {delayedList.map((item) => {
                const active = item.symbol === activeSymbol
                return (
                  <button
                    key={item.symbol}
                    type="button"
                    onClick={() => {
                      setActiveSymbol(item.symbol)
                      setOffsetDraft(String(cfdOffsets[item.symbol] ?? 0))
                    }}
                    className="font-mono-num rounded-[4px] px-2 py-1 text-left text-[11px]"
                    style={{
                      background: active ? "var(--accent-phi-soft)" : "transparent",
                      color: active ? "var(--accent-phi)" : "var(--ink-secondary)",
                      border: "1px solid var(--border-subtle)"
                    }}
                  >
                    {item.symbol}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </aside>

      <div className="space-y-4 xl:col-span-6">
        <FunnelPanel
          title={`${activeSymbol} · ${interval.toUpperCase()} ${activeLiveTick ? `— ${formatPrice(activeLiveTick.price)}` : lastCandle ? `— ${formatPrice(lastCandle.close)}` : ""}`}
          stage="LOCAL"
          glossaryKey="amt_levels"
          asOfUtc={activeLiveTick?.tsUtc ?? lastCandle?.barTsUtc ?? assetQuery.data?.levelsAsOfUtc}
          beginnerSummary={
            isId
              ? "Garis horizontal otomatis menunjukkan batas lelang penting (PDH/PDL kemarin, ONH/ONL sesi semalam, VWAP/POC area ramai). Harga 10 aset utama bergerak LIVE tanpa membebani DB."
              : "Auto-plotted lines mark objective auction levels (PDH/PDL, Overnight High/Low, VWAP/POC). All 10 realtime symbols tick live in-place."
          }
          headerRight={
            <div className="flex items-center gap-1.5">
              {activeLiveTick && (
                <span
                  className="font-mono-num inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[10px] font-semibold"
                  style={{ background: "var(--semantic-profit-soft)", color: "var(--semantic-profit)" }}
                >
                  ● {activeLiveTick.source === "BINANCE_WS" ? "LIVE WS" : "LIVE 10s"}
                </span>
              )}
              {(["5m", "1d"] as const).map((iv) => (
                <button
                  key={iv}
                  type="button"
                  onClick={() => setInterval(iv)}
                  className="font-mono-num rounded-[4px] px-2 py-0.5 text-[11px] uppercase"
                  style={{
                    background: interval === iv ? "var(--accent-phi-soft)" : "var(--bg-subtle)",
                    color: interval === iv ? "var(--accent-phi)" : "var(--ink-secondary)",
                    border: "1px solid var(--border-subtle)"
                  }}
                >
                  {iv}
                </button>
              ))}
            </div>
          }
          rawContent={
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-subtle)", color: "var(--ink-muted)" }}>
                    <th className="py-1.5 pr-2">Bar UTC</th>
                    <th className="py-1.5 pr-2">Open</th>
                    <th className="py-1.5 pr-2">High</th>
                    <th className="py-1.5 pr-2">Low</th>
                    <th className="py-1.5 pr-2">Close</th>
                    <th className="py-1.5 pr-2">Vol</th>
                    <th className="py-1.5">Src</th>
                  </tr>
                </thead>
                <tbody className="font-mono-num">
                  {[...(candlesQuery.data?.candles ?? [])].reverse().slice(0, 60).map((c) => (
                    <tr key={c.barTsUtc} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <td className="py-1 pr-2">{c.barTsUtc.slice(0, 16).replace("T", " ")}</td>
                      <td className="py-1 pr-2">{formatPrice(c.open, c.close)}</td>
                      <td className="py-1 pr-2">{formatPrice(c.high, c.close)}</td>
                      <td className="py-1 pr-2">{formatPrice(c.low, c.close)}</td>
                      <td className="py-1 pr-2 font-semibold">{formatPrice(c.close)}</td>
                      <td className="py-1 pr-2">{c.volume ?? "—"}</td>
                      <td className="py-1">{c.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showSessionLevels}
                  onChange={(e) => setShowSessionLevels(e.target.checked)}
                />
                <span>PDH/ONH/IB</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showValueArea}
                  onChange={(e) => setShowValueArea(e.target.checked)}
                />
                <span>VAH/POC/VAL/VWAP</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showPlaybookLines}
                  onChange={(e) => setShowPlaybookLines(e.target.checked)}
                />
                <span>Playbook Entry/SL/TP</span>
              </label>
            </div>

            <form
              className="flex items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault()
                const parsed = Number(offsetDraft)
                setCfdOffset(activeSymbol, Number.isFinite(parsed) ? parsed : 0)
              }}
            >
              <SlidersHorizontal size={13} style={{ color: "var(--ink-muted)" }} />
              <span style={{ color: "var(--ink-muted)" }}>CFD Offset:</span>
              <input
                value={offsetDraft}
                onChange={(e) => setOffsetDraft(e.target.value)}
                className="font-mono-num w-20 rounded-[4px] px-2 py-0.5 text-xs"
                style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
              />
              <button
                type="submit"
                className="rounded-[4px] px-2 py-0.5 text-[11px] font-medium"
                style={{ background: "var(--accent-phi-soft)", color: "var(--accent-phi)" }}
              >
                {isId ? "Terapkan" : "Apply"}
              </button>
            </form>
          </div>

          {candlesQuery.data && candlesQuery.data.candles.length > 0 ? (
            <QuantChart
              candles={candlesQuery.data.candles}
              overlays={overlays}
              theme={theme}
              timezone={timezone}
              interval={interval}
              liveTick={activeLiveTick}
              height={430}
            />
          ) : (
            <div className="hairline-subtle flex h-64 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
              {candlesQuery.isLoading
                ? "Loading deduplicated candles..."
                : isId
                  ? "Belum ada bar tersinkronisasi untuk simbol ini. Jalankan `python -m arkwatch publish-ark --full`."
                  : "No synced candles for this symbol yet."}
            </div>
          )}
        </FunnelPanel>
      </div>

      <div className="space-y-4 xl:col-span-4">
        <FunnelPanel
          title={isId ? `Playbook Eksekusi · ${activeSymbol}` : `Execution Playbook · ${activeSymbol}`}
          stage="MAIN"
          asOfUtc={assetQuery.data?.playbookAsOfUtc}
          beginnerSummary={
            isId
              ? "Playbook hanya aktif untuk aset ber-feed realtime agar harga pemicu, SL, dan TP sesuai pasar sekarang."
              : "Playbook scenarios run exclusively on realtime-fed instruments so triggers and stops match live markets."
          }
          rawContent={
            playbookData ? (
              <pre
                className="font-mono-num max-h-96 overflow-auto rounded-[4px] p-3 text-[11px]"
                style={{ background: "var(--bg-subtle)", color: "var(--ink-secondary)" }}
              >
                {JSON.stringify(playbookData, null, 2)}
              </pre>
            ) : undefined
          }
        >
          {!assetQuery.data?.isRealtimePlaybook ? (
            <div className="hairline-subtle flex items-start gap-2.5 p-3 text-xs leading-relaxed">
              <WarningCircle size={18} className="mt-0.5 shrink-0" style={{ color: "var(--semantic-warn)" }} />
              <div>
                <div className="font-semibold">
                  {isId ? "Playbook dinonaktifkan untuk feed delayed 10 menit" : "Playbook disabled on 10m delayed CME feed"}
                </div>
                <p className="mt-1" style={{ color: "var(--ink-secondary)" }}>
                  {isId
                    ? `${activeSymbol} tetap tersedia untuk chart konteks, level sesi, COT, dan Futures Flow. Pilih aset realtime (XAUUSD, XAGUSD, EURUSD, GBPUSD, USDJPY, BTCUSD, ETHUSD, CL1, BZ1, HG1) untuk skenario eksekusi.`
                    : `${activeSymbol} remains available for context levels, COT, and Futures Flow. Select a realtime instrument for live Playbook setups.`}
                </p>
              </div>
            </div>
          ) : assetQuery.data.signals.length === 0 ? (
            <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
              {isId ? "Belum ada skenario Playbook tersinkronisasi untuk simbol ini." : "No synced Playbook scenarios yet."}
            </div>
          ) : (
            <div className="space-y-2.5">
              {assetQuery.data.signals.slice(0, 6).map((sig) => {
                const isLong = sig.direction === "LONG"
                const dirColor = isLong ? "var(--semantic-profit)" : "var(--semantic-loss)"
                const journalUrl = `https://ark.srikresna.tech/journal/new?symbol=${encodeURIComponent(sig.symbol)}&direction=${encodeURIComponent(sig.direction.toLowerCase())}`
                return (
                  <article key={sig.signalId} className="hairline-subtle space-y-2 p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num font-semibold" style={{ color: dirColor }}>
                            {isLong ? "↗ LONG" : "↘ SHORT"}
                          </span>
                          <span className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                            [{sig.horizon}]
                          </span>
                        </div>
                        <div className="mt-0.5 font-medium">{sig.scenarioName}</div>
                      </div>
                      <span
                        className="font-mono-num rounded-[2px] px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border-subtle)"
                        }}
                      >
                        {sig.status}
                      </span>
                    </div>

                    <div className="font-mono-num grid grid-cols-3 gap-2 text-[11px]">
                      <div>
                        <div style={{ color: "var(--ink-muted)" }}>Entry</div>
                        <div className="font-semibold">
                          {formatPrice(
                            sig.entryPrice !== null ? sig.entryPrice + currentOffset : null
                          )}
                        </div>
                      </div>
                      <div>
                        <div style={{ color: "var(--semantic-loss)" }}>SL</div>
                        <div>
                          {formatPrice(
                            sig.stopLoss !== null ? sig.stopLoss + currentOffset : null
                          )}
                        </div>
                      </div>
                      <div>
                        <div style={{ color: "var(--semantic-profit)" }}>TP1</div>
                        <div>
                          {formatPrice(sig.tp1 !== null ? sig.tp1 + currentOffset : null)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[11px]" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                      <span className="font-mono-num" style={{ color: "var(--ink-secondary)" }}>
                        MFE {formatSigned(sig.mfeR, 2)} · MAE {formatSigned(sig.maeR, 2)} · R {formatSigned(sig.rMultiple, 2)}
                      </span>
                      <a
                        href={journalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium hover:opacity-80"
                        style={{ color: "var(--accent-phi)" }}
                      >
                        {isId ? "Log ke Journal" : "Log to Journal"}
                        <ArrowSquareOut size={12} />
                      </a>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </FunnelPanel>
      </div>
    </div>
  )
}
