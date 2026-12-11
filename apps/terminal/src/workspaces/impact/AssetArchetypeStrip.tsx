import { resolveAssetArchetype } from "@phark/shared"
import { useLiveTapeQuote, useLiveTapeState } from "@/lib/liveTapeStore"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

interface AssetArchetypeStripProps {
  readonly symbol: string
  readonly isId: boolean
}

export function AssetArchetypeStrip({ symbol, isId }: AssetArchetypeStripProps) {
  const archetype = resolveAssetArchetype(symbol)
  const liveQuote = useLiveTapeQuote(symbol)
  const tape = useLiveTapeState()
  const daily = tape.dailyState

  const metaByArchetype: Record<
    ReturnType<typeof resolveAssetArchetype>,
    { readonly titleId: string; readonly titleEn: string; readonly focusId: string; readonly focusEn: string }
  > = {
    US_INDICES: {
      titleId: "Arketipe Indeks AS (4-Index Quad & 0DTE)",
      titleEn: "US Indices Archetype (4-Index Quad & 0DTE)",
      focusId: "Pantau NQ/RTY (rotasi), RSP/SPY (breadth murni), RVX/VIX (canary kredit), 0DTE CBOE (unsigned), & aliran 3x LETF pukul 15:30 ET.",
      focusEn: "Watch NQ/RTY (rotation), RSP/SPY (pure breadth), RVX/VIX (credit canary), 0DTE CBOE (unsigned), & 3x LETF flow at 15:30 ET."
    },
    GOLD: {
      titleId: "Arketipe Gold (Net Transmitter Moneter)",
      titleEn: "Gold Archetype (Monetary Net Transmitter)",
      focusId: "Digerakkan US Real Yield (TIP/IEF), Synthetic DXY, & arus bank sentral. Validasi breakout London/NY melawan DXY live.",
      focusEn: "Driven by US Real Yield (TIP/IEF), Synthetic DXY, & central bank demand. Validate London/NY breakouts against live DXY."
    },
    SILVER: {
      titleId: "Arketipe Silver (Hybrid High-Beta Receiver)",
      titleEn: "Silver Archetype (Hybrid High-Beta Receiver)",
      focusId: "Wajib filter residual terhadap Gold + Copper: lonjakan Silver saat XAU & HG datar rawan fakeout.",
      focusEn: "Filter residual against Gold + Copper: Silver spikes while XAU & HG stay flat carry high fakeout risk."
    },
    COPPER: {
      titleId: "Arketipe Copper (Barometer Industri & China)",
      titleEn: "Copper Archetype (Industrial & China Bellwether)",
      focusId: "Pantau USDCNH, kredit China, dan rasio HG/XAU sebagai indikator pendahulu pertumbuhan & yield UST 10Y.",
      focusEn: "Track USDCNH, China credit, and HG/XAU ratio as a leading indicator of global growth & 10Y UST yields."
    },
    PGM_METALS: {
      titleId: "Arketipe PGM (Diagnostik RV & Suplai, Bukan Scalp 5m)",
      titleEn: "PGM Archetype (RV & Supply Diagnostic, Not 5m Scalp)",
      focusId: "Likuiditas intraday jauh lebih tipis (PA ~20x lebih tipis dari Gold). Fokus pada rasio XPT/XAU, XPT/XPD, COT, & risiko suplai SA/Rusia.",
      focusEn: "Intraday books are much thinner (PA ~20x thinner than Gold). Focus on XPT/XAU, XPT/XPD, COT, & SA/Russia supply risk."
    },
    ENERGY: {
      titleId: "Arketipe Energy (Jangkar Kurva EOD + Momentum Intraday)",
      titleEn: "Energy Archetype (EOD Curve Anchor + Intraday Momentum)",
      focusId: "Jangkar struktural pada CL1-CL2 & 3-2-1 Crack (EOD), waspadai jendela roll kontrak (±2 hari) & rilis EIA Rabu 10:30 ET.",
      focusEn: "Anchor structurally on EOD CL1-CL2 & 3-2-1 Crack, guard contract roll window (±2d) & Wednesday 10:30 ET EIA release."
    },
    FX: {
      titleId: "Arketipe FX G8 (8-Currency Strength & Fixing)",
      titleEn: "G8 FX Archetype (8-Currency Strength & Fixings)",
      focusId: "Bandingkan kekuatan relatif 8 mata uang, Synthetic DXY live, serta jendela Tokyo Gotobi (09:55 JST), NY Cut (10:00 ET), & London WMR (16:00).",
      focusEn: "Track 8-currency relative strength, live Synthetic DXY, plus Tokyo Gotobi (09:55 JST), NY Cut (10:00 ET), & London WMR (16:00)."
    },
    CRYPTO: {
      titleId: "Arketipe Crypto 24/7 (Funding, OI & 0DTE 08:00 UTC)",
      titleEn: "Crypto 24/7 Archetype (Funding, OI & 08:00 UTC 0DTE)",
      focusId: "Pantau mark/oracle premium Hyperliquid live, expiry 0DTE Deribit 08:00 UTC, & status koneksi bursa di Data Health.",
      focusEn: "Monitor live Hyperliquid mark/oracle premium, Deribit 08:00 UTC 0DTE expiry, & venue health in Data Health."
    }
  }

  const info = metaByArchetype[archetype]

  return (
    <Card className="border-border/80 bg-card/90 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono-num text-[10px]">
            {archetype}
          </Badge>
          <span className="text-xs font-semibold text-[var(--ink-primary)]">
            {isId ? info.titleId : info.titleEn}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[10px]">
          {liveQuote && (
            <Badge variant="default">
              LIVE {liveQuote.price} ({liveQuote.source})
            </Badge>
          )}
          {daily && (
            <Badge variant="secondary">
              {daily.sessionState} · {daily.playabilityRegime}
            </Badge>
          )}
        </div>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
        {isId ? info.focusId : info.focusEn}
      </p>
    </Card>
  )
}
