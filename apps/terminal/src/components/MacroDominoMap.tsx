import { useMemo, useState, type KeyboardEvent } from "react"
import { Info, Path } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { AssetImpactItem, WatchSeriesBundleEntry } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

interface MacroDominoMapProps {
  readonly seriesBundles?: Readonly<Record<string, WatchSeriesBundleEntry>>
  readonly assets: readonly AssetImpactItem[]
}

type DominoLinkId = "fed_tips" | "tips_dxy" | "dxy_gold" | "tips_es1" | "dxy_btc"

interface DominoLinkCopy {
  readonly id: DominoLinkId
  readonly labelId: string
  readonly labelEn: string
  readonly explainId: string
  readonly explainEn: string
}

const DOMINO_LINKS: Readonly<Record<DominoLinkId, DominoLinkCopy>> = {
  fed_tips: {
    id: "fed_tips",
    labelId: "Kebijakan Fed (2Y) → Real Yield (TIPS)",
    labelEn: "Fed Policy (2Y) → Real Yield (TIPS)",
    explainId:
      "Saat pasar memperkirakan The Fed menahan bunga lebih tinggi, yield obligasi 2Y naik dan mendorong suku bunga riil (TIPS) ikut menanjak. Biaya pinjaman riil yang lebih mahal langsung memperketat kondisi keuangan seluruh pasar.",
    explainEn:
      "When markets price higher-for-longer Fed rates, 2Y yields climb and pull inflation-adjusted TIPS yields higher. Higher real borrowing costs immediately tighten financial conditions across markets."
  },
  tips_dxy: {
    id: "tips_dxy",
    labelId: "Real Yield (TIPS) → Broad USD (DTWEXBGS)",
    labelEn: "Real Yield (TIPS) → Broad USD (DTWEXBGS)",
    explainId:
      "Imbal hasil riil AS yang lebih tinggi menarik arus modal global masuk ke aset Dolar AS sehingga indeks Broad USD (DTWEXBGS) menguat. Sebaliknya, penurunan TIPS membuat Dolar kehilangan daya tarik bunga dan melonggarkan likuiditas global.",
    explainEn:
      "Higher US real yields attract global capital into dollar-denominated assets, strengthening the Broad USD (DTWEXBGS) index. Falling TIPS yields reduce the dollar's carry advantage and ease global liquidity."
  },
  dxy_gold: {
    id: "dxy_gold",
    labelId: "TIPS & Broad USD → Emas (XAUUSD)",
    labelEn: "TIPS & Broad USD → Gold (XAUUSD)",
    explainId:
      "Emas tidak membayar kupon bunga, sehingga lonjakan Real Yield (TIPS) dan Dolar kuat meningkatkan opportunity cost memegang XAUUSD. Saat TIPS dan Broad USD melemah, atau saat stres kredit memicu permintaan safe-haven, dukungan terhadap emas cenderung menguat.",
    explainEn:
      "Gold pays no coupon, so rising TIPS real yields and a firmer dollar raise the opportunity cost of holding XAUUSD. Falling real yields, softer Broad USD, or credit-stress hedging typically support gold upside."
  },
  tips_es1: {
    id: "tips_es1",
    labelId: "Real Yield (TIPS) → Indeks Saham AS (ES1)",
    labelEn: "Real Yield (TIPS) → US Equities (ES1)",
    explainId:
      "Valuasi saham AS, terutama teknologi berdurasi panjang, didiskontokan menggunakan suku bunga riil sehingga lonjakan TIPS cepat menekan kelipatan P/E. Jika TIPS stabil atau turun disertai pertumbuhan sehat, indeks saham cenderung menguat.",
    explainEn:
      "US equity valuations, especially long-duration tech, are discounted by real yields, so sharp TIPS spikes compress multiples. Stable or declining real yields paired with steady growth support index uptrends."
  },
  dxy_btc: {
    id: "dxy_btc",
    labelId: "Broad USD & Likuiditas → Kripto (BTCUSD)",
    labelEn: "Broad USD & Liquidity → Crypto (BTCUSD)",
    explainId:
      "Bitcoin sangat sensitif terhadap likuiditas dolar global: Dolar yang melemah dan likuiditas bank sentral yang longgar memicu arus masuk risiko ke BTCUSD. Sebaliknya, Dolar menguat tajam atau stres kredit sering memicu deleveraging kripto.",
    explainEn:
      "Bitcoin acts as a high-beta gauge of global dollar liquidity: a weaker USD and expanding reserves channel risk flows into BTCUSD. Sharp USD rallies or credit stress quickly trigger crypto deleveraging."
  }
}

function getSeriesDelta20d(pts?: readonly (readonly [string, number])[]): {
  readonly latest: number | null
  readonly delta: number | null
} {
  if (!pts || pts.length === 0) return { latest: null, delta: null }
  const latest = pts[pts.length - 1][1]
  if (pts.length < 2) return { latest, delta: null }
  const prev = pts[Math.max(0, pts.length - 21)][1]
  return { latest, delta: latest - prev }
}

function classifyTightening(delta: number | null, eps: number): boolean | null {
  if (delta === null || !Number.isFinite(delta)) return null
  if (Math.abs(delta) < eps) return null
  return delta > 0
}

function nodeTone(isTightening: boolean | null): {
  readonly stroke: string
  readonly fill: string
  readonly badge: string
} {
  if (isTightening === true) {
    return {
      stroke: "var(--semantic-loss)",
      fill: "var(--semantic-loss-soft)",
      badge: "var(--semantic-loss)"
    }
  }
  if (isTightening === false) {
    return {
      stroke: "var(--semantic-profit)",
      fill: "var(--semantic-profit-soft)",
      badge: "var(--semantic-profit)"
    }
  }
  return {
    stroke: "var(--accent-phi)",
    fill: "var(--accent-phi-soft)",
    badge: "var(--accent-phi)"
  }
}

function assetTone(verdict?: string): {
  readonly stroke: string
  readonly fill: string
  readonly text: string
} {
  if (verdict === "TAILWIND") {
    return {
      stroke: "var(--semantic-profit)",
      fill: "var(--semantic-profit-soft)",
      text: "var(--semantic-profit)"
    }
  }
  if (verdict === "HEADWIND") {
    return {
      stroke: "var(--semantic-loss)",
      fill: "var(--semantic-loss-soft)",
      text: "var(--semantic-loss)"
    }
  }
  return {
    stroke: "var(--semantic-warn)",
    fill: "var(--semantic-warn-soft)",
    text: "var(--semantic-warn)"
  }
}

function makeSvgInteractiveProps(ariaLabel: string, onActivate: () => void) {
  return {
    role: "button" as const,
    tabIndex: 0,
    "aria-label": ariaLabel,
    className: "cursor-pointer outline-none focus-visible:opacity-85",
    onClick: onActivate,
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        onActivate()
      }
    }
  }
}

export function MacroDominoMap({ seriesBundles, assets }: MacroDominoMapProps) {
  const { locale, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"
  const [activeLink, setActiveLink] = useState<DominoLinkId>("fed_tips")

  const dgs2 = useMemo(() => getSeriesDelta20d(seriesBundles?.["FRED:DGS2"]?.points), [seriesBundles])
  const tips = useMemo(() => getSeriesDelta20d(seriesBundles?.["FRED:DFII10"]?.points), [seriesBundles])
  const dxy = useMemo(() => getSeriesDelta20d(seriesBundles?.["FRED:DTWEXBGS"]?.points), [seriesBundles])

  const xau = useMemo(() => assets.find((a) => a.symbol === "XAUUSD") ?? null, [assets])
  const es1 = useMemo(() => assets.find((a) => a.symbol === "ES1") ?? null, [assets])
  const btc = useMemo(() => assets.find((a) => a.symbol === "BTCUSD") ?? null, [assets])

  const tFed = nodeTone(classifyTightening(dgs2.delta, 0.03))
  const tTips = nodeTone(classifyTightening(tips.delta, 0.03))
  const tDxy = nodeTone(classifyTightening(dxy.delta, 0.2))
  const tXau = assetTone(xau?.verdict)
  const tEs1 = assetTone(es1?.verdict)
  const tBtc = assetTone(btc?.verdict)

  const selectedCopy = DOMINO_LINKS[activeLink]

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Path size={16} className="text-[var(--accent-phi)]" />
          <div>
            <h3 className="text-xs font-semibold text-foreground sm:text-sm">
              {isId ? "Peta Transmisi Makro Live (Sebab → Akibat)" : "Live Macro Transmission Map (Cause → Effect)"}
            </h3>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {isId
                ? "Klik panah penghubung untuk membaca bagaimana arah The Fed mengalir ke Emas, Indeks AS & Kripto."
                : "Click any connecting arrow to read how Fed policy transmits into Gold, US Indices & Crypto."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <Badge variant="profit">{isId ? "Hijau: Longgar / Tailwind" : "Green: Easing / Tailwind"}</Badge>
          <Badge variant="phi">{isId ? "Netral: Datar" : "Neutral: Flat"}</Badge>
          <Badge variant="loss">{isId ? "Merah: Ketat / Headwind" : "Red: Tightening / Headwind"}</Badge>
        </div>
      </div>

      <div className="font-mono-num flex items-center justify-end text-[10px] text-[var(--ink-muted)] sm:hidden">
        {isId ? "Geser diagram ke kanan untuk melihat semua node →" : "Swipe diagram horizontally to view all nodes →"}
      </div>

      <div className="max-w-full overflow-x-auto rounded-[6px] border border-border bg-secondary/20 p-2">
        <svg
          viewBox="0 0 860 220"
          className="h-auto min-w-[680px] w-full select-none"
          role="img"
          aria-label={isId ? "Diagram Transmisi Makro" : "Macro Transmission Diagram"}
        >
          <defs>
            <marker id="domino-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-phi)" />
            </marker>
            <marker id="domino-arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--semantic-warn)" />
            </marker>
          </defs>

          <g
            {...makeSvgInteractiveProps(
              isId ? DOMINO_LINKS.fed_tips.labelId : DOMINO_LINKS.fed_tips.labelEn,
              () => setActiveLink("fed_tips")
            )}
          >
            <line
              x1="176"
              y1="110"
              x2="232"
              y2="110"
              stroke={activeLink === "fed_tips" ? "var(--semantic-warn)" : "var(--accent-phi)"}
              strokeWidth={activeLink === "fed_tips" ? 3 : 2}
              markerEnd={activeLink === "fed_tips" ? "url(#domino-arrow-active)" : "url(#domino-arrow)"}
            />
            <rect
              x="184"
              y="88"
              width="40"
              height="16"
              rx="4"
              fill="var(--bg-surface)"
              stroke={activeLink === "fed_tips" ? "var(--semantic-warn)" : "var(--border-subtle)"}
            />
            <text x="204" y="99" textAnchor="middle" fontSize="9" fill="var(--ink-primary)" fontWeight="600">
              {isId ? "Klik" : "Why?"}
            </text>
          </g>

          <g
            {...makeSvgInteractiveProps(
              isId ? DOMINO_LINKS.tips_dxy.labelId : DOMINO_LINKS.tips_dxy.labelEn,
              () => setActiveLink("tips_dxy")
            )}
          >
            <line
              x1="406"
              y1="110"
              x2="462"
              y2="110"
              stroke={activeLink === "tips_dxy" ? "var(--semantic-warn)" : "var(--accent-phi)"}
              strokeWidth={activeLink === "tips_dxy" ? 3 : 2}
              markerEnd={activeLink === "tips_dxy" ? "url(#domino-arrow-active)" : "url(#domino-arrow)"}
            />
            <rect
              x="414"
              y="88"
              width="40"
              height="16"
              rx="4"
              fill="var(--bg-surface)"
              stroke={activeLink === "tips_dxy" ? "var(--semantic-warn)" : "var(--border-subtle)"}
            />
            <text x="434" y="99" textAnchor="middle" fontSize="9" fill="var(--ink-primary)" fontWeight="600">
              {isId ? "Klik" : "Why?"}
            </text>
          </g>

          <g
            {...makeSvgInteractiveProps(
              isId ? DOMINO_LINKS.dxy_gold.labelId : DOMINO_LINKS.dxy_gold.labelEn,
              () => setActiveLink("dxy_gold")
            )}
          >
            <path
              d="M 636 92 C 668 92, 668 42, 698 42"
              fill="none"
              stroke={activeLink === "dxy_gold" ? "var(--semantic-warn)" : "var(--accent-phi)"}
              strokeWidth={activeLink === "dxy_gold" ? 3 : 2}
              markerEnd={activeLink === "dxy_gold" ? "url(#domino-arrow-active)" : "url(#domino-arrow)"}
            />
          </g>

          <g
            {...makeSvgInteractiveProps(
              isId ? DOMINO_LINKS.tips_es1.labelId : DOMINO_LINKS.tips_es1.labelEn,
              () => setActiveLink("tips_es1")
            )}
          >
            <line
              x1="636"
              y1="110"
              x2="698"
              y2="110"
              stroke={activeLink === "tips_es1" ? "var(--semantic-warn)" : "var(--accent-phi)"}
              strokeWidth={activeLink === "tips_es1" ? 3 : 2}
              markerEnd={activeLink === "tips_es1" ? "url(#domino-arrow-active)" : "url(#domino-arrow)"}
            />
          </g>

          <g
            {...makeSvgInteractiveProps(
              isId ? DOMINO_LINKS.dxy_btc.labelId : DOMINO_LINKS.dxy_btc.labelEn,
              () => setActiveLink("dxy_btc")
            )}
          >
            <path
              d="M 636 128 C 668 128, 668 178, 698 178"
              fill="none"
              stroke={activeLink === "dxy_btc" ? "var(--semantic-warn)" : "var(--accent-phi)"}
              strokeWidth={activeLink === "dxy_btc" ? 3 : 2}
              markerEnd={activeLink === "dxy_btc" ? "url(#domino-arrow-active)" : "url(#domino-arrow)"}
            />
          </g>

          <g
            {...makeSvgInteractiveProps(
              isId ? "1. Kebijakan Fed (2Y): tampilkan transmisi ke TIPS" : "1. Fed Policy (2Y): inspect transmission to TIPS",
              () => setActiveLink("fed_tips")
            )}
          >
            <rect x="12" y="68" width="164" height="84" rx="8" fill={tFed.fill} stroke={tFed.stroke} strokeWidth="1.5" />
            <text x="24" y="88" fontSize="10" fill="var(--ink-muted)" fontWeight="600">
              {isId ? "1. KEBIJAKAN FED (2Y)" : "1. FED POLICY (2Y)"}
            </text>
            <text x="24" y="114" fontSize="20" fill="var(--ink-primary)" fontWeight="700" fontFamily="monospace">
              {dgs2.latest !== null ? `${formatNumber(dgs2.latest, 2)}%` : "—"}
            </text>
            <text x="24" y="136" fontSize="10" fill={tFed.badge} fontFamily="monospace" fontWeight="600">
              20D {dgs2.delta !== null ? `${formatSigned(dgs2.delta * 100, 0)} bp` : "—"}
            </text>
          </g>

          <g
            {...makeSvgInteractiveProps(
              isId ? "2. Real Yield (TIPS): tampilkan transmisi ke Broad USD" : "2. Real Yield (TIPS): inspect transmission to Broad USD",
              () => setActiveLink("tips_dxy")
            )}
          >
            <rect x="242" y="68" width="164" height="84" rx="8" fill={tTips.fill} stroke={tTips.stroke} strokeWidth="1.5" />
            <text x="254" y="88" fontSize="10" fill="var(--ink-muted)" fontWeight="600">
              2. REAL YIELD (TIPS)
            </text>
            <text x="254" y="114" fontSize="20" fill="var(--ink-primary)" fontWeight="700" fontFamily="monospace">
              {tips.latest !== null ? `${formatNumber(tips.latest, 2)}%` : "—"}
            </text>
            <text x="254" y="136" fontSize="10" fill={tTips.badge} fontFamily="monospace" fontWeight="600">
              20D {tips.delta !== null ? `${formatSigned(tips.delta * 100, 0)} bp` : "—"}
            </text>
          </g>

          <g
            {...makeSvgInteractiveProps(
              isId ? "3. Broad USD (DTWEXBGS): tampilkan transmisi ke Emas" : "3. Broad USD (DTWEXBGS): inspect transmission to Gold",
              () => setActiveLink("dxy_gold")
            )}
          >
            <rect x="472" y="68" width="164" height="84" rx="8" fill={tDxy.fill} stroke={tDxy.stroke} strokeWidth="1.5" />
            <text x="484" y="88" fontSize="9.5" fill="var(--ink-muted)" fontWeight="600">
              3. BROAD USD (DTWEXBGS)
            </text>
            <text x="484" y="114" fontSize="20" fill="var(--ink-primary)" fontWeight="700" fontFamily="monospace">
              {dxy.latest !== null ? formatNumber(dxy.latest, 2) : "—"}
            </text>
            <text x="484" y="136" fontSize="10" fill={tDxy.badge} fontFamily="monospace" fontWeight="600">
              20D {dxy.delta !== null ? formatSigned(dxy.delta, 2) : "—"}
            </text>
          </g>

          <g
            {...makeSvgInteractiveProps(
              isId ? "Buka analisis lengkap XAUUSD" : "Open XAUUSD deep dive",
              () => openAssetDeepDive("XAUUSD")
            )}
          >
            <rect x="706" y="14" width="142" height="56" rx="7" fill={tXau.fill} stroke={tXau.stroke} strokeWidth="1.5" />
            <text x="718" y="34" fontSize="12" fill="var(--ink-primary)" fontWeight="700" fontFamily="monospace">
              XAUUSD
            </text>
            <text x="718" y="54" fontSize="10" fill={tXau.text} fontWeight="600" fontFamily="monospace">
              {xau ? `${xau.verdict} ${formatSigned(xau.score, 0)}` : "—"}
            </text>
          </g>

          <g
            {...makeSvgInteractiveProps(
              isId ? "Buka analisis lengkap ES1 (S&P 500)" : "Open ES1 (S&P 500) deep dive",
              () => openAssetDeepDive("ES1")
            )}
          >
            <rect x="706" y="82" width="142" height="56" rx="7" fill={tEs1.fill} stroke={tEs1.stroke} strokeWidth="1.5" />
            <text x="718" y="102" fontSize="12" fill="var(--ink-primary)" fontWeight="700" fontFamily="monospace">
              ES1 (S&amp;P 500)
            </text>
            <text x="718" y="122" fontSize="10" fill={tEs1.text} fontWeight="600" fontFamily="monospace">
              {es1 ? `${es1.verdict} ${formatSigned(es1.score, 0)}` : "—"}
            </text>
          </g>

          <g
            {...makeSvgInteractiveProps(
              isId ? "Buka analisis lengkap BTCUSD" : "Open BTCUSD deep dive",
              () => openAssetDeepDive("BTCUSD")
            )}
          >
            <rect x="706" y="150" width="142" height="56" rx="7" fill={tBtc.fill} stroke={tBtc.stroke} strokeWidth="1.5" />
            <text x="718" y="170" fontSize="12" fill="var(--ink-primary)" fontWeight="700" fontFamily="monospace">
              BTCUSD
            </text>
            <text x="718" y="190" fontSize="10" fill={tBtc.text} fontWeight="600" fontFamily="monospace">
              {btc ? `${btc.verdict} ${formatSigned(btc.score, 0)}` : "—"}
            </text>
          </g>
        </svg>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(DOMINO_LINKS) as DominoLinkId[]).map((id) => {
          const item = DOMINO_LINKS[id]
          const active = activeLink === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveLink(id)}
              className={cn(
                "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2 py-1 text-[10px] transition-colors sm:min-h-7",
                active
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/45 text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              {isId ? item.labelId : item.labelEn}
            </button>
          )
        })}
      </div>

      <div className="flex items-start gap-2.5 rounded-[5px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/25 px-3 py-2.5 text-xs">
        <Info size={15} className="mt-0.5 shrink-0 text-[var(--accent-phi)]" />
        <div className="space-y-0.5">
          <div className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
            {isId ? selectedCopy.labelId : selectedCopy.labelEn}
          </div>
          <p className="leading-relaxed text-foreground">
            {isId ? selectedCopy.explainId : selectedCopy.explainEn}
          </p>
        </div>
      </div>
    </Card>
  )
}
