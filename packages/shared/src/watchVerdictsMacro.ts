import {
  fmtBandClause,
  fmtDeltaClause,
  fmtNum,
  fmtSigned,
  joinParens,
  strExtra,
  type TierARule,
  type VerdictSeverity
} from "./watchVerdictsTypes"

export const WATCH_VERDICT_MACRO_RULES: Readonly<Record<string, TierARule>> = {
  MACRO_REGIME: (inp) => {
    const score = inp.value ?? 0
    const quad = strExtra(inp.extra, "quadrant") ?? inp.state ?? "Mixed"
    const strongest = strExtra(inp.extra, "strongestPillar")
    const weakest = strExtra(inp.extra, "weakestPillar")
    const gateNote = strExtra(inp.extra, "riskGateStatus")
    const isId = inp.lang === "id"
    const scoreTxt = fmtSigned(score, 2, inp.lang)
    const regimeTag =
      score >= 0.3
        ? isId
          ? "Risk-On"
          : "Risk-On"
        : score <= -0.3
          ? isId
            ? "Risk-Off"
            : "Risk-Off"
          : isId
            ? "Transisi"
            : "Transition"
    const severity: VerdictSeverity =
      score <= -0.5 ? "stress" : score < 0.3 ? "watch" : score >= 0.5 ? "opportunity" : "calm"

    const pillarClause =
      strongest && weakest
        ? isId
          ? ` Penopang terkuat berasal dari ${strongest}, sedangkan tekanan utama datang dari ${weakest}.`
          : ` Strongest support comes from ${strongest}, while primary drag comes from ${weakest}.`
        : ""
    const gateClause = gateNote ? ` ${gateNote}` : ""
    const implication =
      score >= 0.3
        ? isId
          ? "Kondisi makro mendukung eksposur selektif pada aset siklikal, indeks saham, dan kripto dengan manajemen volatilitas disiplin."
          : "Macro conditions support selective exposure to cyclical assets, equities, and crypto with disciplined volatility sizing."
        : score <= -0.3
          ? isId
            ? "Kondisi makro menuntut pengurangan ukuran posisi aset berisiko dan prioritas pada aset defensif serta kas USD."
            : "Macro conditions warrant reduced risk-asset sizing and defensive tilt toward cash USD and hedges."
          : isId
            ? "Sinyal lintas pilar masih terpecah sehingga pergerakan aset lebih sensitif pada katalis spesifik instrumen."
            : "Cross-pillar signals remain split, leaving price action sensitive to asset-specific catalysts."

    const headline = isId
      ? `Skor Rezim Makro berada di ${scoreTxt} (${regimeTag} · ${quad}).${pillarClause} ${implication}${gateClause}`
      : `Macro Regime Score stands at ${scoreTxt} (${regimeTag} · ${quad}).${pillarClause} ${implication}${gateClause}`
    const watchNextId =
      score >= 0.3
        ? "Pantau penurunan skor komposit di bawah +0,30 atau pelebaran HY OAS ≥ 4,50% sebagai sinyal transisi defensif."
        : score <= -0.3
          ? "Pantau pemulihan skor komposit di atas −0,30 disertai penyempitan HY OAS < 4,00% dan EBP < +0,50 pp."
          : "Pantau penembusan skor komposit ≥ +0,30 (Risk-On) atau ≤ −0,30 (Risk-Off) untuk konfirmasi arah rezim."
    const watchNextEn =
      score >= 0.3
        ? "Watch for composite score dropping below +0.30 or HY OAS widening ≥ 4.50% as a defensive transition signal."
        : score <= -0.3
          ? "Watch for composite score reclaiming above −0.30 alongside HY OAS < 4.00% and EBP < +0.50 pp."
          : "Watch for composite score breaking ≥ +0.30 (Risk-On) or ≤ −0.30 (Risk-Off) for directional regime confirmation."
    return { headline, severity, watchNextId, watchNextEn }
  },
  DFII10: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data US 10Y Real Yield belum tersedia." : "US 10Y real yield data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis harian FRED DFII10 terhadap ambang 2,00%–2,25% dan pergerakan 20H ±8 bp.",
        watchNextEn: "Watch daily FRED DFII10 updates against the 2.00%–2.25% zone and ±8 bp 20D swings."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang, true)
    const bp = inp.delta !== null ? Math.round(inp.delta * 100) : 0
    const rising = bp >= 8
    const falling = bp <= -8
    const severity: VerdictSeverity =
      rising || v >= 2.25 ? "stress" : falling ? "opportunity" : "calm"
    const condImpl = rising
      ? isId
        ? "Biaya peluang memegang aset tanpa bunga meningkat, sehingga menekan emas, perak, dan saham pertumbuhan serta menopang USD."
        : "Higher real funding costs raise opportunity cost for non-yielding assets, pressuring gold, silver, and growth equities while supporting USD."
      : falling
        ? isId
          ? "Penurunan biaya modal riil melonggarkan valuasi saham pertumbuhan dan menjadi penopang utama bagi emas serta perak."
          : "Declining real discount rates ease valuation pressure on growth equities and support gold and silver."
        : isId
          ? "Biaya modal riil bergerak stabil sehingga arah logam mulia dan indeks saham lebih ditentukan oleh faktor USD dan arus dana."
          : "Real discount rates are stable, leaving metals and equities driven primarily by USD trends and institutional flows."

    const headline = isId
      ? `Imbal hasil riil AS 10Y berada di ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
      : `US 10Y real yield sits at ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
    const watchNextId =
      rising || v >= 2.25
        ? "Pantau penurunan DFII10 di bawah 2,00% atau pembalikan Δ20H ≤ −8 bp untuk meredakan tekanan pada emas dan saham pertumbuhan."
        : falling
          ? "Pantau apakah DFII10 bertahan di bawah 1,80% atau memantul ≥ +8 bp dalam 20H yang dapat memicu rotasi ke USD."
          : "Pantau penembusan DFII10 ≥ 2,25% (stres) atau pergerakan Δ20H melampaui ±8 bp sebagai pemicu arah baru."
    const watchNextEn =
      rising || v >= 2.25
        ? "Watch for DFII10 breaking below 2.00% or a ≤ −8 bp 20D reversal to relieve pressure on gold and growth equities."
        : falling
          ? "Watch whether DFII10 holds below 1.80% or rebounds ≥ +8 bp over 20D, which could trigger a USD rotation."
          : "Watch for DFII10 breaking ≥ 2.25% (stress) or a 20D move beyond ±8 bp as the next directional trigger."
    return { headline, severity, watchNextId, watchNextEn }
  },
  DGS2: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data yield US 2Y belum tersedia." : "US 2Y yield data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis harian yield US 2Y (DGS2) terhadap pergeseran ±10 bp dalam 20H.",
        watchNextEn: "Watch daily US 2Y yield (DGS2) prints for ±10 bp shifts over 20D."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang, true)
    const bp = inp.delta !== null ? Math.round(inp.delta * 100) : 0
    const hawkish = bp >= 10
    const dovish = bp <= -10
    const severity: VerdictSeverity = hawkish ? "watch" : dovish ? "opportunity" : "calm"
    const condImpl = hawkish
      ? isId
        ? "Pasar mengantisipasi suku bunga The Fed bertahan lebih ketat, memperkuat DXY dan USDJPY serta menekan EURUSD dan saham durasi panjang."
        : "Markets are repricing tighter Fed policy, supporting DXY and USDJPY while weighing on EURUSD and long-duration equities."
      : dovish
        ? isId
          ? "Ekspektasi pelonggaran suku bunga jangka pendek meningkat, melemahkan keunggulan carry USD dan menopang indeks saham serta emas."
          : "Front-end easing expectations are building, eroding USD carry support while lifting equities and gold."
        : isId
          ? "Ekspektasi jalur suku bunga The Fed 2 tahun relatif stabil tanpa repricing tajam."
          : "Front-end Fed policy expectations remain anchored without sharp repricing."

    const headline = isId
      ? `Yield Treasury AS 2Y berada di ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
      : `US 2Y Treasury yield stands at ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = hawkish
      ? "Pantau apakah DGS2 bertahan di atas level saat ini atau berbalik turun ≤ −10 bp setelah rilis CPI/NFP."
      : dovish
        ? "Pantau kelanjutan penurunan DGS2 atau pembalikan ≥ +10 bp jika data inflasi kembali mengejutkan ke atas."
        : "Pantau pergeseran DGS2 melampaui ±10 bp dalam 20H menjelang keputusan FOMC atau rilis tenaga kerja."
    const watchNextEn = hawkish
      ? "Watch whether DGS2 holds current highs or reverses ≤ −10 bp following upcoming CPI/NFP prints."
      : dovish
        ? "Watch for continued DGS2 compression or a ≥ +10 bp snapback if inflation data surprises to the upside."
        : "Watch for DGS2 repricing beyond ±10 bp over 20D ahead of FOMC decisions or labor prints."
    return { headline, severity, watchNextId, watchNextEn }
  },
  YIELD_CURVE: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data kemiringan kurva obligasi belum tersedia." : "Yield curve slope data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau spread kurva obligasi terhadap ambang 0,00% (inversi) dan pergeseran ≥ +15 bp.",
        watchNextEn: "Watch yield curve spreads against the 0.00% inversion line and ≥ +15 bp steepening moves."
      }
    }
    const is2s10s = inp.metricId.toUpperCase().includes("2S10S")
    const label =
      inp.label ??
      (isId
        ? is2s10s
          ? "Kurva 2s10s"
          : "Kurva 10Y−3M"
        : is2s10s
          ? "2s10s Yield Curve"
          : "10Y−3M Yield Curve")
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang, true)
    const inverted = v < 0
    const steepening = inp.delta !== null && inp.delta >= 0.15
    const severity: VerdictSeverity = inverted ? "stress" : steepening ? "watch" : "calm"
    const condImpl = inverted
      ? isId
        ? "Kurva terinversi menandakan kebijakan moneter restriktif dan tekanan margin kredit perbankan, meningkatkan kewaspadaan perlambatan siklus."
        : "An inverted curve signals restrictive monetary policy and compressed bank lending margins, elevating late-cycle slowdown risk."
      : steepening
        ? isId
          ? "Penajaman kurva mencerminkan normalisasi suku bunga jangka pendek atau kenaikan premi term, mendukung sektor siklikal dan perbankan."
          : "Curve steepening reflects front-end easing or rising term premium, supporting cyclical and financial equities."
        : isId
          ? "Kurva positif dan stabil menandakan transmisi kredit jangka panjang berjalan normal."
          : "A positive, steady curve indicates normal credit transmission across maturities."

    const headline = isId
      ? `${label} berada di ${fmtSigned(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
      : `${label} stands at ${fmtSigned(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = inverted
      ? "Pantau penembusan kurva kembali di atas 0,00% (disinversi) atau bull-steepening ≥ +15 bp sebagai sinyal transisi siklus."
      : steepening
        ? "Pantau apakah penajaman ≥ +15 bp didorong turunnya yield 2Y (pelonggaran) atau lonjakan yield 10Y (premi term)."
        : "Pantau jika spread kembali turun di bawah 0,00% atau menajam ≥ +15 bp dalam 20H."
    const watchNextEn = inverted
      ? "Watch for curve disinversion above 0.00% or ≥ +15 bp bull-steepening as a late-cycle transition signal."
      : steepening
        ? "Watch whether the ≥ +15 bp steepening is led by falling 2Y yields (easing) or rising 10Y yields (term premium)."
        : "Watch for the spread slipping back below 0.00% or steepening ≥ +15 bp over 20D."
    return { headline, severity, watchNextId, watchNextEn }
  },
  INFLATION_CORE: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data inflasi inti belum tersedia." : "Core inflation data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis bulanan inflasi inti terhadap ambang target 2,00%–2,30% dan batas panas ≥ 3,00%.",
        watchNextEn: "Watch monthly core inflation releases against the 2.00%–2.30% target band and ≥ 3.00% hot threshold."
      }
    }
    const name = inp.label ?? inp.metricId
    const idUpper = inp.metricId.toUpperCase()
    const isCpiBreakeven =
      idUpper.includes("T10YIE") || idUpper.includes("T5YIE") || idUpper.includes("T5YIFR")
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "%", inp.deltaWindowLabel, inp.lang)
    const targetCutoff = isCpiBreakeven ? 2.5 : 2.3
    const hot = v >= 3.0
    const aboveTarget = v > targetCutoff
    const cooling = v <= targetCutoff
    const severity: VerdictSeverity = hot ? "stress" : aboveTarget ? "watch" : "calm"
    const condImpl = isCpiBreakeven
      ? hot
        ? isId
          ? "Ekspektasi inflasi breakeven berbasis CPI berada jauh di atas jangkar 2,50% (setara target PCE 2%), menaikkan risiko de-anchoring dan tekanan naik pada yield nominal."
          : "CPI-linked breakeven inflation sits well above the 2.50% anchor (roughly 2% PCE equivalent), raising de-anchoring risk and upward pressure on nominal yields."
        : cooling
          ? isId
            ? "Ekspektasi inflasi breakeven berbasis CPI terjaga dalam rentang jangkar (≤ 2,50%, setara target PCE ~2%), menjaga kredibilitas inflasi jangka panjang."
            : "CPI-linked breakeven inflation remains anchored (≤ 2.50%, roughly consistent with the 2% PCE target), preserving long-term inflation credibility."
          : isId
            ? "Ekspektasi inflasi breakeven berbasis CPI sedikit di atas jangkar 2,50%, menandakan premi risiko inflasi yang perlu dipantau."
            : "CPI-linked breakeven inflation sits moderately above the 2.50% anchor, signaling mild inflation-risk pricing that warrants monitoring."
      : hot
        ? isId
          ? "Tekanan harga jauh di atas target 2% The Fed, membatasi ruang pemangkasan suku bunga dan menjaga tekanan yield naik pada obligasi serta saham."
          : "Price pressures remain well above the 2% Fed target, constraining rate-cut room and keeping upward yield pressure on bonds and equities."
        : cooling
          ? isId
            ? "Inflasi mendekati target 2% The Fed, membuka ruang kebijakan lebih akomodatif bagi obligasi durasi panjang dan aset risiko."
            : "Inflation is converging toward the 2% Fed target, giving policymakers room to stay accommodative for duration and risk assets."
          : isId
            ? "Inflasi masih bertahan sedikit di atas target 2%, membuat The Fed cenderung berhati-hati dan menjaga volatilitas data makro."
            : "Inflation remains moderately above the 2% target, keeping the Fed cautious and markets sensitive to upcoming inflation prints."

    const headline = isId
      ? `${name} berada di ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
      : `${name} stands at ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
    const cutoffId = isCpiBreakeven ? "2,50%" : "2,30%"
    const cutoffEn = isCpiBreakeven ? "2.50%" : "2.30%"
    const reboundId = isCpiBreakeven ? "2,70%" : "2,50%"
    const reboundEn = isCpiBreakeven ? "2.70%" : "2.50%"
    const watchNextId = hot
      ? `Pantau penurunan beruntun di bawah 3,00% menuju ${cutoffId} sebelum pasar obligasi dapat menghargai pelonggaran Fed.`
      : cooling
        ? `Pantau kestabilan pembacaan di ≤ ${cutoffId} dan waspadai pantulan kembali di atas ${reboundId}.`
        : `Pantau penembusan di bawah ${cutoffId} (terjangkar) atau kenaikan ≥ 3,00% (re-akselerasi harga).`
    const watchNextEn = hot
      ? `Watch for consecutive prints below 3.00% toward ${cutoffEn} before bond markets price sustained Fed easing.`
      : cooling
        ? `Watch for readings holding at ≤ ${cutoffEn} and guard against any rebound back above ${reboundEn}.`
        : `Watch for a break below ${cutoffEn} (anchored) or a move ≥ 3.00% (price re-acceleration).`
    return { headline, severity, watchNextId, watchNextEn }
  },
  CFNAI: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data CFNAI-MA3 belum tersedia." : "CFNAI-MA3 data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis bulanan CFNAI-MA3 terhadap garis tren 0,00 dan ambang kontraksi −0,70.",
        watchNextEn: "Watch monthly CFNAI-MA3 releases against the 0.00 trendline and −0.70 contraction threshold."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "index", inp.deltaWindowLabel, inp.lang)
    const recession = v <= -0.7
    const belowTrend = v < 0
    const severity: VerdictSeverity = recession ? "stress" : belowTrend ? "watch" : "calm"
    const condImpl = recession
      ? isId
        ? "Aktivitas ekonomi melampaui ambang kontraksi historis (−0,70), menuntut postur defensif pada ekuitas siklikal dan energi serta preferensi pada Treasury dan emas."
        : "Economic activity has breached the historical contraction threshold (−0.70), warranting defensive equity positioning and preference for Treasuries and gold."
      : belowTrend
        ? isId
          ? "Pertumbuhan ekonomi AS berjalan di bawah tren jangka panjang namun belum kontraksi, sehingga aset siklikal dan tembaga lebih rentan terhadap perlambatan laba."
          : "US economic activity is running below historical trend without formal contraction, leaving cyclicals and copper sensitive to earnings revisions."
        : isId
          ? "Pertumbuhan ekonomi berada di atas tren historis, mendukung kinerja indeks saham siklikal, energi, dan logam industri."
          : "Economic growth is tracking above historical trend, supporting cyclical equities, energy, and industrial metals."

    const headline = isId
      ? `Indeks Aktivitas Chicago Fed (CFNAI-MA3) berada di ${fmtSigned(v, 2, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
      : `Chicago Fed Activity Index (CFNAI-MA3) stands at ${fmtSigned(v, 2, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = recession
      ? "Pantau pemulihan CFNAI-MA3 di atas −0,70 untuk keluar dari zona kontraksi historis."
      : belowTrend
        ? "Pantau apakah indeks menembus ke bawah −0,70 (kontraksi) atau pulih di atas 0,00 (ekspansi tren)."
        : "Pantau apakah CFNAI-MA3 bertahan di atas 0,00 atau melemah di bawah −0,30."
    const watchNextEn = recession
      ? "Watch for CFNAI-MA3 recovering above −0.70 to exit the historical contraction zone."
      : belowTrend
        ? "Watch whether the index breaks below −0.70 (contraction) or reclaims 0.00 (above-trend expansion)."
        : "Watch whether CFNAI-MA3 holds above 0.00 or slips below −0.30."
    return { headline, severity, watchNextId, watchNextEn }
  },
  SAHM: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data Sahm Rule belum tersedia." : "Sahm Rule data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis bulanan Sahm Rule terhadap zona waspada +0,35 pp dan pemicu resesi +0,50 pp.",
        watchNextEn: "Watch monthly Sahm Rule readings against the +0.35 pp warning zone and +0.50 pp recession trigger."
      }
    }
    const dir = fmtDeltaClause(inp.delta, "pp", inp.deltaWindowLabel, inp.lang)
    const triggered = v >= 0.5
    const warning = v >= 0.35
    const severity: VerdictSeverity = triggered ? "stress" : warning ? "watch" : "calm"
    const condImpl = triggered
      ? isId
        ? "Ambang resesi Sahm Rule (≥ +0,50 pp) telah terpicu, menandakan pelemahan pasar tenaga kerja yang cepat dan risiko koreksi ekuitas serta kredit."
        : "The Sahm Rule recession threshold (≥ +0.50 pp) is triggered, signaling rapid labor-market deterioration and heightened equity/credit drawdown risk."
      : warning
        ? isId
          ? "Indikator mendekati ambang peringatan (+0,50 pp); kenaikan pengangguran lanjutan berisiko menggeser rezim ke kontraksi."
          : "The indicator is approaching the +0.50 pp trigger; further unemployment rises risk shifting the macro regime into contraction."
        : isId
          ? "Pasar tenaga kerja berada jauh di bawah ambang resesi Sahm (+0,50 pp), menjaga lantai permintaan domestik."
          : "Labor-market conditions sit well below the +0.50 pp recession trigger, preserving domestic demand support."

    const headline = isId
      ? `Indikator Sahm Rule berada di ${fmtSigned(v, 2, inp.lang)} pp${joinParens([dir])}. ${condImpl}`
      : `Sahm Rule indicator sits at ${fmtSigned(v, 2, inp.lang)} pp${joinParens([dir])}. ${condImpl}`
    const watchNextId = triggered
      ? "Pantau penurunan klaim pengangguran (ICSA < 240K) dan pemulihan Sahm Rule di bawah +0,50 pp."
      : warning
        ? "Pantau penembusan ambang resmi ≥ +0,50 pp pada rilis tingkat pengangguran AS berikutnya."
        : "Pantau kenaikan indikator menuju zona waspada +0,35 pp atau pemicu +0,50 pp."
    const watchNextEn = triggered
      ? "Watch for jobless claims cooling (ICSA < 240K) and the Sahm Rule receding below +0.50 pp."
      : warning
        ? "Watch for a breach of the +0.50 pp official trigger on the next US unemployment release."
        : "Watch for the indicator rising toward the +0.35 pp warning level or +0.50 pp trigger."
    return { headline, severity, watchNextId, watchNextEn }
  },
  JOBLESS_CLAIMS: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data klaim pengangguran belum tersedia." : "Jobless claims data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis mingguan klaim pengangguran terhadap ambang stres (ICSA ≥ 260K / CCSA ≥ 2.000K).",
        watchNextEn: "Watch weekly jobless claims against stress thresholds (ICSA ≥ 260K / CCSA ≥ 2,000K)."
      }
    }
    const isCont = inp.metricId.toUpperCase().includes("CCSA")
    const isRawPersons = v > 5000
    const valK = isRawPersons ? v / 1000 : v
    const deltaK = inp.delta !== null ? (isRawPersons ? inp.delta / 1000 : inp.delta) : null
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(deltaK, "k", inp.deltaWindowLabel, inp.lang)
    const stress = isCont ? valK >= 2000 : valK >= 260
    const rising = deltaK !== null && deltaK >= (isCont ? 40 : 15)
    const severity: VerdictSeverity = stress ? "stress" : rising ? "watch" : "calm"
    const name = isCont
      ? isId
        ? "Klaim Pengangguran Lanjutan (CCSA)"
        : "Continuing Jobless Claims (CCSA)"
      : isId
        ? "Klaim Pengangguran Mingguan (ICSA)"
        : "Initial Jobless Claims (ICSA)"
    const condImpl = stress
      ? isId
        ? "Kenaikan PHK mempercepat pelonggaran pasar tenaga kerja, menekan aset siklikal namun mendukung obligasi pemerintah dan ekspektasi pemangkasan suku bunga."
        : "Rising layoffs signal accelerating labor slack, weighing on cyclicals while supporting Treasuries and rate-cut pricing."
      : rising
        ? isId
          ? "Tren klaim mulai menanjak sehingga perlu dipantau terhadap konfirmasi pelemahan tenaga kerja."
          : "Claims are edging higher and warrant monitoring for broader labor softening."
        : isId
          ? "Klaim pengangguran bertahan rendah, mengonfirmasi ketahanan pasar tenaga kerja AS."
          : "Jobless claims remain contained, confirming resilient US labor-market conditions."

    const headline = isId
      ? `${name} berada di ${fmtNum(valK, 0, inp.lang)}K${joinParens([band, dir])}. ${condImpl}`
      : `${name} stands at ${fmtNum(valK, 0, inp.lang)}K${joinParens([band, dir])}. ${condImpl}`
    const limitId = isCont ? "2.000K" : "260K"
    const limitEn = isCont ? "2,000K" : "260K"
    const stepK = isCont ? "40K" : "15K"
    const watchNextId = stress
      ? `Pantau penurunan klaim kembali di bawah ${limitId} untuk meredakan kekhawatiran pelemahan tenaga kerja.`
      : rising
        ? `Pantau apakah tren kenaikan berlanjut menembus ambang stres ${limitId}.`
        : `Pantau lonjakan mingguan ≥ +${stepK} atau penembusan level ${limitId}.`
    const watchNextEn = stress
      ? `Watch for claims dropping back below ${limitEn} to ease labor-slack concerns.`
      : rising
        ? `Watch whether the upward drift extends through the ${limitEn} stress threshold.`
        : `Watch for weekly spikes ≥ +${stepK} or a break above ${limitEn}.`
    return { headline, severity, watchNextId, watchNextEn }
  },
  HY_OAS: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data HY Credit OAS belum tersedia." : "HY Credit OAS data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau spread HY OAS terhadap ambang stres 4,50% dan pelebaran 20H ≥ +25 bp.",
        watchNextEn: "Watch HY OAS spreads against the 4.50% stress level and ≥ +25 bp 20D widening."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang, true)
    const bp = inp.delta !== null ? Math.round(inp.delta * 100) : 0
    const pctHigh =
      allowStats &&
      typeof inp.percentile === "number" &&
      Number.isFinite(inp.percentile) &&
      inp.percentile >= 80
    const zHigh =
      allowStats &&
      typeof inp.zScore === "number" &&
      Number.isFinite(inp.zScore) &&
      inp.zScore >= 1.0
    const stress = v >= 4.5 || bp >= 25 || (allowStats && typeof inp.percentile === "number" && inp.percentile >= 90)
    const elevated = !stress && (pctHigh || zHigh)
    const tightening = !stress && !elevated && bp <= -15
    const severity: VerdictSeverity = stress
      ? "stress"
      : elevated
        ? "watch"
        : tightening
          ? "opportunity"
          : "calm"
    const condImpl = stress
      ? isId
        ? "Pelebaran premi risiko kredit korporasi menandakan penghindaran risiko institusi, menekan indeks saham dan kripto serta menguatkan permintaan aset defensif."
        : "Widening corporate credit spreads signal institutional risk aversion, pressuring equities and crypto while lifting defensive demand."
      : elevated
        ? isId
          ? "Spread kredit berada di atas ambang persentil ke-80 historisnya, menandakan tekanan risiko kredit yang meningkat sehingga ukuran posisi berisiko perlu dijaga lebih ketat."
          : "Credit spreads sit above the 80th historical percentile stress threshold, signaling elevated credit pressure that warrants tighter risk sizing."
        : tightening
          ? isId
            ? "Penyempitan spread kredit mengonfirmasi selera risiko institusi yang sehat untuk indeks saham dan aset siklikal."
            : "Tightening credit spreads confirm healthy institutional risk appetite for equities and cyclicals."
          : isId
            ? "Spread kredit korporasi tetap tenang tanpa indikasi stres pembiayaan."
            : "Corporate credit spreads remain calm with no financing stress signals."

    const headline = isId
      ? `Spread kredit High Yield (HY OAS) berada di ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
      : `US High Yield Credit OAS stands at ${fmtNum(v, 2, inp.lang)}%${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = stress
      ? "Pantau penyempitan HY OAS kembali di bawah 4,50% dan pembalikan Δ20H ≤ −15 bp."
      : tightening
        ? "Pantau apakah HY OAS bertahan ketat atau berbalik melebar ≥ +25 bp dalam 20H."
        : "Pantau penembusan HY OAS ≥ 4,50% atau pelebaran cepat ≥ +25 bp dalam 20H."
    const watchNextEn = stress
      ? "Watch for HY OAS compressing back below 4.50% and a ≤ −15 bp 20D reversal."
      : tightening
        ? "Watch whether HY OAS stays compressed or reverses ≥ +25 bp wider over 20D."
        : "Watch for HY OAS breaking ≥ 4.50% or widening rapidly by ≥ +25 bp over 20D."
    return { headline, severity, watchNextId, watchNextEn }
  },
  EBP: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data Fed Excess Bond Premium (EBP) belum tersedia." : "Fed Excess Bond Premium (EBP) data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rilis Fed EBP terhadap zona waspada +0,25 pp dan pemicu risiko ekor +0,50 pp.",
        watchNextEn: "Watch Fed EBP prints against the +0.25 pp watch level and +0.50 pp tail-risk trigger."
      }
    }
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const dir = fmtDeltaClause(inp.delta, "pp", inp.deltaWindowLabel, inp.lang)
    const triggered = v >= 0.5
    const elevated = v >= 0.25
    const severity: VerdictSeverity = triggered ? "stress" : elevated ? "watch" : "calm"
    const condImpl = triggered
      ? isId
        ? "Gerbang risiko ekor aktif (≥ +0,50 pp): secara historis volatilitas ekuitas meningkat tajam sementara emas mengungguli sebagai lindung nilai stres kredit."
        : "Tail-risk guard is active (≥ +0.50 pp): historically equity volatility surges while gold outperforms as a systemic credit hedge."
      : elevated
        ? isId
          ? "Premi kredit korporasi naik mendekati ambang stres (+0,50 pp), menuntut disiplin ukuran posisi pada ekuitas dan kripto."
          : "Corporate risk premia are approaching the +0.50 pp stress threshold, calling for disciplined sizing in equities and crypto."
        : isId
          ? "Premi risiko kredit berada di bawah ambang stres (+0,50 pp) sehingga filter risiko ekor tidak aktif."
          : "Corporate credit risk premium sits below the +0.50 pp stress threshold, keeping the tail-risk guard inactive."

    const headline = isId
      ? `Fed Excess Bond Premium (EBP) berada di ${fmtSigned(v, 2, inp.lang)} pp${joinParens([band, dir])}. ${condImpl}`
      : `Fed Excess Bond Premium (EBP) sits at ${fmtSigned(v, 2, inp.lang)} pp${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = triggered
      ? "Pantau penurunan EBP di bawah +0,50 pp untuk menonaktifkan gerbang risiko ekor lintas aset."
      : elevated
        ? "Pantau penembusan ambang stres resmi ≥ +0,50 pp atau pembalikan turun di bawah +0,25 pp."
        : "Pantau kenaikan EBP melewati +0,25 pp sebagai peringatan dini pengetatan premi kredit."
    const watchNextEn = triggered
      ? "Watch for EBP dropping below +0.50 pp to deactivate the cross-asset tail-risk guard."
      : elevated
        ? "Watch for a breach of the +0.50 pp stress trigger or a retreat back below +0.25 pp."
        : "Watch for EBP rising past +0.25 pp as an early warning of tightening credit risk premia."
    return { headline, severity, watchNextId, watchNextEn }
  }
}
