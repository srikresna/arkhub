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
  const norm = state.trim().toUpperCase()
  const isInsufficient = norm === "INSUFFICIENT" || norm === "N/A" || norm === ""

  switch (block) {
    case "A": {
      if (norm === "RESTRICTIVE" || norm === "RISING") {
        const easingCurve = z >= 0.25
        return {
          block,
          verdictId: easingCurve
            ? `Sikap kebijakan The Fed masih ketat (${state}), namun pelemahan yield 2Y & kurva positif mulai meredakan tekanan.`
            : `Sikap kebijakan The Fed bersifat ketat (${state}): suku bunga riil jangka pendek berada di atas netral r*.`,
          verdictEn: easingCurve
            ? `Fed policy stance remains tight (${state}), though softer 2Y yields and positive curve slope are easing pressure.`
            : `Fed policy stance is tight (${state}): short-term real rates sit above neutral r*.`,
          impactId: easingCurve
            ? "Tekanan moneter mulai melonggar secara bertahap; pantau konfirmasi pemangkasan suku bunga."
            : "Waspada sektor sensitif bunga; imbal hasil jangka pendek menopang Dolar AS.",
          impactEn: easingCurve
            ? "Monetary drag is moderating at the margin; watch for clearer rate-cut confirmation."
            : "Headwind for rate-sensitive assets; higher short rates support USD."
        }
      }
      if (norm === "ACCOMMODATIVE" || norm === "FALLING") {
        return {
          block,
          verdictId: `Sikap kebijakan moneter longgar (${state}): tekanan suku bunga The Fed mereda dan mendukung ekspansi.`,
          verdictEn: `Monetary policy stance is accommodative (${state}): lower policy rates support risk expansion.`,
          impactId: "Positif bagi saham siklikal, obligasi, emas, dan kripto.",
          impactEn: "Supportive for cyclicals, duration, gold, and crypto."
        }
      }
      if (norm === "NEUTRAL" || norm === "FLAT") {
        return {
          block,
          verdictId: `Sikap kebijakan berada di kisaran netral (${state}), pasar mencermati arah kurva dan keputusan FOMC berikutnya.`,
          verdictEn: `Policy stance sits near neutral (${state}); markets watch yield curve slope and next FOMC guidance.`,
          impactId: z >= 0.25
            ? "Kurva positif memberi dorongan moderat lintas aset."
            : z <= -0.25
              ? "Dorongan kurva cenderung menahan selera risiko secara moderat."
              : "Dampak kebijakan relatif netral lintas aset.",
          impactEn: z >= 0.25
            ? "Positive curve impulse offers a modest cross-asset tailwind."
            : z <= -0.25
              ? "Subdued curve impulse slightly restrains risk appetite."
              : "Neutral cross-asset policy impulse."
        }
      }
      if (isInsufficient) {
        return {
          block,
          verdictId: `Data sikap kebijakan belum mencukupi (${state || "N/A"}).`,
          verdictEn: `Policy stance inputs are incomplete (${state || "N/A"}).`,
          impactId: "Tunggu kelengkapan data suku bunga sebelum menarik bias arah.",
          impactEn: "Wait for complete policy rate data before sizing directional risk."
        }
      }
      return {
        block,
        verdictId: z >= 0.25
          ? `Kondisi kebijakan & kurva mendukung (${state}).`
          : z <= -0.25
            ? `Kondisi kebijakan & kurva masih menahan (${state}).`
            : `Sikap kebijakan & kurva seimbang (${state}).`,
        verdictEn: z >= 0.25
          ? `Policy and curve conditions are supportive (${state}).`
          : z <= -0.25
            ? `Policy and curve conditions remain tight (${state}).`
            : `Policy and curve conditions are balanced (${state}).`,
        impactId: z >= 0.25 ? "Positif moderat bagi saham siklikal & kripto." : z <= -0.25 ? "Waspada sektor sensitif bunga; Dolar tertopang." : "Dampak netral lintas aset.",
        impactEn: z >= 0.25 ? "Moderately supportive for cyclicals & crypto." : z <= -0.25 ? "Headwind for rate-sensitive assets; supports USD." : "Neutral cross-asset impulse."
      }
    }
    case "B": {
      if (norm === "FALLING") {
        return {
          block,
          verdictId: z <= -0.5
            ? `Bunga riil TIPS 10Y mulai melandai (${state}) meski level absolutnya masih cukup tinggi.`
            : `Bunga riil TIPS 10Y sedang turun (${state}): biaya peluang memegang aset tanpa bunga makin ringan.`,
          verdictEn: z <= -0.5
            ? `10Y TIPS real yields are declining (${state}), though absolute levels remain elevated.`
            : `10Y TIPS real yields are falling (${state}): lower opportunity cost supports duration and non-yielding assets.`,
          impactId: z <= -0.5
            ? "Relaksasi taktis bagi XAUUSD, XAGUSD, dan saham pertumbuhan."
            : "Pendorong utama bagi XAUUSD, XAGUSD, BTC, dan Nasdaq.",
          impactEn: z <= -0.5
            ? "Tactical relief for Gold, Silver, and high-duration equities."
            : "Primary tailwind for Gold, Silver, BTC, and Nasdaq."
        }
      }
      if (norm === "RISING") {
        return {
          block,
          verdictId: `Bunga riil TIPS 10Y sedang menanjak (${state}): obligasi aman memberi imbal hasil riil lebih ketat yang menyedot dana.`,
          verdictEn: `10Y TIPS real yields are rising (${state}): tighter safe real rates pull capital away from gold and growth assets.`,
          impactId: "Tekanan utama bagi Emas (XAUUSD), Perak, dan saham teknologi.",
          impactEn: "Main headwind for Gold, Silver, and high-duration equities."
        }
      }
      if (norm === "FLAT") {
        return {
          block,
          verdictId: z <= -0.5
            ? `Bunga riil TIPS 10Y bergerak datar (${state}) namun bertahan di level tinggi yang membatasi valuasi.`
            : z >= 0.5
              ? `Bunga riil TIPS 10Y bergerak datar (${state}) di level rendah yang kondusif bagi aset durasi.`
              : `Bunga riil TIPS 10Y bergerak datar dalam 20 hari terakhir (${state}), belum memicu dorongan arah baru.`,
          verdictEn: z <= -0.5
            ? `10Y TIPS real yields are flat (${state}) but hold at restrictive levels.`
            : z >= 0.5
              ? `10Y TIPS real yields are flat (${state}) at supportive levels.`
              : `10Y TIPS real yields are flat over 20d (${state}), offering no fresh directional impulse.`,
          impactId: z <= -0.5
            ? "Level riil tinggi tetap menjadi pembatas kenaikan Emas & Nasdaq."
            : z >= 0.5
              ? "Level riil kondusif menopang logam mulia dan aset pertumbuhan."
              : "Emas & FX cenderung mengikuti katalis jangka pendek.",
          impactEn: z <= -0.5
            ? "Elevated real yield level still caps Gold and Nasdaq upside."
            : z >= 0.5
              ? "Supportive real rate level underpins metals and growth."
              : "Metals & FX trade mostly on tactical catalysts."
        }
      }
      return {
        block,
        verdictId: `Data bunga riil TIPS 10Y belum mencukupi (${state || "N/A"}).`,
        verdictEn: `10Y TIPS real yield inputs are incomplete (${state || "N/A"}).`,
        impactId: "Pantau rilis DFII10 & ACM 10Y terbaru.",
        impactEn: "Monitor latest DFII10 & ACM 10Y updates."
      }
    }
    case "C": {
      if (norm.startsWith("REACCEL")) {
        const isHigh = norm.includes("HIGH")
        return {
          block,
          verdictId: isHigh
            ? `Tekanan inflasi kembali menguat signifikan (${state}), mempersempit ruang pelonggaran suku bunga The Fed.`
            : `Inflasi menunjukkan pemanasan moderat (${state}), menyimpang dari target 2% dan perlu kewaspadaan.`,
          verdictEn: isHigh
            ? `Inflation momentum is reaccelerating sharply (${state}), constraining Fed easing capacity.`
            : `Inflation shows mild reacceleration (${state}), keeping Fed easing cautious.`,
          impactId: "Berisiko memicu sikap The Fed lebih hawkish; pantau kejutan CPI/PCE.",
          impactEn: "Keeps hawkish Fed risk alive; watch upcoming CPI/PCE surprises."
        }
      }
      if (norm === "COOLING") {
        return {
          block,
          verdictId: `Laju inflasi sedang mendingin menuju target 2% (${state}), membuka ruang pelonggaran kebijakan moneter.`,
          verdictEn: `Inflation momentum is cooling toward the 2% mandate (${state}), expanding dovish policy room.`,
          impactId: "Ramah bagi obligasi, saham pertumbuhan, emas, dan kripto.",
          impactEn: "Supportive for bonds, growth equities, gold, and crypto."
        }
      }
      if (norm === "STABLE") {
        return {
          block,
          verdictId: z <= -0.5
            ? `Laju inflasi stabil (${state}) namun masih bertahan di atas target 2% The Fed.`
            : z >= 0.5
              ? `Inflasi stabil di dekat target 2% The Fed (${state}) tanpa tekanan percepatan baru.`
              : `Laju inflasi relatif stabil (${state}), belum memicu perubahan arah kebijakan yang mendadak.`,
          verdictEn: z <= -0.5
            ? `Inflation momentum is stable (${state}) but remains elevated versus the 2% Fed mandate.`
            : z >= 0.5
              ? `Inflation is stable near the 2% Fed target (${state}) with no new acceleration.`
              : `Inflation momentum is stable (${state}), without triggering an abrupt policy shift.`,
          impactId: z <= -0.5
            ? "Inflasi persisten menjaga suku bunga bertahan tinggi lebih lama."
            : z >= 0.5
              ? "Kondusif bagi obligasi dan aset berisiko."
              : "Tidak menjadi penghalang utama tren saat ini.",
          impactEn: z <= -0.5
            ? "Sticky inflation keeps higher-for-longer rate risk active."
            : z >= 0.5
              ? "Constructive for bonds and risk assets."
              : "Not an active trend blocker."
        }
      }
      return {
        block,
        verdictId: `Data inflasi belum mencukupi (${state || "N/A"}).`,
        verdictEn: `Inflation pillar inputs are incomplete (${state || "N/A"}).`,
        impactId: "Pantau rilis CPI & Core PCE terbaru.",
        impactEn: "Watch upcoming CPI & Core PCE releases."
      }
    }
    case "D": {
      if (norm === "RECESSION_WARN") {
        return {
          block,
          verdictId: `Peringatan resesi aktif (${state}): indikator Sahm Rule menembus ambang kritis ≥ 0.50 pp.`,
          verdictEn: `Recession warning active (${state}): Sahm Rule breached the ≥ 0.50 pp threshold.`,
          impactId: "Waspada tekanan tajam aset siklikal; obligasi durasi & emas defensif diuntungkan.",
          impactEn: "Major headwind for cyclicals; favors defensive duration and gold."
        }
      }
      if (norm === "ACCELERATING") {
        return {
          block,
          verdictId: `Pertumbuhan ekonomi & pasar tenaga kerja AS sedang menguat (${state}), risiko resesi mendadak rendah.`,
          verdictEn: `US growth and labor momentum are accelerating (${state}), with low imminent recession risk.`,
          impactId: "Mendukung indeks AS (ES/NQ), minyak (CL), dan tembaga (HG).",
          impactEn: "Supports US equities (ES/NQ), crude oil (CL), and copper (HG)."
        }
      }
      if (norm === "DECELERATING") {
        return {
          block,
          verdictId: `Pertumbuhan ekonomi & tenaga kerja AS sedang melambat (${state}): momentum aktivitas riil melemah.`,
          verdictEn: `US growth and labor momentum are decelerating (${state}): real-economy momentum is slowing.`,
          impactId: "Waspada komoditas industri & siklikal; obligasi & emas diuntungkan jika pelambatan berlanjut.",
          impactEn: "Headwind for industrial cyclicals; favors defensive duration and gold if slowdown deepens."
        }
      }
      if (norm === "STEADY" || norm === "FLAT") {
        return {
          block,
          verdictId: `Aktivitas pertumbuhan & tenaga kerja berjalan stabil (${state}) tanpa tanda overheating ekstrem.`,
          verdictEn: `Growth and labor pulse are steady (${state}) without extreme overheating.`,
          impactId: "Mendukung pergerakan rotasional lintas sektor.",
          impactEn: "Favors rotational cross-sector market action."
        }
      }
      return {
        block,
        verdictId: `Data pertumbuhan & tenaga kerja belum mencukupi (${state || "N/A"}).`,
        verdictEn: `Growth and labor inputs are incomplete (${state || "N/A"}).`,
        impactId: "Pantau rilis klaim pengangguran (ICSA) & CFNAI terbaru.",
        impactEn: "Watch upcoming jobless claims (ICSA) & CFNAI prints."
      }
    }
    case "E": {
      if (norm === "EXPANDING") {
        return {
          block,
          verdictId: `Likuiditas bersih sistem keuangan sedang mengembang (${state}): penambahan cadangan menopang aset berisiko.`,
          verdictEn: `System net liquidity is expanding (${state}): rising reserve flows support risk beta.`,
          impactId: "Positif bagi BTCUSD, ETHUSD, dan saham pertumbuhan beta tinggi.",
          impactEn: "Supportive tailwind for BTC, ETH, and high-beta growth risk."
        }
      }
      if (norm === "CONTRACTING") {
        return {
          block,
          verdictId: `Likuiditas bersih sedang menyusut (${state}): penarikan neraca (QT) atau kenaikan TGA mengurangi dukungan likuiditas pasar.`,
          verdictEn: `System net liquidity is contracting (${state}): QT or TGA rebuild drains liquidity support for high-beta assets.`,
          impactId: "Hati-hati breakout palsu pada kripto & aset beta tinggi.",
          impactEn: "Higher false-breakout risk in crypto and high-beta assets."
        }
      }
      return {
        block,
        verdictId: `Data aliran likuiditas The Fed belum mencukupi (${state || "N/A"}).`,
        verdictEn: `Fed liquidity inputs are incomplete (${state || "N/A"}).`,
        impactId: "Pantau rilis WALCL, TGA, dan ON RRP terbaru.",
        impactEn: "Monitor latest WALCL, TGA, and ON RRP prints."
      }
    }
    default: {
      if (norm === "CALM") {
        return {
          block,
          verdictId: `Stres kredit & volatilitas rendah (${state}): spread kredit korporasi tenang dan selera risiko institusi sehat.`,
          verdictEn: `Credit stress and volatility are calm (${state}): institutional risk appetite is healthy.`,
          impactId: "Aman untuk strategi trend-following dengan ukuran posisi normal.",
          impactEn: "Healthy environment for normal trend-following sizing."
        }
      }
      if (norm === "ELEVATED") {
        return {
          block,
          verdictId: `Stres kredit & volatilitas mulai meningkat (${state}): kondisi finansial tidak lagi sepenuhnya tenang.`,
          verdictEn: `Credit stress and volatility are elevated (${state}): financial conditions warrant tighter risk control.`,
          impactId: "Jaga disiplin risiko & seleksi entri; pantau pelebaran HY OAS dan struktur VIX.",
          impactEn: "Stay selective on sizing; watch HY OAS widening and VIX term structure."
        }
      }
      if (norm === "STRESSED") {
        return {
          block,
          verdictId: `Stres kredit & volatilitas tinggi (${state}): alarm RISK-OFF sedang aktif.`,
          verdictEn: `Credit stress and volatility are stressed (${state}): active RISK-OFF warning.`,
          impactId: "Kecilkan ukuran lot, hindari leverage agresif, waspadai gap tajam.",
          impactEn: "Cut position size, avoid leverage, guard against sharp gaps."
        }
      }
      return {
        block,
        verdictId: `Data stres kredit & volatilitas belum mencukupi (${state || "N/A"}).`,
        verdictEn: `Credit stress and volatility inputs are incomplete (${state || "N/A"}).`,
        impactId: "Pantau rilis ANFCI, CMDI, dan VIX terbaru.",
        impactEn: "Watch latest ANFCI, CMDI, and VIX readings."
      }
    }
  }
}

export function buildMasterMacroConclusion(
  regimeScore: number | null | undefined,
  regimeState: string | null | undefined,
  pillars: readonly { readonly block: string; readonly z: number; readonly state: string }[]
): MasterMacroConclusion {
  const score = typeof regimeScore === "number" && Number.isFinite(regimeScore) ? regimeScore : 0
  const normState = (regimeState ?? "").trim().toUpperCase()
  const tailwinds = pillars
    .filter((p) => p.z >= 0.25)
    .sort((a, b) => b.z - a.z)
    .map((p) => `${p.block} (${PILLAR_NAMES_ID[p.block]}: +${p.z.toFixed(2)})`)
  const headwinds = pillars
    .filter((p) => p.z <= -0.25)
    .sort((a, b) => a.z - b.z)
    .map((p) => `${p.block} (${PILLAR_NAMES_ID[p.block]}: ${p.z.toFixed(2)})`)

  const tailwindsEn = pillars
    .filter((p) => p.z >= 0.25)
    .sort((a, b) => b.z - a.z)
    .map((p) => `${p.block} (${PILLAR_NAMES_EN[p.block]}: +${p.z.toFixed(2)})`)
  const headwindsEn = pillars
    .filter((p) => p.z <= -0.25)
    .sort((a, b) => a.z - b.z)
    .map((p) => `${p.block} (${PILLAR_NAMES_EN[p.block]}: ${p.z.toFixed(2)})`)

  const isRiskOn = normState === "RISK-ON" || (normState === "" && score > 0.3)
  const isRiskOff = normState === "RISK-OFF" || (normState === "" && score < -0.3)

  if (isRiskOn) {
    return {
      badgeId: normState && normState !== "RISK-ON" ? `RISK-ON (${regimeState})` : "RISK-ON",
      badgeEn: normState && normState !== "RISK-ON" ? `RISK-ON (${regimeState})` : "RISK-ON",
      summaryId: `Mayoritas pilar makro sedang mendukung ekspansi (Regime ${score >= 0 ? "+" : ""}${score.toFixed(2)}). Penopang utama datang dari ${tailwinds.slice(0, 2).join(" & ") || "keseimbangan lintas pilar"}.`,
      summaryEn: `Macro pillars align constructively (Regime ${score >= 0 ? "+" : ""}${score.toFixed(2)}), led by ${tailwindsEn.slice(0, 2).join(" & ") || "broad balance"}.`,
      tailwinds,
      headwinds,
      allocationId: "Bias selektif LONG pada aset berisiko (BTC/ETH, indeks, komoditas) saat pullback ke struktur swing utama; tetap pantau hambatan lokal di panel Dampak Aset.",
      allocationEn: "Constructive bias for risk-on longs (crypto, equities, metals) on swing pullbacks while monitoring local headwinds in Asset Impact."
    }
  }
  if (isRiskOff) {
    return {
      badgeId: normState && normState !== "RISK-OFF" ? `RISK-OFF / DEFENSIF (${regimeState})` : "RISK-OFF / DEFENSIF",
      badgeEn: normState && normState !== "RISK-OFF" ? `RISK-OFF / DEFENSIVE (${regimeState})` : "RISK-OFF / DEFENSIVE",
      summaryId: `Tekanan makro mendominasi (Regime ${score.toFixed(2)}), ditarik turun terutama oleh ${headwinds.slice(0, 2).join(" & ") || "pengetatan kondisi finansial"}.`,
      summaryEn: `Macro headwinds dominate (Regime ${score.toFixed(2)}), dragged primarily by ${headwindsEn.slice(0, 2).join(" & ") || "tight financial conditions"}.`,
      tailwinds,
      headwinds,
      allocationId: "Kecilkan ukuran posisi (sizing defensif), hindari mengejar breakout agresif, dan prioritaskan proteksi modal / aset lindung nilai.",
      allocationEn: "Reduce position sizing, avoid chasing aggressive breakouts, and prioritize capital preservation."
    }
  }
  return {
    badgeId: normState && normState !== "NEUTRAL" ? `NETRAL / TARIK-MENARIK (${regimeState})` : "NETRAL / TARIK-MENARIK",
    badgeEn: normState && normState !== "NEUTRAL" ? `NEUTRAL / MIXED (${regimeState})` : "NEUTRAL / MIXED",
    summaryId: `Enam pilar makro sedang saling tarik-menarik (Regime ${score >= 0 ? "+" : ""}${score.toFixed(2)}): pendorong ${tailwinds.slice(0, 2).join(" & ") || "moderat"} berhadapan dengan beban ${headwinds.slice(0, 2).join(" & ") || "moderat"}.`,
    summaryEn: `Macro pillars are mixed (Regime ${score >= 0 ? "+" : ""}${score.toFixed(2)}): tailwinds from ${tailwindsEn.slice(0, 2).join(" & ") || "moderate factors"} offset headwinds in ${headwindsEn.slice(0, 2).join(" & ") || "tighter legs"}.`,
    tailwinds,
    headwinds,
    allocationId: "Mode taktis/rotasional: hindari keyakinan satu arah secara buta, pilih aset dengan skor tailwind bersih di panel IMPACT serta konfirmasi arus COT, CME VOI, dan ETF.",
    allocationEn: "Tactical/rotational regime: avoid blind directional leverage and focus on assets with clean IMPACT tailwinds confirmed by COT, CME VOI, and ETF flows."
  }
}
