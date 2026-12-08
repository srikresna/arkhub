import { resolveFxQuoteToUsdRate } from "./watchCanonicalSizing"
import {
  boolExtra,
  fmtBandClause,
  fmtDeltaClause,
  fmtNum,
  fmtSigned,
  fmtUnitValue,
  joinParens,
  numExtra,
  strExtra,
  type TierARule,
  type VerdictLang,
  type VerdictSeverity
} from "./watchVerdictsTypes"

function formatAssetSpotPrice(symbol: string, price: number, lang: VerdictLang): string {
  const fx = resolveFxQuoteToUsdRate(symbol, price)
  if (fx.isFx) {
    const digits = fx.quoteCurrency === "JPY" ? 2 : 4
    return fmtNum(price, digits, lang)
  }
  if (fx.canonicalSymbol === "DXY") {
    return fmtNum(price, 2, lang)
  }
  return fmtUnitValue(price, "price", lang)
}

export const WATCH_VERDICT_ASSET_RULES: Readonly<Record<string, TierARule>> = {
  ASSET_IMPACT: (inp) => {
    const isId = inp.lang === "id"
    const symbol = strExtra(inp.extra, "symbol") ?? inp.label ?? inp.metricId
    const score = inp.value ?? 0
    const verdict = (inp.state ?? (score >= 20 ? "TAILWIND" : score <= -20 ? "HEADWIND" : "MIXED")).toUpperCase()
    const price = numExtra(inp.extra, "price")
    const fastScore = numExtra(inp.extra, "fastScore")
    const topDriver = strExtra(inp.extra, "topDriverLabel")
    const topShare = numExtra(inp.extra, "topDriverSharePct")
    const vetoActive = boolExtra(inp.extra, "vetoActive")
    const defensiveOverlay = boolExtra(inp.extra, "defensiveOverlayActive")

    const pricePart =
      price !== null
        ? `${formatAssetSpotPrice(symbol, price, inp.lang)}${inp.delta !== null ? `, ${fmtDeltaClause(inp.delta, "%", inp.deltaWindowLabel, inp.lang)}` : ""}`
        : inp.delta !== null
          ? fmtDeltaClause(inp.delta, "%", inp.deltaWindowLabel, inp.lang)
          : ""
    const fastAligned =
      fastScore !== null &&
      ((score >= 20 && fastScore >= 20) || (score <= -20 && fastScore <= -20))
    const fastOpposing =
      fastScore !== null &&
      ((score >= 20 && fastScore <= -20) || (score <= -20 && fastScore >= 20))
    const alignPart =
      fastScore !== null
        ? fastAligned
          ? isId
            ? ` searah bias cepat 1–5h (${fmtSigned(fastScore, 0, inp.lang)})`
            : ` aligned with 1–5D fast bias (${fmtSigned(fastScore, 0, inp.lang)})`
          : fastOpposing
            ? isId
              ? ` berbeda arah dari bias cepat 1–5h (${fmtSigned(fastScore, 0, inp.lang)})`
              : ` diverging from 1–5D fast bias (${fmtSigned(fastScore, 0, inp.lang)})`
            : isId
              ? ` dengan bias cepat 1–5h netral (${fmtSigned(fastScore, 0, inp.lang)})`
              : ` with neutral 1–5D fast bias (${fmtSigned(fastScore, 0, inp.lang)})`
        : ""
    const shapleyPart =
      topDriver && topShare !== null
        ? isId
          ? `, dengan penggerak dominan ${topDriver} (${fmtNum(topShare, 0, inp.lang)}% R²)`
          : `, led by ${topDriver} (${fmtNum(topShare, 0, inp.lang)}% R²)`
        : ""

    let implication: string
    let severity: VerdictSeverity
    let watchNextId: string
    let watchNextEn: string
    if (vetoActive) {
      severity = "stress"
      implication = isId
        ? "Gerbang veto risiko aktif sehingga eksposur long agresif ditahan (0×) sampai tekanan stres mereda."
        : "Active risk veto suspends aggressive long exposure (0×) until stress conditions normalize."
      watchNextId =
        "Pantau penonaktifan gerbang veto risiko RQ-03 (Pilar F Z > −0,50 dan Likuiditas G3 Δ13W ≥ −$150B) sebelum menambah eksposur long."
      watchNextEn =
        "Watch for the RQ-03 risk veto gate clearing (Pillar F Z > −0.50 and G3 Liquidity Δ13W ≥ −$150B) before restoring long exposure."
    } else if (defensiveOverlay) {
      const headwindScore = verdict === "HEADWIND" || score <= -20
      severity = headwindScore ? "watch" : "opportunity"
      implication = headwindScore
        ? isId
          ? "Overlay defensif logam aktif sehingga sinyal short simetris ditahan, namun skor makro headwind menuntut sikap berhati-hati dan menunggu konfirmasi sebelum menambah posisi long."
          : "Defensive metals overlay suppresses symmetric shorting, while the macro headwind score calls for caution before adding long exposure."
        : isId
          ? "Overlay defensif logam aktif; secara historis kondisi ini mendukung bias long defensif dibandingkan posisi short simetris."
          : "Defensive metals overlay is active, historically favoring defensive long positioning over symmetric shorting."
      watchNextId =
        "Pantau berakhirnya rezim overlay defensif atau pemulihan skor di atas −20 sebelum mengambil bias arah penuh."
      watchNextEn =
        "Watch for defensive overlay deactivation or score recovery above −20 before taking full directional sizing."
    } else if (verdict === "TAILWIND") {
      severity = "opportunity"
      implication = isId
        ? "Kombinasi faktor fundamental dan aliran dana mendukung bias beli selama katalis utama tidak berbalik."
        : "Fundamental and flow drivers support upside positioning while primary catalysts hold."
      watchNextId =
        "Pantau jika skor komposit turun di bawah +20 atau bias cepat 1–5H berbalik negatif sebagai sinyal pengurangan posisi."
      watchNextEn =
        "Watch for composite score falling below +20 or 1–5D fast bias flipping negative as a position-trimming trigger."
    } else if (verdict === "HEADWIND") {
      severity = "stress"
      implication = isId
        ? "Tekanan makro dan arus dana membebani prospek kenaikan sehingga menuntut sikap defensif atau ukuran posisi lebih kecil."
        : "Macro and flow pressures weigh on upside prospects, warranting defensive positioning or reduced sizing."
      watchNextId =
        "Pantau pemulihan skor di atas −20 serta keselarasan positif bias cepat 1–5H sebelum masuk posisi long."
      watchNextEn =
        "Watch for score recovering above −20 alongside positive 1–5D fast-bias alignment before initiating long exposure."
    } else {
      severity = "watch"
      implication = isId
        ? "Faktor penopang dan penghambat saling mengimbangi sehingga keputusan arah membutuhkan konfirmasi lanjutan."
        : "Supportive and adverse factors offset each other, requiring further confirmation before directional sizing."
      watchNextId =
        "Pantau penembusan skor ≥ +20 (TAILWIND) atau ≤ −20 (HEADWIND) dengan keselarasan bias cepat 1–5H."
      watchNextEn =
        "Watch for score breaking ≥ +20 (TAILWIND) or ≤ −20 (HEADWIND) with 1–5D fast-bias confirmation."
    }

    const headline = isId
      ? `${symbol}${pricePart ? ` (${pricePart})` : ""} berada di zona ${verdict} (${fmtSigned(score, 0, inp.lang)})${alignPart}${shapleyPart}. ${implication}`
      : `${symbol}${pricePart ? ` (${pricePart})` : ""} sits in ${verdict} territory (${fmtSigned(score, 0, inp.lang)})${alignPart}${shapleyPart}. ${implication}`
    return { headline, severity, watchNextId, watchNextEn }
  },
  FCIG: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data Fed FCI-G belum tersedia." : "Fed FCI-G data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau indeks FCI-G terhadap ambang pengetatan ≥ +0,30 pp dan pelonggaran ≤ −0,30 pp.",
        watchNextEn: "Watch FCI-G against the ≥ +0.30 pp tightening and ≤ −0.30 pp easing thresholds."
      }
    }
    const dir = fmtDeltaClause(inp.delta, "pp", inp.deltaWindowLabel, inp.lang)
    const tightening = v >= 0.3 || (inp.delta !== null && inp.delta >= 0.2)
    const easing = v <= -0.3 || (inp.delta !== null && inp.delta <= -0.2)
    const severity: VerdictSeverity = tightening ? "watch" : easing ? "opportunity" : "calm"
    const condImpl = tightening
      ? isId
        ? "Impuls kondisi finansial mengetat dan menjadi hambatan bagi pertumbuhan PDB kuartal mendatang serta likuiditas aset risiko."
        : "Financial conditions impulse is tightening, creating a headwind for forward GDP growth and risk-asset liquidity."
      : easing
        ? isId
          ? "Pelunakan impuls kondisi finansial mendukung ekspansi kredit, kripto, dan saham siklikal."
          : "Easing financial conditions impulse supports credit expansion, crypto, and cyclical equities."
        : isId
          ? "Impuls kondisi finansial berada di kisaran netral terhadap pertumbuhan ekonomi."
          : "Financial conditions impulse sits near neutral for forward economic growth."

    const headline = isId
      ? `Indeks Kondisi Finansial The Fed (FCI-G) berada di ${fmtSigned(v, 2, inp.lang)} pp${joinParens([dir])}. ${condImpl}`
      : `Fed Financial Conditions Impulse (FCI-G) stands at ${fmtSigned(v, 2, inp.lang)} pp${joinParens([dir])}. ${condImpl}`
    const watchNextId = tightening
      ? "Pantau apakah pengetatan FCI-G berlanjut di atas +0,30 pp atau mereda di bawah 0,00 pp."
      : easing
        ? "Pantau kestabilan FCI-G di bawah −0,30 pp untuk menjaga dukungan likuiditas pertumbuhan."
        : "Pantau pergeseran FCI-G melampaui ±0,30 pp atau perubahan Δ ≥ ±0,20 pp."
    const watchNextEn = tightening
      ? "Watch whether FCI-G tightening persists above +0.30 pp or moderates back below 0.00 pp."
      : easing
        ? "Watch for FCI-G holding below −0.30 pp to sustain growth-supportive financial conditions."
        : "Watch for FCI-G breaking beyond ±0.30 pp or shifting by ≥ ±0.20 pp."
    return { headline, severity, watchNextId, watchNextEn }
  },
  FINANCIAL_CONDITIONS: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data stres finansial belum tersedia." : "Financial stress data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau indeks kondisi finansial terhadap ambang stres z ≥ +1,00σ (persentil ≥ 80).",
        watchNextEn: "Watch financial conditions indices against the z ≥ +1.00σ (≥ 80th percentile) stress threshold."
      }
    }
    const name = inp.label ?? inp.metricId
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, inp.unit, inp.deltaWindowLabel, inp.lang)
    const z = inp.zScore ?? 0
    const stressed = allowStats && (z >= 1.0 || (inp.percentile !== null && inp.percentile !== undefined && inp.percentile >= 80))
    const loose = allowStats && (z <= -0.5 || (inp.percentile !== null && inp.percentile !== undefined && inp.percentile <= 25))
    const severity: VerdictSeverity = stressed ? "stress" : loose ? "calm" : "watch"
    const condImpl = stressed
      ? isId
        ? "Kondisi pasar kredit dan keuangan lebih ketat dari norma historis, meningkatkan risiko koreksi aset berisiko."
        : "Credit and financial conditions are tighter than historical norms, elevating drawdown risk across risk assets."
      : loose
        ? isId
          ? "Kondisi keuangan lebih longgar dari rata-rata historis, mendukung selera risiko pasar."
          : "Financial conditions are looser than historical averages, supporting market risk appetite."
        : isId
          ? "Kondisi keuangan berada dalam rentang normal tanpa eskalasi tekanan sistemik."
          : "Financial conditions remain within normal historical ranges without systemic stress."

    const headline = isId
      ? `${name} berada di ${fmtNum(v, 2, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
      : `${name} stands at ${fmtNum(v, 2, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = stressed
      ? "Pantau penurunan z-score kembali di bawah +1,00σ (persentil < 80) untuk meredakan tekanan sistemik."
      : loose
        ? "Pantau kenaikan z-score di atas −0,50σ sebagai tanda awal normalisasi kondisi kredit."
        : "Pantau penembusan z ≥ +1,00σ (pengetatan) atau z ≤ −0,50σ (pelonggaran)."
    const watchNextEn = stressed
      ? "Watch for the z-score receding below +1.00σ (< 80th percentile) to ease systemic stress."
      : loose
        ? "Watch for the z-score rising above −0.50σ as an early sign of credit normalization."
        : "Watch for a break above z ≥ +1.00σ (tightening) or below z ≤ −0.50σ (easing)."
    return { headline, severity, watchNextId, watchNextEn }
  },
  VIX_TERM: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data struktur VIX9D/VIX belum tersedia." : "VIX9D/VIX term structure data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rasio VIX9D/VIX terhadap ambang Backwardation 1,00× dan Contango dalam < 0,85×.",
        watchNextEn: "Watch the VIX9D/VIX ratio against the 1.00× Backwardation line and < 0.85× deep Contango."
      }
    }
    const dir = fmtDeltaClause(inp.delta, "ratio", inp.deltaWindowLabel, inp.lang)
    const backwardation = v >= 1.0 || (inp.state ?? "").toUpperCase() === "BACKWARDATION"
    const deepContango = v < 0.85
    const severity: VerdictSeverity = backwardation ? "stress" : deepContango ? "calm" : "watch"
    const condImpl = backwardation
      ? isId
        ? "Struktur Backwardation (≥ 1,00) menandakan lonjakan permintaan lindung nilai jangka pendek (1–5 hari) yang menaikkan risiko volatilitas harian pada indeks saham."
        : "Backwardation (≥ 1.00) signals acute short-term hedging demand (1–5D), elevating daily equity volatility risk."
      : deepContango
        ? isId
          ? "Struktur Contango dalam menandakan tekanan hedging jangka pendek rendah dan lingkungan ekuitas yang tenang."
          : "Steep Contango reflects subdued near-term hedging demand and a calm equity backdrop."
        : isId
          ? "Struktur kurva volatilitas VIX berada pada kemiringan normal."
          : "VIX volatility term structure sits at a normal slope."

    const headline = isId
      ? `Rasio VIX9D/VIX berada di ${fmtNum(v, 2, inp.lang)}×${joinParens([dir])}. ${condImpl}`
      : `VIX9D/VIX ratio stands at ${fmtNum(v, 2, inp.lang)}×${joinParens([dir])}. ${condImpl}`
    const watchNextId = backwardation
      ? "Pantau penurunan rasio VIX9D/VIX kembali di bawah 1,00× (Contango) sebelum menambah risiko ekuitas."
      : deepContango
        ? "Pantau lonjakan rasio menembus 0,95×–1,00× sebagai sinyal awal kenaikan permintaan hedging jangka pendek."
        : "Pantau penembusan rasio ≥ 1,00× (Backwardation) atau turun < 0,85× (Contango dalam)."
    const watchNextEn = backwardation
      ? "Watch for VIX9D/VIX dropping back below 1.00× (Contango) before adding equity risk."
      : deepContango
        ? "Watch for the ratio spiking toward 0.95×–1.00× as an early signal of rising near-term hedging."
        : "Watch for a break ≥ 1.00× (Backwardation) or compression < 0.85× (steep Contango)."
    return { headline, severity, watchNextId, watchNextEn }
  },
  MOVE: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data MOVE Bond Volatility belum tersedia." : "MOVE bond volatility data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau indeks MOVE terhadap ambang stres ≥ 115 dan zona tenang ≤ 85.",
        watchNextEn: "Watch the MOVE index against the ≥ 115 stress threshold and ≤ 85 calm zone."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "index", inp.deltaWindowLabel, inp.lang)
    const stress = v >= 115 || (inp.delta !== null && inp.delta >= 15)
    const calm = v <= 85
    const severity: VerdictSeverity = stress ? "stress" : calm ? "calm" : "watch"
    const condImpl = stress
      ? isId
        ? "Volatilitas obligasi Treasury yang tinggi memperketat kolateral lintas pasar dan meningkatkan risiko pelemahan ekuitas serta unwind carry USDJPY."
        : "Elevated Treasury volatility tightens cross-market collateral and raises equity drawdown and USDJPY carry-unwind risk."
      : calm
        ? isId
          ? "Volatilitas pasar obligasi rendah menstabilkan biaya diskonto dan mendukung strategi carry serta aset berisiko."
          : "Subdued bond volatility stabilizes discount rates and supports carry strategies and risk assets."
        : isId
          ? "Volatilitas obligasi Treasury berada di rentang moderat tanpa tekanan kolateral akut."
          : "Treasury volatility sits in a moderate range without acute collateral stress."

    const headline = isId
      ? `Indeks Volatilitas Obligasi MOVE berada di ${fmtNum(v, 1, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
      : `ICE BofA MOVE bond volatility sits at ${fmtNum(v, 1, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = stress
      ? "Pantau penurunan MOVE di bawah 100–115 untuk menstabilkan kolateral obligasi dan carry FX."
      : calm
        ? "Pantau lonjakan MOVE menembus 100 atau kenaikan Δ ≥ +15 poin menjelang rilis suku bunga."
        : "Pantau penembusan MOVE ≥ 115 (stres kolateral) atau penurunan ≤ 85 (tenang)."
    const watchNextEn = stress
      ? "Watch for MOVE subsiding below 100–115 to stabilize Treasury collateral and FX carry trades."
      : calm
        ? "Watch for MOVE breaking above 100 or surging ≥ +15 pts ahead of key rate events."
        : "Watch for MOVE breaking ≥ 115 (collateral stress) or falling ≤ 85 (calm)."
    return { headline, severity, watchNextId, watchNextEn }
  },
  SKEW: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data CBOE SKEW belum tersedia." : "CBOE SKEW data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau CBOE SKEW terhadap zona hedging tinggi ≥ 148 dan rendah ≤ 125.",
        watchNextEn: "Watch CBOE SKEW against the ≥ 148 heavy-hedging and ≤ 125 low-hedging thresholds."
      }
    }
    const dir = fmtDeltaClause(inp.delta, "index", inp.deltaWindowLabel, inp.lang)
    const high = v >= 148
    const low = v <= 125
    const severity: VerdictSeverity = high ? "watch" : low ? "calm" : "calm"
    const condImpl = high
      ? isId
        ? "Institusi membayar premi tinggi untuk proteksi penurunan tajam (OTM put), menandakan lindung nilai risiko ekor aktif di S&P 500."
        : "Institutions are paying elevated premia for OTM put protection, indicating active left-tail hedging in S&P 500."
      : low
        ? isId
          ? "Permintaan proteksi ekor kiri rendah, mencerminkan ekspektasi risiko penurunan ekstrem yang terbatas."
          : "Demand for left-tail protection is low, reflecting limited pricing of extreme equity drawdowns."
        : isId
          ? "Pricing proteksi risiko ekor berada pada tingkat historis wajar."
          : "Tail-risk protection pricing sits near historical norms."

    const headline = isId
      ? `CBOE SKEW berada di ${fmtNum(v, 1, inp.lang)}${joinParens([dir])}. ${condImpl}`
      : `CBOE SKEW stands at ${fmtNum(v, 1, inp.lang)}${joinParens([dir])}. ${condImpl}`
    const watchNextId = high
      ? "Pantau apakah SKEW tetap ≥ 148 disertai kenaikan VIX9D/VIX ≥ 1,00× sebagai konfirmasi stres ekuitas."
      : "Pantau kenaikan CBOE SKEW ≥ 148 sebagai indikasi akumulasi proteksi put OTM institusi."
    const watchNextEn = high
      ? "Watch whether SKEW stays ≥ 148 alongside VIX9D/VIX ≥ 1.00× to confirm active equity stress."
      : "Watch for CBOE SKEW climbing ≥ 148 as a sign of institutional OTM put accumulation."
    return { headline, severity, watchNextId, watchNextEn }
  },
  CVOL_SKEW: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data CME CVOL Skew belum tersedia." : "CME CVOL skew data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau CME CVOL Skew terhadap ambang bias opsi beli (≥ +1,50) dan bias opsi jual (≤ −1,50).",
        watchNextEn: "Watch CME CVOL Skew against the call-skew (≥ +1.50) and put-skew (≤ −1.50) thresholds."
      }
    }
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "CME"
    const regime = (inp.state ?? (v >= 1.5 ? "CALL_SKEW" : v <= -1.5 ? "PUT_SKEW" : "BALANCED")).toUpperCase()
    const regimeLabel =
      regime === "CALL_SKEW"
        ? isId
          ? "bias opsi beli"
          : "call skew"
        : regime === "PUT_SKEW"
          ? isId
            ? "bias opsi jual"
            : "put skew"
          : isId
            ? "seimbang"
            : "balanced"
    const severity: VerdictSeverity =
      regime === "CALL_SKEW" ? "opportunity" : regime === "PUT_SKEW" ? "watch" : "calm"
    const condImpl =
      regime === "CALL_SKEW"
        ? isId
          ? "Permintaan opsi beli sisi atas lebih tinggi daripada opsi jual, mencerminkan ekspektasi risiko kenaikan harga."
          : "Upside call demand exceeds downside put demand, reflecting asymmetric upside pricing."
        : regime === "PUT_SKEW"
          ? isId
            ? "Pasar membayar premi lebih mahal untuk proteksi penurunan, menandakan sikap defensif pada opsi jangka pendek."
            : "Markets are paying higher premia for downside protection, signaling defensive short-term option positioning."
          : isId
            ? "Distribusi volatilitas opsi sisi atas dan sisi bawah berada dalam keseimbangan."
            : "Upside and downside option volatility pricing remains balanced."

    const headline = isId
      ? `CME CVOL Skew ${asset} berada di ${fmtSigned(v, 2, inp.lang)} (${regimeLabel}). ${condImpl}`
      : `CME CVOL Skew for ${asset} sits at ${fmtSigned(v, 2, inp.lang)} (${regimeLabel}). ${condImpl}`
    const watchNextId =
      regime === "CALL_SKEW"
        ? "Pantau apakah skew bertahan ≥ +1,50 tanpa memicu jenuh beli atau berbalik di bawah +0,50."
        : regime === "PUT_SKEW"
          ? "Pantau pemulihan skew di atas −1,50 untuk mengonfirmasi meredanya permintaan proteksi penurunan."
          : "Pantau pergeseran skew menembus +1,50 (bias opsi beli) atau −1,50 (bias opsi jual)."
    const watchNextEn =
      regime === "CALL_SKEW"
        ? "Watch whether skew holds ≥ +1.50 or fades back below +0.50 as upside call demand cools."
        : regime === "PUT_SKEW"
          ? "Watch for skew recovering above −1.50 to confirm easing downside protection demand."
          : "Watch for skew breaking above +1.50 (call skew) or below −1.50 (put skew)."
    return { headline, severity, watchNextId, watchNextEn }
  },
  YIELD_DIFF_2Y: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data selisih yield 2Y belum tersedia." : "2Y sovereign yield spread data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau pergeseran selisih yield 2Y melampaui ±12 bp sebagai katalis arah FX utama.",
        watchNextEn: "Watch 2Y yield differential shifts beyond ±12 bp as a primary directional FX catalyst."
      }
    }
    const pairLabel = inp.label ?? "US−Global 2Y"
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang)
    const chg = inp.delta ?? 0
    const widening = chg >= 12
    const narrowing = chg <= -12
    const severity: VerdictSeverity = widening || narrowing ? "watch" : "calm"
    const condImpl = widening
      ? isId
        ? "Pelebaran keunggulan imbal hasil AS menopang arus modal ke USD dan membebani mata uang lawan."
        : "Widening US rate advantage supports capital flows into USD and weighs on counterpart FX."
      : narrowing
        ? isId
          ? "Penyempitan selisih imbal hasil AS mengurangi daya tarik carry USD dan memberi ruang penguatan bagi mata uang lawan."
          : "Narrowing US yield advantage reduces USD carry appeal and opens upside room for counterpart FX."
        : isId
          ? "Selisih imbal hasil obligasi 2Y bergerak stabil tanpa katalis arah baru bagi FX."
          : "2Y sovereign yield differentials remain stable without a fresh directional FX catalyst."

    const headline = isId
      ? `Selisih yield 2Y ${pairLabel} berada di ${fmtSigned(v, 0, inp.lang)} bp${joinParens([dir])}. ${condImpl}`
      : `${pairLabel} 2Y yield differential stands at ${fmtSigned(v, 0, inp.lang)} bp${joinParens([dir])}. ${condImpl}`
    const watchNextId = widening
      ? "Pantau apakah keunggulan yield 2Y AS terus melebar atau berbalik menyempit ≤ −12 bp."
      : narrowing
        ? "Pantau kelanjutan penyempitan spread 2Y atau pembalikan ≥ +12 bp yang dapat menopang kembali DXY."
        : "Pantau pergerakan selisih yield 2Y ≥ +12 bp atau ≤ −12 bp setelah rilis bank sentral."
    const watchNextEn = widening
      ? "Watch whether the US 2Y yield advantage keeps widening or reverses ≤ −12 bp narrower."
      : narrowing
        ? "Watch for continued 2Y spread compression or a ≥ +12 bp rebound that could re-support DXY."
        : "Watch for 2Y yield spread moves ≥ +12 bp or ≤ −12 bp around central-bank releases."
    return { headline, severity, watchNextId, watchNextEn }
  },
  COPPER_GOLD: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data rasio Copper/Gold belum tersedia." : "Copper/Gold ratio data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau perubahan rasio Copper/Gold melampaui ±3,0% untuk mendeteksi rotasi siklus.",
        watchNextEn: "Watch Copper/Gold ratio swings beyond ±3.0% to detect cyclical vs. defensive rotation."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "%", inp.deltaWindowLabel, inp.lang)
    const d = inp.delta ?? 0
    const rising = d >= 3.0
    const falling = d <= -3.0
    const severity: VerdictSeverity = rising ? "opportunity" : falling ? "watch" : "calm"
    const condImpl = rising
      ? isId
        ? "Rotasi pro-pertumbuhan sedang berlangsung: logam industri mengungguli emas, mendukung tembaga, saham siklikal, dan imbal hasil obligasi lebih tinggi."
        : "Pro-growth rotation is underway: industrial metals are outperforming gold, supporting copper, cyclical equities, and higher yields."
      : falling
        ? isId
          ? "Rotasi defensif sedang mendominasi: emas mengungguli tembaga, menandakan kehati-hatian terhadap siklus manufaktur global."
          : "Defensive rotation dominates: gold is outperforming copper, signaling caution on global manufacturing growth."
        : isId
          ? "Keseimbangan antara logam industri dan logam defensif belum menunjukkan rotasi siklus baru."
          : "Balance between industrial and defensive metals shows no fresh cyclical rotation."

    const headline = isId
      ? `Rasio Copper/Gold berada di ${fmtNum(v, 3, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
      : `Copper/Gold ratio stands at ${fmtNum(v, 3, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = rising
      ? "Pantau apakah rasio mempertahankan kenaikan ≥ +3,0% dan diikuti penguatan PMI/CFNAI."
      : falling
        ? "Pantau stabilisasi rasio di atas penurunan −3,0% sebelum menambah eksposur logam industri."
        : "Pantau penembusan perubahan rasio ≥ +3,0% (pro-pertumbuhan) atau ≤ −3,0% (rotasi defensif)."
    const watchNextEn = rising
      ? "Watch whether the ratio sustains its ≥ +3.0% advance alongside firmer PMI/CFNAI data."
      : falling
        ? "Watch for the ratio stabilizing above −3.0% contraction before adding industrial-metal exposure."
        : "Watch for ratio moves breaking ≥ +3.0% (pro-growth) or ≤ −3.0% (defensive rotation)."
    return { headline, severity, watchNextId, watchNextEn }
  }
}
