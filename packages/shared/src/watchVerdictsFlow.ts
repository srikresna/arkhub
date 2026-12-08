import {
  fmtBandClause,
  fmtDeltaClause,
  fmtNum,
  fmtSigned,
  fmtUnitValue,
  joinParens,
  numExtra,
  strExtra,
  type TierARule,
  type VerdictSeverity
} from "./watchVerdictsTypes"

export const WATCH_VERDICT_FLOW_RULES: Readonly<Record<string, TierARule>> = {
  LIQUIDITY: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data likuiditas bank sentral belum tersedia." : "Central bank liquidity data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau perubahan likuiditas bersih terhadap ambang ekspansi (> +$15B) dan kontraksi (< −$25B).",
        watchNextEn: "Watch net liquidity changes against the expansion (> +$15B) and drain (< −$25B) thresholds."
      }
    }
    const isG3 = inp.metricId.toUpperCase().includes("G3")
    const name =
      inp.label ??
      (isId
        ? isG3
          ? "Likuiditas Bank Sentral G3"
          : "Likuiditas Bersih The Fed"
        : isG3
          ? "G3 Central Bank Liquidity"
          : "Fed Net Liquidity")
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const rawUnit = (inp.unit || "").trim().toLowerCase()
    const isTrillionsUnit = rawUnit === "usd_t" || rawUnit === "$t"
    const isMillionsUnit = rawUnit === "usd_m" || rawUnit === "$m" || rawUnit === "musd"
    const isMillionsScale = isMillionsUnit || Math.abs(v) > 50_000
    const displayValue = isMillionsScale ? v / 1000 : v
    const displayUnit = isMillionsScale ? "usd_b" : inp.unit
    const deltaInMillions =
      !isTrillionsUnit && inp.delta !== null && (isMillionsScale || Math.abs(inp.delta) > 50_000)
    const normalizedDelta =
      inp.delta !== null
        ? isTrillionsUnit
          ? inp.delta * 1000
          : deltaInMillions
            ? inp.delta / 1000
            : inp.delta
        : null
    const deltaUnit = deltaInMillions || isTrillionsUnit ? "usd_b" : displayUnit
    const dir = fmtDeltaClause(normalizedDelta, deltaUnit, inp.deltaWindowLabel, inp.lang)
    const d = normalizedDelta ?? 0
    const expanding = d > 15
    const contracting = d < -25
    const severity: VerdictSeverity = contracting ? "stress" : expanding ? "opportunity" : "calm"
    const condImpl = expanding
      ? isId
        ? "Ekspansi likuiditas sistem perbankan menambah kapasitas penyerapan pasar dan menopang kripto, indeks saham, serta emas."
        : "Expanding system liquidity increases market absorption capacity and supports crypto, equities, and gold."
      : contracting
        ? isId
          ? "Penyerapan likuiditas mengurangi cadangan berlebih dan memperketat kondisi aset berisiko terutama kripto serta saham pertumbuhan."
          : "Liquidity contraction drains excess reserves and tightens conditions for risk assets, especially crypto and growth equities."
        : isId
          ? "Aliran likuiditas bank sentral bergerak mendatar tanpa dorongan ekspansi atau kontraksi baru."
          : "Central bank liquidity flows remain flat without fresh expansion or drain impulses."

    const headline = isId
      ? `${name} berada di ${fmtUnitValue(displayValue, displayUnit, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
      : `${name} sits at ${fmtUnitValue(displayValue, displayUnit, inp.lang)}${joinParens([band, dir])}. ${condImpl}`
    const watchNextId = expanding
      ? "Pantau kelanjutan ekspansi (> +$15B) atau pembalikan penyerapan akibat kenaikan saldo TGA/RRP."
      : contracting
        ? "Pantau perlambatan kontraksi di atas −$25B atau kembalinya arus injeksi likuiditas bersih > +$15B."
        : "Pantau penembusan perubahan likuiditas melampaui +$15B (ekspansi) atau di bawah −$25B (kontraksi)."
    const watchNextEn = expanding
      ? "Watch for sustained expansion (> +$15B) or a liquidity drain driven by rising TGA/RRP balances."
      : contracting
        ? "Watch for the drain moderating above −$25B or a return to net liquidity injections > +$15B."
        : "Watch for liquidity flows breaking above +$15B (expansion) or below −$25B (contraction)."
    return { headline, severity, watchNextId, watchNextEn }
  },
  SOFR_IORB: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data spread SOFR−IORB belum tersedia." : "SOFR−IORB spread data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau spread SOFR−IORB harian terhadap ambang pengetatan +8 bp dan stres akut +15 bp.",
        watchNextEn: "Watch daily SOFR−IORB spreads against the +8 bp tightening and +15 bp acute stress thresholds."
      }
    }
    const dir = fmtDeltaClause(inp.delta, "bp", inp.deltaWindowLabel, inp.lang)
    const acute = v >= 15
    const tight = v >= 8
    const severity: VerdictSeverity = acute ? "stress" : tight ? "watch" : "calm"
    const condImpl = tight
      ? isId
        ? "Spread melampaui ambang pengetatan (+8 bp), menandakan kelangkaan likuiditas pasar repo jangka pendek yang mendukung kas USD dan meningkatkan risiko tekanan jangka pendek pada kripto serta indeks saham."
        : "The spread exceeds the +8 bp tightening threshold, signaling tight short-term repo funding that bids USD cash and raises near-term pullback risk for crypto and equities."
      : isId
        ? "Pendanaan pasar uang repo berjalan longgar tanpa tanda kelangkaan cadangan bank, menjaga stabilitas kolateral lintas aset."
        : "Money-market repo funding remains ample without bank reserve scarcity, keeping cross-asset collateral stable."

    const headline = isId
      ? `Spread pendanaan SOFR−IORB berada di ${fmtSigned(v, 1, inp.lang)} bp${joinParens([dir])}. ${condImpl}`
      : `SOFR−IORB funding spread stands at ${fmtSigned(v, 1, inp.lang)} bp${joinParens([dir])}. ${condImpl}`
    const watchNextId = acute
      ? "Pantau penyempitan spread kembali di bawah +8 bp dan lonjakan penggunaan SRF sebagai fasilitas penyangga repo."
      : tight
        ? "Pantau apakah spread meluas melewati +15 bp (stres akut) atau kembali normal di bawah +5 bp."
        : "Pantau pelebaran spread SOFR−IORB ≥ +8 bp saat tanggal penyelesaian Treasury atau akhir kuartal."
    const watchNextEn = acute
      ? "Watch for the spread compressing back below +8 bp alongside SRF usage as a repo liquidity backstop."
      : tight
        ? "Watch whether the spread widens past +15 bp (acute stress) or normalizes back below +5 bp."
        : "Watch for SOFR−IORB widening ≥ +8 bp around Treasury settlement dates or quarter-ends."
    return { headline, severity, watchNextId, watchNextEn }
  },
  REPO_PLUMBING: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data pasar repo (SRF/OFR DVP) belum tersedia." : "Repo plumbing (SRF/OFR DVP) data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau aktivitas pasar repo terhadap ambang stres (SRF ≥ $10B atau z-score OFR DVP ≥ +1,20σ).",
        watchNextEn: "Watch repo plumbing activity against stress thresholds (SRF ≥ $10B or OFR DVP z-score ≥ +1.20σ)."
      }
    }
    const isSrf = inp.metricId.toUpperCase().includes("SRF")
    const srfRawUsd = isSrf && Math.abs(v) > 1e6
    const srfValueB = srfRawUsd ? v / 1e9 : v
    const displayValue = isSrf ? srfValueB : v
    const displayUnit = srfRawUsd ? "usd_b" : inp.unit
    const deltaRawUsd = isSrf && inp.delta !== null && (srfRawUsd || Math.abs(inp.delta) > 1e6)
    const normalizedDelta =
      inp.delta !== null ? (deltaRawUsd ? inp.delta / 1e9 : inp.delta) : null
    const deltaUnit = deltaRawUsd ? "usd_b" : displayUnit
    const dir = fmtDeltaClause(normalizedDelta, deltaUnit, inp.deltaWindowLabel, inp.lang)
    const elevated = isSrf ? srfValueB >= 10 : (inp.zScore ?? 0) >= 1.2
    const severity: VerdictSeverity = elevated ? "stress" : "calm"
    const name = isSrf
      ? isId
        ? "Penggunaan Standing Repo Facility (SRF)"
        : "Standing Repo Facility (SRF) Usage"
      : isId
        ? "Suku Bunga Repo OFR DVP"
        : "OFR DVP Repo Rate"
    const condImpl = elevated
      ? isId
        ? "Peningkatan permintaan pendanaan repo menandakan tekanan kolateral dealer sehingga berpotensi memicu penghindaran risiko jangka pendek."
        : "Elevated repo funding demand indicates dealer collateral tightness and raises short-term risk-aversion pressure."
      : isId
        ? "Aktivitas pasar repo berada di kisaran normal tanpa gangguan likuiditas pendanaan harian."
        : "Repo market activity remains within normal bounds without daily funding stress."

    const headline = isId
      ? `${name} berada di ${fmtUnitValue(displayValue, displayUnit, inp.lang)}${joinParens([dir])}. ${condImpl}`
      : `${name} stands at ${fmtUnitValue(displayValue, displayUnit, inp.lang)}${joinParens([dir])}. ${condImpl}`
    const watchNextId = elevated
      ? `Pantau meredanya permintaan repo (${isSrf ? "SRF < $10B" : "z < +1,20σ"}) untuk mengonfirmasi normalisasi kolateral dealer.`
      : `Pantau lonjakan mendadak melewati ${isSrf ? "$10B pada SRF" : "+1,20σ pada OFR DVP"} sebagai sinyal awal kelangkaan likuiditas.`
    const watchNextEn = elevated
      ? `Watch for repo demand cooling (${isSrf ? "SRF < $10B" : "z < +1.20σ"}) to confirm dealer collateral normalization.`
      : `Watch for sudden spikes above ${isSrf ? "$10B in SRF usage" : "+1.20σ on OFR DVP"} as an early funding-stress alert.`
    return { headline, severity, watchNextId, watchNextEn }
  },
  COT_Z: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data CFTC COT Z-score belum tersedia." : "CFTC COT Z-score data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau CFTC COT Z-score terhadap ambang padat beli ≥ +1,80σ dan jenuh jual ≤ −1,50σ.",
        watchNextEn: "Watch CFTC COT Z-score against the ≥ +1.80σ crowded-long and ≤ −1.50σ washed-out thresholds."
      }
    }
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "COT"
    const dir = fmtDeltaClause(inp.delta, "z", inp.deltaWindowLabel, inp.lang)
    const crowdedLong = v >= 1.8
    const washedOut = v <= -1.5
    const constructive = v >= 0.4 && v < 1.8
    const severity: VerdictSeverity = crowdedLong ? "watch" : washedOut || constructive ? "opportunity" : "calm"
    const condImpl = crowdedLong
      ? isId
        ? "Posisi beli spekulan sangat padat (≥ +1,8σ), meningkatkan kerentanan terhadap aksi ambil untung jika katalis makro melemah."
        : "Speculator long positioning is crowded (≥ +1.8σ), raising pullback vulnerability if macro catalysts soften."
      : washedOut
        ? isId
          ? "Posisi spekulan berada pada titik jenuh jual (≤ −1,5σ), menciptakan ruang pantulan asimetris apabila tekanan jual mereda."
          : "Speculator positioning is washed out (≤ −1.5σ), creating asymmetric rebound potential once selling pressure abates."
        : constructive
          ? isId
            ? "Akumulasi spekulan mendukung tren naik tanpa mencapai kondisi jenuh beli ekstrem."
            : "Speculator accumulation supports the uptrend without reaching extreme crowded levels."
          : isId
            ? "Posisi spekulan berada di zona netral tanpa ekstrem crowding."
            : "Speculator positioning sits in neutral territory without crowding extremes."

    const headline = isId
      ? `CFTC COT Positioning ${asset} berada di z ${fmtSigned(v, 2, inp.lang)}σ${joinParens([dir])}. ${condImpl}`
      : `CFTC COT Positioning for ${asset} stands at z ${fmtSigned(v, 2, inp.lang)}σ${joinParens([dir])}. ${condImpl}`
    const watchNextId = crowdedLong
      ? "Pantau pengurangan posisi net-long di bawah +1,80σ atau divergensi harga jika katalis makro melemah."
      : washedOut
        ? "Pantau pembalikan arus beli di atas −1,50σ yang sering memicu short-covering rally."
        : constructive
          ? "Pantau apakah akumulasi mendekati zona padat ≥ +1,80σ atau turun di bawah 0,00σ."
          : "Pantau penembusan COT Z-score ≥ +0,40σ (akumulasi) atau ≤ −1,50σ (jenuh jual)."
    const watchNextEn = crowdedLong
      ? "Watch for net-long positioning cooling below +1.80σ or price divergence if macro catalysts soften."
      : washedOut
        ? "Watch for fresh buying lifting positioning above −1.50σ, which often sparks short-covering rallies."
        : constructive
          ? "Watch whether accumulation approaches the ≥ +1.80σ crowded zone or slips below 0.00σ."
          : "Watch for COT Z-score breaking ≥ +0.40σ (accumulation) or ≤ −1.50σ (washed out)."
    return { headline, severity, watchNextId, watchNextEn }
  },
  ETF_FLOW: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data arus Spot ETF belum tersedia." : "Spot ETF flow data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau arus bersih ETF spot harian dan akumulasi 5H untuk konfirmasi permintaan institusi.",
        watchNextEn: "Watch daily and 5D cumulative spot ETF net flows for institutional demand confirmation."
      }
    }
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "Spot ETF"
    const w = inp.deltaWindowLabel || (isId ? "5h" : "5d")
    const inflow = v > 0
    const outflow = v < 0
    const severity: VerdictSeverity = inflow ? "opportunity" : outflow ? "watch" : "calm"
    const condImpl = inflow
      ? isId
        ? "Arus dana masuk bersih menunjukkan permintaan fisik institusi yang aktif menopang harga spot."
        : "Net inflows indicate active institutional spot demand supporting underlying prices."
      : outflow
        ? isId
          ? "Arus dana keluar bersih menambah pasokan jual di pasar spot dan menahan laju kenaikan."
          : "Net outflows add spot supply pressure and cap upside momentum."
        : isId
          ? "Arus masuk dan keluar ETF spot seimbang tanpa dorongan arah baru."
          : "Spot ETF inflows and outflows remain balanced without fresh directional impulse."

    const headline = isId
      ? `Arus bersih ${asset} (${w}) tercatat ${fmtUnitValue(v, inp.unit, inp.lang)}. ${condImpl}`
      : `Net ${asset} flow (${w}) registers ${fmtUnitValue(v, inp.unit, inp.lang)}. ${condImpl}`
    const watchNextId = inflow
      ? "Pantau konsistensi arus masuk bersih positif selama 3–5 hari berturut-turut untuk konfirmasi tren spot."
      : outflow
        ? "Pantau berhentinya arus keluar bersih dan kembalinya arus masuk positif sebelum mengejar pantulan."
        : "Pantau kemunculan arus masuk atau keluar bersih signifikan untuk menentukan arah permintaan spot."
    const watchNextEn = inflow
      ? "Watch for 3–5 consecutive days of positive net inflows to confirm sustained spot accumulation."
      : outflow
        ? "Watch for net outflows to halt and flip positive before chasing spot rebounds."
        : "Watch for decisive net inflows or outflows to establish the next spot demand impulse."
    return { headline, severity, watchNextId, watchNextEn }
  },
  CME_VOI: (inp) => {
    const isId = inp.lang === "id"
    const quad = (inp.state ?? "NEUTRAL").toUpperCase()
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "CME Futures"
    const oiTxt = inp.value !== null ? ` (ΔOI ${fmtSigned(inp.value, 1, inp.lang)}%)` : ""
    let severity: VerdictSeverity = "calm"
    let quadLabel: string
    let condImpl: string
    let watchNextId: string
    let watchNextEn: string
    if (quad === "NEW_LONGS" || quad === "LONG_BUILD") {
      severity = "opportunity"
      quadLabel = isId ? "Penambahan Long Baru" : "New Longs"
      condImpl = isId
        ? "Harga naik diikuti penambahan Open Interest, mengonfirmasi masuknya posisi beli baru institusi."
        : "Rising price paired with expanding Open Interest confirms fresh institutional long accumulation."
      watchNextId = "Pantau apakah penambahan Open Interest (ΔOI > 0%) berlanjut tanpa lonjakan funding atau kepadatan posisi ekstrem."
      watchNextEn = "Watch whether Open Interest expansion (ΔOI > 0%) persists without triggering extreme crowding."
    } else if (quad === "NEW_SHORTS" || quad === "SHORT_BUILD") {
      severity = "stress"
      quadLabel = isId ? "Penambahan Short Baru" : "New Shorts"
      condImpl = isId
        ? "Harga turun diikuti penambahan Open Interest, menandakan pembangunan posisi jual baru yang aktif."
        : "Falling price paired with rising Open Interest signals active new short buildup."
      watchNextId = "Pantau penurunan ΔOI atau pembalikan harga naik untuk mendeteksi potensi penutupan short."
      watchNextEn = "Watch for ΔOI slowing or price reclaiming resistance to detect potential short covering."
    } else if (quad === "SHORT_COVERING") {
      severity = "watch"
      quadLabel = isId ? "Penutupan Short" : "Short Covering"
      condImpl = isId
        ? "Kenaikan harga disertai penurunan Open Interest, menandakan reli digerakkan penutupan posisi short tanpa konfirmasi masuknya modal beli baru."
        : "Rising price alongside declining Open Interest indicates a short-covering rally that lacks fresh long conviction."
      watchNextId = "Pantau apakah kenaikan harga mulai menarik penambahan Open Interest positif (long baru) atau momentum mulai tertahan."
      watchNextEn = "Watch whether rising prices begin attracting positive ΔOI (new longs) or stall out."
    } else if (quad === "LONG_LIQUIDATION") {
      severity = "watch"
      quadLabel = isId ? "Likuidasi Long" : "Long Liquidation"
      condImpl = isId
        ? "Penurunan harga disertai penurunan Open Interest menandakan likuidasi posisi beli lama; tekanan jual berpotensi mereda setelah leverage berkurang."
        : "Falling price alongside declining Open Interest signals long liquidation; selling pressure tends to ease once leverage clears."
      watchNextId = "Pantau stabilisasi ΔOI mendekati 0% sebagai tanda leverage beli berlebih telah selesai berkurang."
      watchNextEn = "Watch for ΔOI stabilizing near 0% to confirm excess long leverage has cleared."
    } else {
      quadLabel = isId ? "Netral" : "Neutral"
      condImpl = isId
        ? "Aliran volume dan Open Interest kontrak berjangka CME bergerak seimbang."
        : "CME futures volume and Open Interest flows remain balanced."
      watchNextId = "Pantau pergeseran kuadran menuju penambahan long baru atau penambahan short baru dengan perubahan OI signifikan."
      watchNextEn = "Watch for a quadrant shift into new longs or new shorts backed by decisive OI changes."
    }

    const headline = isId
      ? `Aliran CME Futures ${asset} berada di kuadran ${quadLabel}${oiTxt}. ${condImpl}`
      : `CME Futures flow for ${asset} sits in the ${quadLabel} quadrant${oiTxt}. ${condImpl}`
    return { headline, severity, watchNextId, watchNextEn }
  },
  OPTIONS_PCR: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data CME Options PCR belum tersedia." : "CME Options PCR data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rasio Put/Call OI terhadap ambang put-heavy ≥ 1,35 dan call-heavy ≤ 0,65.",
        watchNextEn: "Watch Options Put/Call OI ratio against the ≥ 1.35 put-heavy and ≤ 0.65 call-heavy thresholds."
      }
    }
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "CME"
    const maxPain = numExtra(inp.extra, "maxPain")
    const mpPart = maxPain !== null ? `, Max Pain ${fmtNum(maxPain, 0, inp.lang)}` : ""
    const putHeavy = v >= 1.35
    const callHeavy = v <= 0.65
    const severity: VerdictSeverity = putHeavy ? "watch" : callHeavy ? "opportunity" : "calm"
    const condImpl = putHeavy
      ? isId
        ? "Dominasi Open Interest Put menandakan perlindungan sisi bawah yang tebal dari pelaku opsi."
        : "Heavy Put Open Interest signals substantial downside hedging among options participants."
      : callHeavy
        ? isId
          ? "Dominasi Open Interest Call mencerminkan struktur positioning opsi yang konstruktif di sisi atas."
          : "Call-heavy Open Interest reflects constructive upside options positioning."
        : isId
          ? "Keseimbangan Put/Call Open Interest tidak menunjukkan bias lindung nilai ekstrem."
          : "Balanced Put/Call Open Interest shows no extreme hedging skew."

    const headline = isId
      ? `Rasio Put/Call OI Opsi ${asset} berada di ${fmtNum(v, 2, inp.lang)}${mpPart}. ${condImpl}`
      : `Options Put/Call OI Ratio for ${asset} stands at ${fmtNum(v, 2, inp.lang)}${mpPart}. ${condImpl}`
    const watchNextId = putHeavy
      ? "Pantau penurunan PCR di bawah 1,35 atau pergerakan harga di sekitar level Max Pain menjelang kedaluwarsa."
      : callHeavy
        ? "Pantau apakah PCR bertahan ≤ 0,65 atau memantul di atas 0,80 seiring aksi ambil untung."
        : "Pantau penembusan PCR ≥ 1,35 (hedging defensif) atau ≤ 0,65 (dominasi call)."
    const watchNextEn = putHeavy
      ? "Watch for PCR easing below 1.35 or price pinning near Max Pain into options expiry."
      : callHeavy
        ? "Watch whether PCR stays ≤ 0.65 or rebounds above 0.80 on profit-taking."
        : "Watch for PCR breaking ≥ 1.35 (defensive hedging) or ≤ 0.65 (call dominance)."
    return { headline, severity, watchNextId, watchNextEn }
  },
  CRYPTO_FUNDING: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data funding perpetual kripto belum tersedia." : "Crypto perpetual funding data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau funding rate perpetual terhadap ambang panas ≥ +0,027%/8h (≈ 30% tahunan) dan negatif ≤ −0,020%/8h.",
        watchNextEn: "Watch perpetual funding rates against the ≥ +0.027%/8h (≈ 30% ann.) crowded-long and ≤ −0.020%/8h negative thresholds."
      }
    }
    const asset = strExtra(inp.extra, "symbol") ?? inp.label ?? "Crypto Perp"
    const crowdedLong = v >= 0.027
    const negative = v <= -0.02
    const severity: VerdictSeverity = crowdedLong ? "watch" : negative ? "opportunity" : "calm"
    const condImpl = crowdedLong
      ? isId
        ? "Biaya funding positif tinggi (≥ +0,027%/8h ≈ 30% tahunan) menandakan leverage beli padat dan meningkatkan risiko likuidasi long jika momentum melambat."
        : "Elevated positive funding (≥ +0.027%/8h ≈ 30% ann.) signals crowded long leverage and heightens long-squeeze risk if momentum stalls."
      : negative
        ? isId
          ? "Funding negatif menandakan posisi short mendominasi derivatif, membuka risiko short squeeze bila arus spot masuk."
          : "Negative funding indicates short-heavy derivatives positioning, creating short-squeeze risk if spot demand returns."
        : isId
          ? "Leverage pasar derivatif kripto berada pada tingkat sehat tanpa kepadatan ekstrem."
          : "Crypto derivatives leverage remains healthy without extreme crowding."

    const headline = isId
      ? `Funding rate perpetual ${asset} berada di ${fmtSigned(v, 3, inp.lang)}%/8h. ${condImpl}`
      : `Perpetual funding rate for ${asset} sits at ${fmtSigned(v, 3, inp.lang)}%/8h. ${condImpl}`
    const watchNextId = crowdedLong
      ? "Pantau pendinginan funding di bawah +0,015%/8h atau kenaikan likuidasi long jika harga gagal menembus resistensi."
      : negative
        ? "Pantau pembalikan arus ETF spot positif yang dapat memicu short squeeze saat funding ≤ −0,020%/8h."
        : "Pantau lonjakan funding ≥ +0,027%/8h (≈ 30% tahunan) atau penurunan ≤ −0,020%/8h (bias short)."
    const watchNextEn = crowdedLong
      ? "Watch for funding cooling below +0.015%/8h or rising long liquidations if spot stalls at resistance."
      : negative
        ? "Watch for positive spot ETF inflows that can trigger a short squeeze while funding is ≤ −0.020%/8h."
        : "Watch for funding spiking ≥ +0.027%/8h (≈ 30% ann.) or dropping ≤ −0.020%/8h (short skew)."
    return { headline, severity, watchNextId, watchNextEn }
  },
  FINRA_SHORT: (inp) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data FINRA Short Volume belum tersedia." : "FINRA short volume data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau rasio short dark-pool FINRA terhadap ambang tinggi ≥ 58% dan rendah ≤ 44%.",
        watchNextEn: "Watch FINRA dark-pool short ratio against the ≥ 58% elevated and ≤ 44% subdued thresholds."
      }
    }
    const sym = strExtra(inp.extra, "symbol") ?? inp.label ?? "ETF"
    const dir = fmtDeltaClause(inp.delta, "%", inp.deltaWindowLabel, inp.lang)
    const high = v >= 58
    const low = v <= 44
    const severity: VerdictSeverity = high ? "watch" : low ? "opportunity" : "calm"
    const condImpl = high
      ? isId
        ? "Porsi transaksi short off-exchange tinggi (≥ 58%), menandakan lindung nilai atau distribusi aktif institusi."
        : "Off-exchange short volume share is elevated (≥ 58%), signaling active institutional hedging or distribution."
      : low
        ? isId
          ? "Porsi short dark-pool rendah (≤ 44%), menunjukkan tekanan jual lindung nilai terbatas."
          : "Dark-pool short share is subdued (≤ 44%), indicating limited hedging sell pressure."
        : isId
          ? "Rasio volume short dark-pool berada pada kisaran transaksi normal."
          : "Dark-pool short volume ratio sits within normal trading bounds."

    const headline = isId
      ? `FINRA Dark-Pool Short Ratio ${sym} berada di ${fmtNum(v, 1, inp.lang)}%${joinParens([dir])}. ${condImpl}`
      : `FINRA Dark-Pool Short Ratio for ${sym} stands at ${fmtNum(v, 1, inp.lang)}%${joinParens([dir])}. ${condImpl}`
    const watchNextId = high
      ? "Pantau penurunan rasio short di bawah 55% sebagai konfirmasi meredanya distribusi institusi."
      : low
        ? "Pantau apakah rasio bertahan ≤ 44% atau kembali naik melewati 50% pada reli."
        : "Pantau penembusan rasio ≥ 58% (distribusi) atau ≤ 44% (tekanan jual rendah)."
    const watchNextEn = high
      ? "Watch for the short ratio dropping below 55% to confirm easing institutional distribution."
      : low
        ? "Watch whether the ratio holds ≤ 44% or climbs back above 50% on rallies."
        : "Watch for the ratio breaking ≥ 58% (distribution) or ≤ 44% (subdued sell pressure)."
    return { headline, severity, watchNextId, watchNextEn }
  },
  TREASURY_AUCTION: (inp, { allowStats }) => {
    const isId = inp.lang === "id"
    const v = inp.value
    if (v === null) {
      return {
        headline: isId ? "Data lelang Treasury AS belum tersedia." : "US Treasury auction data is unavailable.",
        severity: "watch",
        watchNextId: "Pantau Bid-to-Cover lelang Treasury terhadap persentil historis tenor terkait (≤ 20 lemah, ≥ 80 kuat).",
        watchNextEn: "Watch Treasury auction Bid-to-Cover against tenor-specific historical percentiles (≤ 20th weak, ≥ 80th strong)."
      }
    }
    const tenor = strExtra(inp.extra, "tenor") ?? inp.label ?? "Treasury"
    const hasPct =
      allowStats &&
      inp.percentile !== null &&
      inp.percentile !== undefined &&
      Number.isFinite(inp.percentile)
    const pct = hasPct ? Math.round(inp.percentile!) : null
    const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
    const weak = pct !== null ? pct <= 20 : v < 2.25
    const strong = pct !== null ? pct >= 80 : v >= 2.6
    const severity: VerdictSeverity = weak ? "stress" : strong ? "opportunity" : "calm"
    const condImpl = weak
      ? isId
        ? pct !== null
          ? "Permintaan lelang berada di kuartil bawah historis tenor ini, memaksa dealer menyerap pasokan tambahan dan mendorong yield obligasi naik."
          : "Permintaan lelang lemah (< 2,25×) memaksa dealer menyerap pasokan tambahan, mendorong yield obligasi naik dan menekan aset durasi panjang."
        : pct !== null
          ? "Auction demand sits in the bottom historical quintile for this tenor, leaving dealers absorbing excess supply and lifting yields."
          : "Weak auction demand (< 2.25×) leaves dealers absorbing excess supply, pushing yields higher and pressuring long-duration assets."
      : strong
        ? isId
          ? pct !== null
            ? "Permintaan lelang berada di kuartil atas historis tenor ini, menandakan serapan investor tinggi dan meredam tekanan kenaikan yield."
            : "Permintaan lelang solid (≥ 2,60×) menandakan serapan investor tinggi terhadap obligasi AS dan meredam tekanan kenaikan yield."
          : pct !== null
            ? "Auction demand sits in the top historical quintile for this tenor, confirming strong investor absorption and easing upward yield pressure."
            : "Solid auction demand (≥ 2.60×) confirms strong investor absorption and eases upward yield pressure."
        : isId
          ? "Serapan lelang Treasury berada di kisaran historis wajar tanpa tekanan pasokan berlebih."
          : "Treasury auction absorption sits near historical norms without excess supply pressure."

    const headline = isId
      ? `Bid-to-Cover lelang ${tenor} tercatat ${fmtNum(v, 2, inp.lang)}×${joinParens([band])}. ${condImpl}`
      : `${tenor} auction Bid-to-Cover came in at ${fmtNum(v, 2, inp.lang)}×${joinParens([band])}. ${condImpl}`
    const watchNextId =
      pct !== null
        ? weak
          ? "Pantau pemulihan Bid-to-Cover lelang tenor berikutnya kembali di atas persentil ke-40 untuk meredakan tekanan yield."
          : strong
            ? "Pantau apakah serapan investor bertahan di atas median historis pada jadwal lelang tenor panjang berikutnya."
            : "Pantau penurunan Bid-to-Cover ke persentil ≤ 20 (tekanan pasokan) atau lonjakan ≥ 80 (serapan kuat)."
        : weak
          ? "Pantau lelang tenor berikutnya kembali ≥ 2,40× untuk meredakan tekanan kenaikan yield."
          : strong
            ? "Pantau konsistensi Bid-to-Cover ≥ 2,50× pada lelang berdurasi panjang (10Y/30Y)."
            : "Pantau jika Bid-to-Cover turun < 2,25× (tekanan pasokan) atau naik ≥ 2,60× (serapan kuat)."
    const watchNextEn =
      pct !== null
        ? weak
          ? "Watch for the next auction in this tenor recovering above the 40th historical percentile to ease yield pressure."
          : strong
            ? "Watch whether investor absorption holds above the historical median across upcoming long-duration auctions."
            : "Watch for Bid-to-Cover slipping to ≤ 20th percentile (weak absorption) or rising ≥ 80th percentile (strong demand)."
        : weak
          ? "Watch for the next tenor auction recovering ≥ 2.40× to ease upward yield pressure."
          : strong
            ? "Watch for Bid-to-Cover holding ≥ 2.50× across upcoming long-duration (10Y/30Y) auctions."
            : "Watch for Bid-to-Cover slipping < 2.25× (weak absorption) or rising ≥ 2.60× (strong absorption)."
    return { headline, severity, watchNextId, watchNextEn }
  }
}
