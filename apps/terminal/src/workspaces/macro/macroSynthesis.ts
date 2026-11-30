export interface PillarConclusion {
  readonly block: string
  readonly verdictId: string
  readonly verdictEn: string
  readonly impactId: string
  readonly impactEn: string
}

export interface MasterMacroConclusion {
  readonly badgeId: string
  readonly badgeEn: string
  readonly summaryId: string
  readonly summaryEn: string
  readonly tailwinds: readonly string[]
  readonly headwinds: readonly string[]
  readonly allocationId: string
  readonly allocationEn: string
}

const PILLAR_NAMES_ID: Record<string, string> = {
  A: "Kebijakan & Kurva Yield",
  B: "Bunga Riil (Real Yield)",
  C: "Inflasi vs Target 2%",
  D: "Pertumbuhan & Tenaga Kerja",
  E: "Likuiditas The Fed",
  F: "Stres Kredit & Volatilitas"
}

const PILLAR_NAMES_EN: Record<string, string> = {
  A: "Policy & Yield Curve",
  B: "Real Yield (TIPS)",
  C: "Inflation vs 2% Target",
  D: "Growth & Labor",
  E: "Fed Liquidity",
  F: "Credit Stress & Vol"
}

export function buildPillarConclusion(block: string, z: number, state: string): PillarConclusion {
  const highPos = z >= 0.5
  const highNeg = z <= -0.5

  switch (block) {
    case "A":
      return {
        block,
        verdictId: highPos
          ? "Kurva obligasi kembali sehat/menanjak — rem moneter tidak lagi menekan ekstrem."
          : highNeg
            ? "Kurva masih ketat/terbalik — kebijakan suku bunga The Fed menahan ruang ekspansi."
            : `Sikap kebijakan & kurva sedang netral (${state}), pasar menunggu arah pemangkasan suku bunga berikutnya.`,
        verdictEn: highPos
          ? "Yield curve is positively sloped — monetary brakes are easing."
          : highNeg
            ? "Curve remains tight/inverted — Fed policy still restrains risk expansion."
            : `Policy and curve slope are neutral (${state}); markets await clearer Fed rate direction.`,
        impactId: highPos ? "Positif moderat bagi saham siklikal & kripto." : highNeg ? "Waspada sektor sensitif bunga; Dolar tertopang." : "Dampak netral lintas aset.",
        impactEn: highPos ? "Moderately supportive for cyclicals & crypto." : highNeg ? "Headwind for rate-sensitive assets; supports USD." : "Neutral cross-asset impulse."
      }
    case "B":
      return {
        block,
        verdictId: highPos
          ? "Bunga riil (TIPS 10Y) sedang turun — biaya peluang memegang aset tanpa bunga menjadi murah."
          : highNeg
            ? "Bunga riil (TIPS 10Y) tinggi/naik — obligasi aman memberi imbal hasil riil ketat yang menyedot dana."
            : `Bunga riil berada di zona tengah (${state}), belum menjadi pendorong atau penghambat ekstrem.`,
        verdictEn: highPos
          ? "10Y real yields are falling — lower opportunity cost supports duration and non-yielding assets."
          : highNeg
            ? "10Y real yields are elevated — tight real rates pull capital away from gold and growth assets."
            : `Real yields are near equilibrium (${state}).`,
        impactId: highPos ? "Angin pendorong terkuat bagi XAUUSD, XAGUSD, BTC, dan Nasdaq." : highNeg ? "Tekanan utama bagi Emas (XAUUSD), Perak, dan saham teknologi." : "Emas & FX cenderung mengikuti katalis jangka pendek.",
        impactEn: highPos ? "Primary tailwind for Gold, Silver, BTC, and Nasdaq." : highNeg ? "Main headwind for Gold, Silver, and high-duration equities." : "Metals & FX trade mostly on tactical catalysts."
      }
    case "C":
      return {
        block,
        verdictId: highPos
          ? "Inflasi tenang mendekati target 2% The Fed — membuka ruang pelonggaran moneter."
          : highNeg
            ? `Inflasi menyimpang dari target 2% (${state}) — mempersempit ruang pemangkasan suku bunga The Fed.`
            : `Laju inflasi relatif stabil (${state}), belum memicu kepanikan kebijakan baru.`,
        verdictEn: highPos
          ? "Inflation is anchored near the 2% Fed mandate, leaving room for dovish policy."
          : highNeg
            ? `Inflation deviates from the 2% target (${state}), constraining Fed easing capacity.`
            : `Inflation momentum is contained (${state}).`,
        impactId: highPos ? "Ramah bagi obligasi, saham, dan kripto." : highNeg ? "Berisiko memicu The Fed hawkish; pantau kejutan CPI/PCE." : "Tidak menjadi penghalang utama tren.",
        impactEn: highPos ? "Supportive for bonds, equities, and crypto." : highNeg ? "Keeps hawkish Fed risk alive; watch CPI/PCE surprises." : "Not an active trend blocker."
      }
    case "D":
      return {
        block,
        verdictId: highPos
          ? "Pasar tenaga kerja & pertumbuhan AS masih solid — risiko resesi mendadak rendah."
          : highNeg
            ? "Klaim pengangguran meningkat / pertumbuhan melambat — ekonomi mulai kehilangan tenaga."
            : `Aktivitas pertumbuhan & tenaga kerja stabil (${state}) tanpa tanda overheating ekstrem.`,
        verdictEn: highPos
          ? "US labor market and growth remain resilient — low imminent recession risk."
          : highNeg
            ? "Rising jobless claims / cooling activity signal slowing real-economy momentum."
            : `Growth and labor pulse are steady (${state}).`,
        impactId: highPos ? "Mendukung indeks AS (ES/NQ), minyak (CL), dan tembaga (HG)." : highNeg ? "Waspada penurunan komoditas industri; obligasi & emas diuntungkan saat resesi." : "Mendukung pergerakan rotasional.",
        impactEn: highPos ? "Supports US equities, crude oil, and copper." : highNeg ? "Headwind for industrial cyclicals; favors defensive duration/gold." : "Favors rotational market action."
      }
    case "E":
      return {
        block,
        verdictId: highPos
          ? "Likuiditas bersih sistem keuangan sedang mengembang — air pasang membantu aset berisiko."
          : highNeg
            ? "Likuiditas sedang menyusut (QT / kenaikan TGA) — bahan bakar reli aset beta tinggi menipis."
            : `Aliran likuiditas bank sentral datar (${state}), pasar mengandalkan rotasi internal.`,
        verdictEn: highPos
          ? "System net liquidity is expanding — rising tide supports risk beta."
          : highNeg
            ? "Net liquidity is contracting (QT / TGA rebuild) — caps high-beta breakouts."
            : `Central bank liquidity flow is flat (${state}).`,
        impactId: highPos ? "Sangat positif bagi BTCUSD, ETHUSD, dan saham pertumbuhan." : highNeg ? "Hati-hati breakout palsu pada kripto & aset beta tinggi." : "Efek likuiditas netral.",
        impactEn: highPos ? "Strong tailwind for BTC, ETH, and high-beta risk." : highNeg ? "Higher false-breakout risk in crypto and beta." : "Neutral liquidity backdrop."
      }
    default:
      return {
        block,
        verdictId: highPos
          ? "Spread kredit korporasi sangat tenang — investor institusi tidak takut gagal bayar."
          : highNeg
            ? "Stres kredit / spread obligasi berisiko melebar — alarm RISK-OFF sedang menyala!"
            : `Pasar kredit & volatilitas terkendali (${state}).`,
        verdictEn: highPos
          ? "High-yield credit spreads are calm — institutional credit risk appetite is healthy."
          : highNeg
            ? "Credit spreads are widening — active RISK-OFF warning!"
            : `Credit markets and volatility are contained (${state}).`,
        impactId: highPos ? "Aman untuk strategi trend-following normal." : highNeg ? "Kecilkan ukuran lot, hindari leverage agresif, waspadai gap tajam." : "Risiko sistemik rendah.",
        impactEn: highPos ? "Healthy environment for normal trend sizing." : highNeg ? "Cut position size, avoid leverage, guard against sharp gaps." : "Low systemic stress."
      }
  }
}

export function buildMasterMacroConclusion(
  regimeScore: number | null | undefined,
  regimeState: string | null | undefined,
  pillars: readonly { readonly block: string; readonly z: number; readonly state: string }[]
): MasterMacroConclusion {
  const score = typeof regimeScore === "number" && Number.isFinite(regimeScore) ? regimeScore : 0
  const tailwinds = pillars
    .filter((p) => p.z >= 0.35)
    .sort((a, b) => b.z - a.z)
    .map((p) => `${p.block} (${PILLAR_NAMES_ID[p.block]}: +${p.z.toFixed(2)})`)
  const headwinds = pillars
    .filter((p) => p.z <= -0.35)
    .sort((a, b) => a.z - b.z)
    .map((p) => `${p.block} (${PILLAR_NAMES_ID[p.block]}: ${p.z.toFixed(2)})`)

  const tailwindsEn = pillars
    .filter((p) => p.z >= 0.35)
    .sort((a, b) => b.z - a.z)
    .map((p) => `${p.block} (${PILLAR_NAMES_EN[p.block]}: +${p.z.toFixed(2)})`)
  const headwindsEn = pillars
    .filter((p) => p.z <= -0.35)
    .sort((a, b) => a.z - b.z)
    .map((p) => `${p.block} (${PILLAR_NAMES_EN[p.block]}: ${p.z.toFixed(2)})`)

  if (score >= 0.5) {
    return {
      badgeId: `RISK-ON (${regimeState ?? "EXPANSIVE"})`,
      badgeEn: `RISK-ON (${regimeState ?? "EXPANSIVE"})`,
      summaryId: `Mayoritas pilar makro sedang mendukung ekspansi (Regime ${score >= 0 ? "+" : ""}${score.toFixed(2)}). Penopang utama datang dari ${tailwinds.slice(0, 2).join(" & ") || "keseimbangan lintas pilar"}.`,
      summaryEn: `Macro pillars align constructively (Regime +${score.toFixed(2)}), led by ${tailwindsEn.slice(0, 2).join(" & ") || "broad balance"}.`,
      tailwinds,
      headwinds,
      allocationId: "Bias selektif LONG pada aset berisiko (BTC/ETH, indeks, komoditas) saat pullback ke level AMT; tetap pantau hambatan lokal bila ada.",
      allocationEn: "Constructive bias for risk-on longs (crypto, equities, metals) on AMT level pullbacks with standard risk."
    }
  }
  if (score <= -0.5) {
    return {
      badgeId: `RISK-OFF / DEFENSIF (${regimeState ?? "TIGHT"})`,
      badgeEn: `RISK-OFF / DEFENSIVE (${regimeState ?? "TIGHT"})`,
      summaryId: `Tekanan makro mendominasi (Regime ${score.toFixed(2)}), ditarik turun terutama oleh ${headwinds.slice(0, 2).join(" & ") || "pengetatan kondisi finansial"}.`,
      summaryEn: `Macro headwinds dominate (Regime ${score.toFixed(2)}), dragged primarily by ${headwindsEn.slice(0, 2).join(" & ") || "tight financial conditions"}.`,
      tailwinds,
      headwinds,
      allocationId: "Kecilkan ukuran posisi (sizing defensif), hindari mengejar breakout agresif, dan prioritaskan proteksi modal / aset lindung nilai.",
      allocationEn: "Reduce position sizing, avoid chasing aggressive breakouts, and prioritize capital preservation."
    }
  }
  return {
    badgeId: `NETRAL / TARIK-MENARIK (${regimeState ?? "NEUTRAL"})`,
    badgeEn: `NEUTRAL / MIXED (${regimeState ?? "NEUTRAL"})`,
    summaryId: `Enam pilar makro sedang saling tarik-menarik (Regime ${score >= 0 ? "+" : ""}${score.toFixed(2)}): pendorong ${tailwinds.slice(0, 2).join(" & ") || "moderat"} berhadapan dengan beban ${headwinds.slice(0, 2).join(" & ") || "moderat"}.`,
    summaryEn: `Macro pillars are mixed (Regime ${score >= 0 ? "+" : ""}${score.toFixed(2)}): tailwinds from ${tailwindsEn.slice(0, 2).join(" & ") || "moderate factors"} offset headwinds in ${headwindsEn.slice(0, 2).join(" & ") || "tighter legs"}.`,
    tailwinds,
    headwinds,
    allocationId: "Mode taktis/rotasional: jangan pakai keyakinan satu arah secara buta — fokus pada setup Playbook realtime dengan R:R ketat dan konfirmasi arus Flow/COT.",
    allocationEn: "Tactical/rotational regime: avoid blind directional leverage—focus on high-R:R realtime Playbook setups confirmed by Flow/COT."
  }
}
