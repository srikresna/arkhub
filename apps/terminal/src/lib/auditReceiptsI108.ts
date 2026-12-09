import type { EventScenarioResult, PortfolioEventScenarioImpact } from "@phark/shared"
import type { QuantNewsCatalystImpactBundle, QuantUpcomingNowcastItem } from "@/lib/api"
import { buildPythonVerifyScript, fmtNum, fmtSignedNum, type CalculationReceiptData, type CalculationReceiptStep } from "./auditReceiptsCore"

export function buildEventScenarioReceipt(input: {
  readonly scenario: EventScenarioResult
  readonly portfolio?: PortfolioEventScenarioImpact | null
  readonly asOf: string
  readonly consensus?: number | null
  readonly sigmaPit?: number | null
  readonly rawPrint?: number | null
  readonly unit?: string | null
}): CalculationReceiptData {
  const { scenario, portfolio, asOf } = input
  const u = input.unit ?? ""
  const formula =
    "EstD0Pct = beta_regime(rho_SB) * SurpriseZ (pooled fallback if n_regime < 5); Target = Spot * (1 + EstD0Pct/100); ImpliedRatio = |EstD0Pct| / (0.798 * sigma_J)"
  const steps: CalculationReceiptStep[] = scenario.rows.slice(0, 16).map((row) => {
    const activeOut = row.custom ?? row.hot
    const pipsNote = row.isFx && activeOut.estPips !== null ? ` (${fmtSignedNum(activeOut.estPips, 1, " pips")})` : ""
    const tags = [
      activeOut.volPricingTag,
      activeOut.cotSqueezeFlag !== "NEUTRAL" ? activeOut.cotSqueezeFlag : null,
      activeOut.gexAmplifierTag !== "NEUTRAL" ? activeOut.gexAmplifierTag : null
    ]
      .filter(Boolean)
      .join(" · ")
    return {
      label: `${row.symbol} (${row.slopeSource === "ACTIVE_REGIME" ? "Regime" : "Pooled"} n=${row.sampleN})`,
      seriesId: `PRICE:${row.canonicalSymbol}`,
      rawValue: `Spot ${fmtNum(row.spotPrice, row.isFx ? 4 : 2)} · β ${fmtSignedNum(row.slopeUsed, 3, "%/σ")}`,
      transformed: `DJKS ±${fmtNum(row.expectedAbsMovePct, 2, "%")} · COT ${fmtSignedNum(row.latestCotZ, 2, "σ")}`,
      weight: tags || "FAIRLY_PRICED",
      contribution: `${activeOut.scenarioKey}: ${fmtSignedNum(activeOut.estD0Pct, 2, "%")}${pipsNote}`,
      asOf
    }
  })

  if (portfolio && portfolio.totalOpenNotionalUsd > 0) {
    const activeBucket = portfolio.custom ?? portfolio.hot
    steps.push({
      label: `Open CRM Book (${activeBucket.coveredPositions} covered)`,
      rawValue: `Notional $${fmtNum(portfolio.totalOpenNotionalUsd, 0)}`,
      transformed: `Hot $${fmtSignedNum(portfolio.hot.totalPnlUsd, 0)} · Cold $${fmtSignedNum(portfolio.cold.totalPnlUsd, 0)}`,
      weight: portfolio.accountEquityUsd ? `Eq $${fmtNum(portfolio.accountEquityUsd, 0)}` : "No Eq",
      contribution: `${activeBucket.scenarioKey}: $${fmtSignedNum(activeBucket.totalPnlUsd, 0)}${activeBucket.totalPnlPctEquity !== null ? ` (${fmtSignedNum(activeBucket.totalPnlPctEquity, 2, "%")})` : ""}`,
      asOf
    })
  }

  const seriesIds = scenario.rows.slice(0, 8).map((r) => `PRICE:${r.canonicalSymbol}`)
  const headline =
    scenario.customZ !== null
      ? `Custom ${fmtSignedNum(scenario.customZ, 2, "σ")} · ${scenario.rows.length} Assets`
      : `Hot ${fmtSignedNum(scenario.hotZ, 1, "σ")} / Cold ${fmtSignedNum(scenario.coldZ, 1, "σ")} · ${scenario.rows.length} Assets`
  return {
    id: `event-scenario-${scenario.eventType.toLowerCase()}`,
    title: `Pre-Event Scenario Playbook (${scenario.eventType} · ${scenario.country})`,
    subtitle: `${scenario.probabilisticBoundaryEn} · Active Regime: ${scenario.activeRegime}`,
    headlineValue: headline,
    asOf,
    formula,
    params: [
      { label: "Event", value: `${scenario.eventTitle} (${scenario.country})` },
      { label: "Active Regime", value: scenario.activeRegime },
      { label: "Consensus / σ_PIT", value: `${fmtNum(input.consensus, 2, u)} / ${fmtNum(input.sigmaPit, 3)}` },
      { label: "Raw Print Input", value: input.rawPrint != null ? fmtNum(input.rawPrint, 2, u) : "Preset" },
      { label: "Display Mode", value: "DISPLAY_ONLY (Probabilistic)" }
    ],
    steps,
    notes: [
      `${scenario.probabilisticBoundaryEn}: linear slope projections bound first-order event sensitivity and never guarantee realized execution.`,
      "Inverse FX COT convention (USDJPY/6J, USDCAD/6C, USDCHF/6S) negates CME futures Z so +Z always means Crowded Long Spot.",
      "Rows with active regime sample n < 5 transparently fall back to pooled slope and carry a LOW_SAMPLE disclosure."
    ],
    ledgerKind: "events",
    ledgerEventType: scenario.eventType,
    exportSeriesIds: seriesIds,
    pythonSnippet: buildPythonVerifyScript({ title: `Pre-Event Scenario Playbook (${scenario.eventType})`, formula, seriesIds })
  }
}

export function buildPitNowcastReceipt(input: {
  readonly items: readonly QuantUpcomingNowcastItem[]
  readonly asOf: string
  readonly activeRegime?: string | null
  readonly rhoSb60d?: number | null
}): CalculationReceiptData {
  const formula =
    "NowcastSkewZ = (EnsembleNowcast - Consensus) / sigma_PIT; Ridge beta = (X^T X + lambda*I)^(-1) X^T y (LOO-CV causal grid, train_date < ev_day); SkillPct = (1 - RMSE_Model / RMSE_Cons) * 100; DM one-sided Diebold-Mariano p-value vs consensus"
  const steps: CalculationReceiptStep[] = input.items.slice(0, 14).map((item) => {
    const ev = item.eventType ?? item.event_type ?? item.name ?? "EVENT"
    const country = item.country ?? "US"
    const val = item.nowcastValidation
    const ens = item.ensembleNowcast ?? item.ensemble_nowcast ?? null
    const skew = item.nowcastSkewZ ?? item.nowcast_skew_z ?? null
    const u = item.unit ?? ""
    const archMode = item.architectureMode ?? val?.architectureMode ?? null
    const blendEst = item.consensusBlendEstimate ?? val?.consensusBlendEstimate ?? null
    const dmP = val?.dmPValue ?? null
    const dmPart = typeof dmP === "number" && Number.isFinite(dmP) ? `, DM p=${dmP < 0.001 ? "<0.001" : dmP.toFixed(3)}` : ""
    const blendPart = typeof blendEst === "number" && Number.isFinite(blendEst) ? ` · Blend ${fmtNum(blendEst, 2, u)}` : ""
    const archPart = archMode ? ` · ${archMode}` : ""
    const valText = val
      ? `${val.status} (n=${val.nOos}, Skill ${fmtSignedNum(val.skillVsConsensusPct, 1, "%")}, Hit ${fmtNum(val.directionHitRatePct, 0, "%")}${dmPart})${archPart}`
      : item.cbWatch
        ? `${item.cbWatch.bank} Implied ${fmtNum(item.cbWatch.impliedRate, 2, "%")} (${fmtSignedNum(item.cbWatch.stepBp, 0, "bp")})`
        : "Comparator / Official"
    return {
      label: `[${country}] ${ev}`,
      rawValue: `Nowcast ${fmtNum(ens, 2, u)} vs Cons ${fmtNum(item.consensus, 2, u)}${blendPart}`,
      transformed: valText,
      weight: `σ_PIT ${fmtNum(item.sigmaPit, 3)}`,
      contribution: `Skew ${fmtSignedNum(skew, 2, "σ")}`,
      asOf: (item.scheduledUtc ?? item.releaseDate ?? input.asOf).slice(0, 10)
    }
  })

  const validatedCount = input.items.filter((i) => i.nowcastValidation?.status === "VALIDATED").length
  const floorNotes = Array.from(
    new Set(input.items.map((i) => i.naturalFloorNote ?? i.nowcastValidation?.naturalFloorNote).filter((s): s is string => Boolean(s?.trim())))
  )
  const seriesIds = ["FRED:ADPMNUSNERSA", "FRED:IC4WSA", "NYFED:ESMS_HEADLINE", "FRED:WEI", "FRED:CARTS", "CLEVE:NOW_CORE_CPI_MOM"]

  return {
    id: "rq10-pit-nowcast-audit",
    title: "Strict-PIT Macro Nowcast & RQ-10 OOS Validation",
    subtitle: `Expanding-window Ridge, ARX ΔISM Blend, CARTS Enhanced, Tokyo Spread Bridge & G8 CB pricing (${input.items.length} releases)`,
    headlineValue: `${validatedCount} Validated · ${input.items.length} Active · ρ_SB ${fmtSignedNum(input.rhoSb60d, 2)}`,
    asOf: input.asOf,
    formula,
    params: [
      { label: "OOS Gate (RQ-10)", value: "nOos >= 36 · Skill > 0% · DM p < 0.05 · Hit >= 55%" },
      { label: "Ridge Penalty", value: "Causal LOO-CV grid · Winsor [-4, +4]" },
      { label: "Architectures", value: "CARTS Enhanced · ARX ΔISM Blend · Tokyo Spread Bridge · Consensus-Anchored" },
      { label: "Active Regime", value: input.activeRegime ?? "UNKNOWN" }
    ],
    steps,
    notes: [
      "Probabilistic Context · Not Point Forecast: strict-PIT models train solely on observations available prior to each historical release date.",
      "Diebold-Mariano one-sided p-values test whether PIT model squared errors significantly beat consensus; causal consensus blend weights combine model and consensus out-of-sample.",
      ...floorNotes,
      "Incompatible unit pairs return null Skew Z rather than mixing MoM %, YoY %, and K payroll units."
    ],
    exportSeriesIds: seriesIds,
    pythonSnippet: buildPythonVerifyScript({ title: "Strict-PIT Macro Nowcast (RQ-10)", formula, seriesIds })
  }
}

export function buildBreakingCatalystReceipt(input: {
  readonly bundle: QuantNewsCatalystImpactBundle
  readonly selectedArchetype?: string | null
  readonly asOf: string
}): CalculationReceiptData {
  const { bundle, asOf } = input
  const active = bundle.activeCatalysts ?? []
  const tableEntries = Object.values(bundle.empiricalImpactTable ?? {})
  const focusKey = input.selectedArchetype ?? active[0]?.archetype ?? tableEntries[0]?.archetype ?? null
  const focusEntry = focusKey ? bundle.empiricalImpactTable?.[focusKey] ?? null : null
  const formula =
    "Trigger = CB_Comm_Match OR (KeywordMatch AND Velocity24h >= 1.8x); EpisodeDedup = 1 per 5D; Empirical D0/D+1/D+5 = Median, IQR, HitRate (lowSample if n < 5)"

  const steps: CalculationReceiptStep[] = []
  if (focusEntry) {
    for (const sym of focusEntry.affectedAssets) {
      const a = focusEntry.assets?.[sym]
      if (!a) continue
      steps.push({
        label: `[${focusEntry.archetype}] ${sym}`,
        seriesId: `PRICE:${sym}`,
        rawValue: `n=${a.n}${a.lowSample ? " (LOW_SAMPLE)" : ""}`,
        transformed: `D0 Med ${fmtSignedNum(a.medianD0Pct, 2, "%")} (IQR ${fmtNum(a.iqrD0Pct, 2, "%")})`,
        weight: `D0 Hit ${fmtNum(a.hitRateD0Pct, 0, "%")}`,
        contribution: `D+5 Med ${fmtSignedNum(a.medianD5Pct, 2, "%")} (Hit ${fmtNum(a.hitRateD5Pct, 0, "%")})`,
        asOf
      })
    }
  } else {
    for (const entry of tableEntries.slice(0, 12)) {
      steps.push({
        label: entry.archetype,
        rawValue: `${entry.episodeCount} episodes${entry.lowSample ? " (LOW_SAMPLE)" : ""}`,
        transformed: entry.affectedAssets.slice(0, 4).join(", "),
        contribution: entry.recentEpisodeDates.slice(-1)[0] ?? "None",
        asOf
      })
    }
  }

  return {
    id: `breaking-catalyst-${(focusKey ?? "all").toLowerCase()}`,
    title: "Empirical Breaking News Catalyst Impact Engine",
    subtitle: "Deterministic regex + CB tone/intervention + 24h velocity spike (Zero LLM)",
    headlineValue: `${active.length} Active Catalysts · ${tableEntries.length} Archetypes`,
    asOf,
    formula,
    params: [
      { label: "Velocity Threshold", value: `${fmtNum(bundle.velocityThreshold ?? 1.8, 1)}x (24h vs 7d)` },
      { label: "Episode Dedup Gap", value: `${bundle.episodeWindowDays ?? 5} days` },
      { label: "Focused Archetype", value: focusKey ?? "ALL" }
    ],
    steps,
    notes: [
      "Probabilistic Context · Not Point Forecast: returns reflect historical empirical episodes only, with zero synthetic or LLM-generated price targets.",
      "Archetypes or assets with n < 5 episodes are explicitly tagged LOW_SAMPLE and suppress IQR dispersion."
    ],
    exportSeriesIds: (focusEntry?.affectedAssets ?? ["DXY", "XAUUSD", "ES1", "USDJPY"]).map((s) => `PRICE:${s}`),
    pythonSnippet: buildPythonVerifyScript({
      title: "Breaking News Catalyst Empirical Impact",
      formula,
      seriesIds: (focusEntry?.affectedAssets ?? ["DXY", "XAUUSD", "ES1", "USDJPY"]).map((s) => `PRICE:${s}`)
    })
  }
}
