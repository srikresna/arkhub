import { useState } from "react"
import { CalendarBlank, Compass } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

interface RegimeEra {
  readonly id: string
  readonly period: string
  readonly seasonId: string
  readonly seasonEn: string
  readonly quadrant: "Deflation" | "Reflation" | "Stagflation" | "Goldilocks" | "Live"
  readonly anchorId: string
  readonly anchorEn: string
  readonly reactionId: string
  readonly reactionEn: string
  readonly winnersId: string
  readonly winnersEn: string
  readonly losersId: string
  readonly losersEn: string
}

const REGIME_ERAS: readonly RegimeEra[] = [
  {
    id: "2020_q1",
    period: "2020 H1",
    seasonId: "Deflasi Shock → QE",
    seasonEn: "Deflation Shock → QE",
    quadrant: "Deflation",
    anchorId: "Pandemi COVID-19 menghentikan ekonomi; The Fed pangkas bunga ke 0% dan luncurkan QE besar-besaran.",
    anchorEn: "COVID-19 halted global growth; the Fed cut rates to 0% and launched emergency QE.",
    reactionId: "Treasury AS & Dolar loncat di awal, lalu Emas & NQ1 bangkit cepat begitu real yield anjlok negatif.",
    reactionEn: "US Treasuries and USD spiked first, then Gold & NQ1 surged as real yields plunged deeply negative.",
    winnersId: "US Treasuries, XAUUSD, NQ1",
    winnersEn: "US Treasuries, XAUUSD, NQ1",
    losersId: "CL1, Cyclicals (awal shock)",
    losersEn: "CL1, Cyclicals (initial shock)"
  },
  {
    id: "2020_2021",
    period: "2020 H2–2021",
    seasonId: "Reflasi Booming",
    seasonEn: "Reflation Boom",
    quadrant: "Reflation",
    anchorId: "Pembukaan ekonomi + stimulus fiskal mendorong pertumbuhan & inflasi naik bersamaan.",
    anchorEn: "Reopening plus fiscal stimulus lifted growth and inflation simultaneously.",
    reactionId: "Komoditas energi (CL1), Tembaga (HG1), Indeks AS, dan Kripto (BTCUSD) reli masif.",
    reactionEn: "Energy (CL1), Copper (HG1), US equities, and Crypto (BTCUSD) delivered massive uptrends.",
    winnersId: "CL1, HG1, ES1/NQ1, BTCUSD",
    winnersEn: "CL1, HG1, ES1/NQ1, BTCUSD",
    losersId: "Obligasi Durasi Panjang",
    losersEn: "Long-Duration Bonds"
  },
  {
    id: "2022",
    period: "2022",
    seasonId: "Stagflasi & QT",
    seasonEn: "Stagflation & QT",
    quadrant: "Stagflation",
    anchorId: "Inflasi CPI puncak 9.1% memaksa The Fed menaikkan bunga agresif + Quantitative Tightening.",
    anchorEn: "9.1% CPI inflation forced aggressive Fed rate hikes and Quantitative Tightening.",
    reactionId: "Real Yield TIPS & DXY melonjak; saham (NQ1/ES1), obligasi, dan kripto jatuh bersamaan sementara Energi & USD unggul.",
    reactionEn: "TIPS real yields and DXY surged; equities, bonds, and crypto fell together while Energy and USD outperformed.",
    winnersId: "DXY, CL1/BZ1, Cash/T-Bills",
    winnersEn: "DXY, CL1/BZ1, Cash/T-Bills",
    losersId: "NQ1, BTCUSD/ETHUSD, Long Bonds",
    losersEn: "NQ1, BTCUSD/ETHUSD, Long Bonds"
  },
  {
    id: "2023",
    period: "2023",
    seasonId: "Transisi Goldilocks",
    seasonEn: "Goldilocks Transition",
    quadrant: "Goldilocks",
    anchorId: "Inflasi melandai cepat tanpa resesi besar; belanja AI & likuiditas bank menopang ekonomi AS.",
    anchorEn: "Inflation cooled steadily without recession; AI capex and liquidity buffers cushioned growth.",
    reactionId: "Indeks teknologi (NQ1), S&P 500 (ES1), dan BTCUSD pulih kuat saat puncak suku bunga mulai terlihat.",
    reactionEn: "Tech (NQ1), S&P 500 (ES1), and BTCUSD rebounded sharply as peak policy rates came into view.",
    winnersId: "NQ1, ES1, BTCUSD",
    winnersEn: "NQ1, ES1, BTCUSD",
    losersId: "VIX, DXY (mendatar)",
    losersEn: "VIX, DXY (flat)"
  },
  {
    id: "2024",
    period: "2024",
    seasonId: "Soft Landing & Pivot",
    seasonEn: "Soft Landing & Pivot",
    quadrant: "Goldilocks",
    anchorId: "The Fed memulai siklus pemangkasan suku bunga; pembelian emas bank sentral (PBoC/EM) mencetak rekor.",
    anchorEn: "The Fed began its easing cycle while central-bank gold accumulation hit records.",
    reactionId: "XAUUSD mencetak all-time high berturut-turut, diikuti ES1/NQ1 dan arus masuk ETF Spot BTC.",
    reactionEn: "XAUUSD broke successive all-time highs alongside ES1/NQ1 and strong Spot BTC ETF inflows.",
    winnersId: "XAUUSD, NQ1/ES1, BTCUSD",
    winnersEn: "XAUUSD, NQ1/ES1, BTCUSD",
    losersId: "JPY (carry trade), CL1 (tertahan)",
    losersEn: "JPY (carry trade), CL1 (capped)"
  },
  {
    id: "2025_2026",
    period: "2025–2026",
    seasonId: "Musim Live Saat Ini",
    seasonEn: "Current Live Season",
    quadrant: "Live",
    anchorId: "Kondisi makro aktual hari ini dihitung langsung dari 6 Pilar A–F, Kuadran Dalio, dan Lapis 1B Pulse.",
    anchorEn: "Today's live macro environment computed directly from the 6-Pillar A–F compass, Dalio Quadrant, and Layer 1B Pulse.",
    reactionId: "Gunakan Kompas Rezim + Matriks Keselarasan 20D/1–5D untuk menyelaraskan bias aset dengan musim aktif.",
    reactionEn: "Use the Regime Compass and 20D/1–5D Alignment Matrix to keep swing positions aligned with the active season.",
    winnersId: "Ikuti kolom Tailwind 20D",
    winnersEn: "Follow 20D Tailwind column",
    losersId: "Hindari kolom Headwind & Veto",
    losersEn: "Avoid Headwind & Veto"
  }
]

function seasonBadgeVariant(q: RegimeEra["quadrant"]): "profit" | "loss" | "warn" | "phi" | "secondary" {
  if (q === "Goldilocks") return "profit"
  if (q === "Stagflation") return "loss"
  if (q === "Reflation") return "warn"
  if (q === "Live") return "phi"
  return "secondary"
}

export function RegimeTimelineRibbon({
  activeQuadrant,
  activeRegimeScore
}: {
  readonly activeQuadrant?: string | null
  readonly activeRegimeScore?: number | null
}) {
  const { locale } = useTerminal()
  const isId = locale === "id"
  const [selectedId, setSelectedId] = useState<string>("2025_2026")
  const selected = REGIME_ERAS.find((e) => e.id === selectedId) ?? REGIME_ERAS[REGIME_ERAS.length - 1]

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarBlank size={16} className="text-[var(--accent-phi)]" />
          <div>
            <h3 className="text-xs font-semibold text-foreground sm:text-sm">
              {isId ? "Sejarah Musim Pasar (2020–2026)" : "Market Seasons Timeline (2020–2026)"}
            </h3>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {isId
                ? "Klik tiap periode untuk melihat bagaimana musim Kuadran Dalio menggerakkan Emas, Saham, Dolar & Kripto."
                : "Click any era to see how Dalio Quadrant seasons drove Gold, Equities, USD & Crypto."}
            </p>
          </div>
        </div>
        {activeQuadrant && (
          <Badge variant="phi" className="gap-1">
            <Compass size={11} />
            <span>
              {isId ? "Sekarang:" : "Now:"} {activeQuadrant}
              {typeof activeRegimeScore === "number" ? ` (${formatSigned(activeRegimeScore, 2)})` : ""}
            </span>
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
        {REGIME_ERAS.map((era) => {
          const isSel = era.id === selected.id
          const isLive = era.quadrant === "Live"
          return (
            <button
              key={era.id}
              type="button"
              onClick={() => setSelectedId(era.id)}
              className={cn(
                "flex cursor-pointer flex-col items-start rounded-[5px] border p-2 text-left transition-colors",
                isSel
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/50"
                  : "border-border bg-secondary/35 hover:border-[var(--border-strong)]"
              )}
            >
              <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)]">
                {era.period}
              </span>
              <span className="mt-0.5 line-clamp-1 text-[11px] font-semibold text-foreground">
                {isLive && activeQuadrant ? activeQuadrant : isId ? era.seasonId : era.seasonEn}
              </span>
              <Badge variant={seasonBadgeVariant(era.quadrant)} className="mt-1.5 text-[9px]">
                {isLive ? "LIVE" : era.quadrant}
              </Badge>
            </button>
          )
        })}
      </div>

      <div className="rounded-[5px] border border-border bg-secondary/35 p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-foreground">
            {selected.period} ·{" "}
            {selected.quadrant === "Live" && activeQuadrant
              ? `${isId ? "Rezim Aktif" : "Active Regime"}: ${activeQuadrant}`
              : isId
                ? selected.seasonId
                : selected.seasonEn}
          </div>
          <div className="font-mono-num flex flex-wrap items-center gap-2 text-[10px]">
            <span className="text-[var(--semantic-profit)]">
              ▲ {isId ? selected.winnersId : selected.winnersEn}
            </span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span className="text-[var(--semantic-loss)]">
              ▼ {isId ? selected.losersId : selected.losersEn}
            </span>
          </div>
        </div>
        <p className="mt-1.5 leading-relaxed text-[var(--ink-secondary)]">
          <strong className="text-foreground">{isId ? "Pemicu Makro:" : "Macro Anchor:"}</strong>{" "}
          {isId ? selected.anchorId : selected.anchorEn}
        </p>
        <p className="mt-1 leading-relaxed text-[var(--ink-secondary)]">
          <strong className="text-foreground">{isId ? "Reaksi Aset:" : "Asset Reaction:"}</strong>{" "}
          {isId ? selected.reactionId : selected.reactionEn}
        </p>
      </div>
    </Card>
  )
}
