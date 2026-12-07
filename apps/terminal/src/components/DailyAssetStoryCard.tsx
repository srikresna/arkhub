import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, BookOpenText, Newspaper, ShieldWarning, Sparkle } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import {
  watchApi,
  type AssetImpactItem,
  type MorningDigestMaterialChange
} from "@/lib/api"
import { formatPrice, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"

const DEFAULT_STORY_SYMBOLS = ["XAUUSD", "NQ1", "BTCUSD"] as const

interface DailyAssetStoryCardProps {
  readonly assets: readonly AssetImpactItem[]
  readonly focusSymbol?: string
  readonly materialChanges?: readonly MorningDigestMaterialChange[]
  readonly cashDrainFlag?: boolean
  readonly compact?: boolean
}

function formatVerdictText(verdict: AssetImpactItem["verdict"], isId: boolean): string {
  if (verdict === "TAILWIND") return isId ? "Mendukung" : "Tailwind"
  if (verdict === "HEADWIND") return isId ? "Menekan" : "Headwind"
  return isId ? "Campuran" : "Mixed"
}

function formatFastText(verdict: "BULLISH_1_5D" | "BEARISH_1_5D" | "NEUTRAL_1_5D", isId: boolean): string {
  if (verdict === "BULLISH_1_5D") return "Bullish"
  if (verdict === "BEARISH_1_5D") return "Bearish"
  return isId ? "Netral" : "Neutral"
}

export function DailyAssetStoryCard({
  assets,
  focusSymbol,
  materialChanges = [],
  cashDrainFlag = false,
  compact = false
}: DailyAssetStoryCardProps) {
  const { locale, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"

  const pickerSymbols = useMemo(() => {
    if (focusSymbol) return [focusSymbol]
    const available = new Set(assets.map((a) => a.symbol))
    const picked = DEFAULT_STORY_SYMBOLS.filter((s) => available.has(s))
    return picked.length > 0 ? picked : assets.slice(0, 3).map((a) => a.symbol)
  }, [assets, focusSymbol])

  const [selectedSym, setSelectedSym] = useState<string>(focusSymbol ?? "XAUUSD")
  const activeSym = focusSymbol ?? (pickerSymbols.includes(selectedSym) ? selectedSym : (pickerSymbols[0] ?? "XAUUSD"))

  const asset = useMemo(
    () => assets.find((a) => a.symbol === activeSym) ?? assets[0] ?? null,
    [assets, activeSym]
  )

  const newsQuery = useQuery({
    queryKey: ["watch", "story-news", asset?.symbol ?? "ALL"],
    queryFn: () => watchApi.news(asset?.symbol, 8),
    enabled: Boolean(asset?.symbol),
    staleTime: 5 * 60_000,
    retry: false
  })

  if (!asset) return null

  const topFactors = [...(asset.active_drivers_now?.factors ?? [])]
    .sort((a, b) => b.shapley_r2_pct - a.shapley_r2_pct)
    .slice(0, 2)
  const fastBias = asset.fast_daily_bias
  const topNews = newsQuery.data?.articles?.[0] ?? null
  const topChange = materialChanges[0] ?? null
  const eod = asset.price_eod

  const hasCryptoVeto = Boolean(asset.crypto_risk_context?.veto_active)
  const hasMetalsDefensive = Boolean(asset.metals_regime_context?.defensive_long_overlay_active)
  const verdictLabel = formatVerdictText(asset.verdict, isId)

  const bullet1 = (() => {
    if (topFactors.length > 0) {
      const f1 = topFactors[0]
      const f2 = topFactors[1]
      const dir1Id = f1.ewma_beta >= 0 ? "searah (β positif)" : "berlawanan arah (β negatif)"
      const dir1En = f1.ewma_beta >= 0 ? "moves with it (+β)" : "moves inversely (−β)"
      if (isId) {
        return f2
          ? `Dua penggerak terbesar ${asset.symbol} saat ini adalah ${f1.label} (${f1.shapley_r2_pct.toFixed(1)}% R², ${dir1Id}) dan ${f2.label} (${f2.shapley_r2_pct.toFixed(1)}% R²).`
          : `Penggerak paling dominan ${asset.symbol} adalah ${f1.label} yang menjelaskan ${f1.shapley_r2_pct.toFixed(1)}% variasi harga (${dir1Id}).`
      }
      return f2
        ? `Top two drivers for ${asset.symbol} right now are ${f1.label} (${f1.shapley_r2_pct.toFixed(1)}% R², ${dir1En}) and ${f2.label} (${f2.shapley_r2_pct.toFixed(1)}% R²).`
        : `The dominant driver for ${asset.symbol} is ${f1.label}, explaining ${f1.shapley_r2_pct.toFixed(1)}% of recent variance (${dir1En}).`
    }
    const topDrv = asset.drivers[0]
    if (topDrv) {
      return isId
        ? `Faktor utama ${asset.symbol}: ${topDrv.label} (${topDrv.reading}). ${topDrv.reason_id}`
        : `Primary driver for ${asset.symbol}: ${topDrv.label} (${topDrv.reading}). ${topDrv.reason_en}`
    }
    return isId ? asset.verdict_id : asset.verdict_en
  })()

  const bullet2 = (() => {
    const fastVerdict = fastBias?.verdict ?? "NEUTRAL_1_5D"
    const fastScore = fastBias?.score ?? 0
    const fastLabel = formatFastText(fastVerdict, isId)
    const alignedBull = asset.verdict === "TAILWIND" && fastVerdict === "BULLISH_1_5D"
    const alignedBear = asset.verdict === "HEADWIND" && fastVerdict === "BEARISH_1_5D"
    const changeNote = topChange
      ? isId
        ? ` Perubahan makro hari ini: ${topChange.title_id}.`
        : ` Today's macro shift: ${topChange.title_en}.`
      : ""

    if (alignedBull) {
      return isId
        ? `Sinyal menengah 20D (${formatSigned(asset.score, 0)} ${verdictLabel}) searah dengan momentum cepat 1–5D (${formatSigned(fastScore, 0)} ${fastLabel}). Kondisi konstruktif untuk mencari peluang beli saat koreksi.${changeNote}`
        : `20D macro backdrop (${formatSigned(asset.score, 0)} ${verdictLabel}) aligns with 1–5D momentum (${formatSigned(fastScore, 0)} ${fastLabel}). Constructive setup for pullback longs.${changeNote}`
    }
    if (alignedBear) {
      return isId
        ? `Sinyal menengah 20D (${formatSigned(asset.score, 0)} ${verdictLabel}) dan 1–5D (${formatSigned(fastScore, 0)} ${fastLabel}) sama-sama menekan. Hindari membuka posisi beli melawan tren turun.${changeNote}`
        : `Both 20D macro (${formatSigned(asset.score, 0)} ${verdictLabel}) and 1–5D fast bias (${formatSigned(fastScore, 0)} ${fastLabel}) point lower. Avoid opening counter-trend long positions.${changeNote}`
    }
    return isId
      ? `Terjadi perbedaan arah antara makro 20D (${verdictLabel} ${formatSigned(asset.score, 0)}) dan jangka pendek 1–5D (${fastLabel} ${formatSigned(fastScore, 0)}). Tunggu konfirmasi struktur harga sebelum menambah risiko.${changeNote}`
      : `Pace divergence between 20D macro (${verdictLabel} ${formatSigned(asset.score, 0)}) and 1–5D fast bias (${fastLabel} ${formatSigned(fastScore, 0)}). Wait for price confirmation before sizing up.${changeNote}`
  })()

  const bullet3 = (() => {
    const vetoPrefix = hasCryptoVeto
      ? isId
        ? "Proteksi Risiko Kripto aktif: ukuran posisi long dibatasi 0.00× karena stres kredit atau likuiditas. "
        : "Crypto Risk Guardrail active: long sizing is capped at 0.00× due to credit or liquidity stress. "
      : hasMetalsDefensive
        ? isId
          ? "Overlay defensif logam aktif: emas tetap didukung sebagai lindung nilai stres makro. "
          : "Metals defensive overlay active: gold retains safe-haven support amid macro stress. "
        : cashDrainFlag
          ? isId
            ? "Penyusutan likuiditas dolar aktif: kurangi leverage dan jaga margin. "
            : "Dollar liquidity drain active: keep leverage light and protect margin. "
          : ""

    if (topNews) {
      const sentLabel =
        (topNews.sentimentScore ?? 0) > 0.1
          ? isId
            ? "Positif"
            : "Positive"
          : (topNews.sentimentScore ?? 0) < -0.1
            ? isId
              ? "Negatif"
              : "Negative"
            : isId
              ? "Netral"
              : "Neutral"
      return `${vetoPrefix}${isId ? "Berita utama terkait:" : "Top headline:"} "${topNews.title}" (${topNews.source} · ${sentLabel}).`
    }
    return (
      vetoPrefix +
      (isId
        ? `Harga penutupan terakhir ${eod ? formatPrice(eod.close) : "—"} (1D ${eod?.chg_1d_pct !== null && eod?.chg_1d_pct !== undefined ? `${formatSigned(eod.chg_1d_pct, 2)}%` : "—"}, 5D ${eod?.chg_5d_pct !== null && eod?.chg_5d_pct !== undefined ? `${formatSigned(eod.chg_5d_pct, 2)}%` : "—"}). Belum ada headline berita ekstrem untuk ${asset.symbol}.`
        : `Last EOD close ${eod ? formatPrice(eod.close) : "—"} (1D ${eod?.chg_1d_pct !== null && eod?.chg_1d_pct !== undefined ? `${formatSigned(eod.chg_1d_pct, 2)}%` : "—"}, 5D ${eod?.chg_5d_pct !== null && eod?.chg_5d_pct !== undefined ? `${formatSigned(eod.chg_5d_pct, 2)}%` : "—"}). No extreme news shock for ${asset.symbol}.`)
    )
  })()

  return (
    <Card className={cn("space-y-3 border-[var(--accent-phi)]/30 p-4", compact && "p-3.5")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <BookOpenText size={16} className="text-[var(--accent-phi)]" />
          <h3 className="text-xs font-semibold text-foreground sm:text-sm">
            {focusSymbol
              ? isId
                ? `Kenapa ${asset.symbol} Bergerak Hari Ini?`
                : `Why Is ${asset.symbol} Moving Today?`
              : isId
                ? "Kenapa XAUUSD / NQ1 / BTCUSD Bergerak Hari Ini?"
                : "Why Are XAUUSD / NQ1 / BTCUSD Moving Today?"}
          </h3>
          <Badge
            variant={
              asset.verdict === "TAILWIND"
                ? "profit"
                : asset.verdict === "HEADWIND"
                  ? "loss"
                  : "warn"
            }
          >
            {verdictLabel} {formatSigned(asset.score, 0)}
          </Badge>
          {hasCryptoVeto && (
            <Badge variant="loss" className="gap-1">
              <ShieldWarning size={11} />
              {isId ? "Proteksi Risiko Kripto" : "Crypto Risk Guardrail"}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!focusSymbol &&
            pickerSymbols.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => setSelectedSym(sym)}
                className={cn(
                  "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[11px] transition-colors",
                  activeSym === sym
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/45 text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {sym}
              </button>
            ))}
          {!focusSymbol && (
            <button
              type="button"
              onClick={() => openAssetDeepDive(asset.symbol)}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 text-[11px] text-[var(--accent-phi)] hover:underline"
            >
              <span>{isId ? "Analisis Lengkap" : "Deep Dive"}</span>
              <ArrowRight size={11} />
            </button>
          )}
        </div>
      </div>

      <ul className="space-y-2 text-xs leading-relaxed">
        <li className="flex items-start gap-2 rounded-[5px] border border-border/75 bg-secondary/35 px-3 py-2">
          <Sparkle size={14} weight="fill" className="mt-0.5 shrink-0 text-[var(--accent-phi)]" />
          <div className="text-[var(--ink-secondary)]">
            <span className="mr-1 font-semibold text-foreground">
              {isId ? "Penggerak " : "Drivers "}
              <GlossaryTerm termKey="active_drivers_shapley" label="Shapley R²" />:
            </span>
            {bullet1}
          </div>
        </li>
        <li className="flex items-start gap-2 rounded-[5px] border border-border/75 bg-secondary/35 px-3 py-2">
          <ArrowRight size={14} className="mt-0.5 shrink-0 text-[var(--semantic-profit)]" />
          <div className="text-[var(--ink-secondary)]">
            <span className="mr-1 font-semibold text-foreground">
              {isId ? "Arah 20D vs " : "20D vs "}
              <GlossaryTerm termKey="fast_daily_bias" label="1–5D" />:
            </span>
            {bullet2}
          </div>
        </li>
        <li className="flex items-start gap-2 rounded-[5px] border border-border/75 bg-secondary/35 px-3 py-2">
          <Newspaper size={14} className="mt-0.5 shrink-0 text-[var(--semantic-warn)]" />
          <div className="text-[var(--ink-secondary)]">
            <span className="mr-1 font-semibold text-foreground">
              {isId ? "Berita & Gerbang Risiko:" : "News & Risk Gate:"}
            </span>
            {bullet3}
          </div>
        </li>
      </ul>
    </Card>
  )
}
