export type PresetId =
  | "daily_1_5d"
  | "swing_20d_default"
  | "macro_cycle_60d"
  | "custom"

export type PillarId = "A" | "B" | "C" | "D" | "E" | "F"

export type PillarWeights = Readonly<Record<PillarId, number>>

export interface CalcParams {
  readonly presetId: PresetId
  readonly deltaLookbackDays: number
  readonly zBaselineDays: number
  readonly zClip: number
  readonly shapleyWindowDays: number
  readonly shapleyHalfLifeDays: number
  readonly pillarWeights: PillarWeights
  readonly driverWeightOverrides: Readonly<Record<string, number>>
  readonly disabledDrivers: readonly string[]
  readonly verdictBand: number
  readonly riskGatesEnabled: boolean
}

export interface WatchPresetMeta {
  readonly id: PresetId
  readonly labelId: string
  readonly labelEn: string
  readonly shortLabel: string
  readonly badgeId: string
  readonly badgeEn: string
  readonly descriptionId: string
  readonly descriptionEn: string
  readonly isCalibratedBaseline: boolean
  readonly params: CalcParams
}

export const PILLAR_IDS: readonly PillarId[] = ["A", "B", "C", "D", "E", "F"] as const

export const DEFAULT_PILLAR_WEIGHTS: PillarWeights = {
  A: 0.2,
  B: 0.2,
  C: 0.15,
  D: 0.15,
  E: 0.15,
  F: 0.15
}

export const MACRO_CYCLE_PILLAR_WEIGHTS: PillarWeights = {
  A: 0.15,
  B: 0.15,
  C: 0.2,
  D: 0.2,
  E: 0.2,
  F: 0.1
}

export const RESET_TO_DEFAULT: CalcParams = {
  presetId: "swing_20d_default",
  deltaLookbackDays: 20,
  zBaselineDays: 1260,
  zClip: 3.0,
  shapleyWindowDays: 90,
  shapleyHalfLifeDays: 18,
  pillarWeights: { ...DEFAULT_PILLAR_WEIGHTS },
  driverWeightOverrides: {},
  disabledDrivers: [],
  verdictBand: 20,
  riskGatesEnabled: true
}

export const DAILY_1_5D_PARAMS: CalcParams = {
  presetId: "daily_1_5d",
  deltaLookbackDays: 5,
  zBaselineDays: 60,
  zClip: 3.0,
  shapleyWindowDays: 45,
  shapleyHalfLifeDays: 10,
  pillarWeights: { ...DEFAULT_PILLAR_WEIGHTS },
  driverWeightOverrides: {},
  disabledDrivers: [],
  verdictBand: 20,
  riskGatesEnabled: true
}

export const MACRO_CYCLE_60D_PARAMS: CalcParams = {
  presetId: "macro_cycle_60d",
  deltaLookbackDays: 60,
  zBaselineDays: 2520,
  zClip: 3.0,
  shapleyWindowDays: 180,
  shapleyHalfLifeDays: 45,
  pillarWeights: { ...MACRO_CYCLE_PILLAR_WEIGHTS },
  driverWeightOverrides: {},
  disabledDrivers: ["news_sentiment", "cnn_fg", "finra_short", "vix_term"],
  verdictBand: 25,
  riskGatesEnabled: true
}

export const CUSTOM_BASE_PARAMS: CalcParams = {
  ...RESET_TO_DEFAULT,
  presetId: "custom",
  pillarWeights: { ...DEFAULT_PILLAR_WEIGHTS },
  driverWeightOverrides: {},
  disabledDrivers: []
}

export const WATCH_PRESETS: Readonly<Record<PresetId, WatchPresetMeta>> = {
  daily_1_5d: {
    id: "daily_1_5d",
    labelId: "Harian / Taktikal (1–5H)",
    labelEn: "Daily / Tactical (1–5D)",
    shortLabel: "Daily 1–5D",
    badgeId: "Preset: Daily 1–5H · Belum Dikalibrasi",
    badgeEn: "Preset: Daily 1–5D · Uncalibrated",
    descriptionId:
      "Fokus katalis cepat 1–5 hari: Jarociński–Karadi shock, repricing FedWatch, DXY 5h, spread 2Y, SOFR–IORB, arus ETF 5h, dan CME VOI/CVOL.",
    descriptionEn:
      "Short-horizon 1–5D catalysts: Jarociński–Karadi shock, FedWatch repricing, 5D DXY, 2Y spreads, SOFR–IORB, 5D ETF flows, and CME VOI/CVOL.",
    isCalibratedBaseline: false,
    params: DAILY_1_5D_PARAMS
  },
  swing_20d_default: {
    id: "swing_20d_default",
    labelId: "Swing Terkalibrasi (20H · Default)",
    labelEn: "Swing Calibrated (20D · Default)",
    shortLabel: "Swing 20D ★",
    badgeId: "Calibrated Default · PIT Baseline",
    badgeEn: "Calibrated Default · PIT Baseline",
    descriptionId:
      "Baseline PIT resmi terkalibrasi penuh untuk Kompas 6-Pilar (A20/B20/C15/D15/E15/F15, Z 5 tahun, clip ±3σ) beserta seluruh gerbang risiko lintas aset.",
    descriptionEn:
      "Official PIT-calibrated baseline for the 6-Pillar Compass (A20/B20/C15/D15/E15/F15, 5Y Z-score, ±3σ clip) with all cross-asset risk gates active.",
    isCalibratedBaseline: true,
    params: RESET_TO_DEFAULT
  },
  macro_cycle_60d: {
    id: "macro_cycle_60d",
    labelId: "Siklus Makro (60H–1T)",
    labelEn: "Macro Cycle (60D–1Y)",
    shortLabel: "Macro Cycle 60D",
    badgeId: "Preset: Macro Cycle 60H · Belum Dikalibrasi",
    badgeEn: "Preset: Macro Cycle 60D · Uncalibrated",
    descriptionId:
      "Horison struktural 60 hari dengan bobot lebih tinggi pada inflasi, pertumbuhan, dan likuiditas serta menyaring noise jangka pendek.",
    descriptionEn:
      "Structural 60D horizon emphasizing inflation, growth, and liquidity while muting short-term noise drivers.",
    isCalibratedBaseline: false,
    params: MACRO_CYCLE_60D_PARAMS
  },
  custom: {
    id: "custom",
    labelId: "Custom Lab",
    labelEn: "Custom Lab",
    shortLabel: "Custom Lab",
    badgeId: "Custom Simulation",
    badgeEn: "Custom Simulation",
    descriptionId:
      "Simulasi bebas untuk menguji sensitivitas lookback, jendela baseline Z-score, bobot pilar, toggle driver, dan gerbang risiko.",
    descriptionEn:
      "Freeform simulation for testing sensitivity to lookback windows, Z-score baselines, pillar weights, driver toggles, and risk gates.",
    isCalibratedBaseline: false,
    params: CUSTOM_BASE_PARAMS
  }
}

export const WATCH_PRESET_ORDER: readonly PresetId[] = [
  "daily_1_5d",
  "swing_20d_default",
  "macro_cycle_60d",
  "custom"
] as const

function clampNum(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo
  return Math.max(lo, Math.min(hi, v))
}

function round4(v: number): number {
  return Math.round(v * 10000) / 10000
}

export function normalizePillarWeights(weights: PillarWeights): PillarWeights {
  let sum = 0
  const raw: Record<PillarId, number> = {
    A: 0,
    B: 0,
    C: 0,
    D: 0,
    E: 0,
    F: 0
  }
  for (const id of PILLAR_IDS) {
    const v = Number.isFinite(weights[id]) ? Math.max(0, weights[id]) : 0
    raw[id] = v
    sum += v
  }
  if (sum <= 0) {
    return { ...DEFAULT_PILLAR_WEIGHTS }
  }
  return {
    A: round4(raw.A / sum),
    B: round4(raw.B / sum),
    C: round4(raw.C / sum),
    D: round4(raw.D / sum),
    E: round4(raw.E / sum),
    F: round4(raw.F / sum)
  }
}

export function getPresetParams(presetId: PresetId): CalcParams {
  const src = WATCH_PRESETS[presetId]?.params ?? RESET_TO_DEFAULT
  return {
    ...src,
    pillarWeights: { ...src.pillarWeights },
    driverWeightOverrides: { ...src.driverWeightOverrides },
    disabledDrivers: [...src.disabledDrivers]
  }
}

export function resetCalcParams(): CalcParams {
  return getPresetParams("swing_20d_default")
}

export function sanitizeCalcParams(input: Partial<CalcParams> & { readonly presetId?: PresetId }): CalcParams {
  const presetId: PresetId =
    input.presetId && input.presetId in WATCH_PRESETS ? input.presetId : "swing_20d_default"
  const base = WATCH_PRESETS[presetId].params
  const rawOverrides = input.driverWeightOverrides ?? base.driverWeightOverrides
  const cleanOverrides: Record<string, number> = {}
  for (const [key, val] of Object.entries(rawOverrides)) {
    const k = key.trim()
    if (!k || typeof val !== "number" || !Number.isFinite(val)) continue
    cleanOverrides[k] = Math.round(clampNum(val, 0, 30))
  }
  const cleanDisabled = Array.from(
    new Set(
      (input.disabledDrivers ?? base.disabledDrivers)
        .map((d) => String(d).trim())
        .filter((d) => d.length > 0)
    )
  ).sort()

  return {
    presetId,
    deltaLookbackDays: Math.round(clampNum(input.deltaLookbackDays ?? base.deltaLookbackDays, 5, 120)),
    zBaselineDays: Math.round(clampNum(input.zBaselineDays ?? base.zBaselineDays, 60, 2520)),
    zClip: Math.round(clampNum(input.zClip ?? base.zClip, 2.0, 4.0) * 10) / 10,
    shapleyWindowDays: Math.round(clampNum(input.shapleyWindowDays ?? base.shapleyWindowDays, 30, 180)),
    shapleyHalfLifeDays: Math.round(
      clampNum(input.shapleyHalfLifeDays ?? base.shapleyHalfLifeDays, 7, 60)
    ),
    pillarWeights: normalizePillarWeights(input.pillarWeights ?? base.pillarWeights),
    driverWeightOverrides: cleanOverrides,
    disabledDrivers: cleanDisabled,
    verdictBand: Math.round(clampNum(input.verdictBand ?? base.verdictBand, 15, 35)),
    riskGatesEnabled: input.riskGatesEnabled ?? base.riskGatesEnabled
  }
}

function pillarWeightsDiffer(a: PillarWeights, b: PillarWeights): boolean {
  const na = normalizePillarWeights(a)
  const nb = normalizePillarWeights(b)
  for (const id of PILLAR_IDS) {
    if (Math.abs(na[id] - nb[id]) > 0.002) {
      return true
    }
  }
  return false
}

export function countModifiedParams(params: CalcParams): number {
  let count = 0
  if (params.deltaLookbackDays !== RESET_TO_DEFAULT.deltaLookbackDays) count += 1
  if (params.zBaselineDays !== RESET_TO_DEFAULT.zBaselineDays) count += 1
  if (Math.abs(params.zClip - RESET_TO_DEFAULT.zClip) > 0.001) count += 1
  if (params.shapleyWindowDays !== RESET_TO_DEFAULT.shapleyWindowDays) count += 1
  if (params.shapleyHalfLifeDays !== RESET_TO_DEFAULT.shapleyHalfLifeDays) count += 1
  if (pillarWeightsDiffer(params.pillarWeights, RESET_TO_DEFAULT.pillarWeights)) count += 1
  if (params.verdictBand !== RESET_TO_DEFAULT.verdictBand) count += 1
  if (params.riskGatesEnabled !== RESET_TO_DEFAULT.riskGatesEnabled) count += 1
  count += Object.keys(params.driverWeightOverrides).length
  count += params.disabledDrivers.length
  return count
}

export function isModifiedFromDefault(params: CalcParams): boolean {
  if (params.presetId !== "swing_20d_default") {
    return true
  }
  return countModifiedParams(params) > 0
}

export function serializeParamsToQuery(params: CalcParams): string {
  if (!isModifiedFromDefault(params)) {
    return ""
  }
  const sp = new URLSearchParams()
  sp.set("preset", params.presetId)
  if (params.deltaLookbackDays !== RESET_TO_DEFAULT.deltaLookbackDays) {
    sp.set("lb", String(params.deltaLookbackDays))
  }
  if (params.zBaselineDays !== RESET_TO_DEFAULT.zBaselineDays) {
    sp.set("zb", String(params.zBaselineDays))
  }
  if (Math.abs(params.zClip - RESET_TO_DEFAULT.zClip) > 0.001) {
    sp.set("zc", String(params.zClip))
  }
  if (params.shapleyWindowDays !== RESET_TO_DEFAULT.shapleyWindowDays) {
    sp.set("sw", String(params.shapleyWindowDays))
  }
  if (params.shapleyHalfLifeDays !== RESET_TO_DEFAULT.shapleyHalfLifeDays) {
    sp.set("hl", String(params.shapleyHalfLifeDays))
  }
  if (params.verdictBand !== RESET_TO_DEFAULT.verdictBand) {
    sp.set("vb", String(params.verdictBand))
  }
  if (!params.riskGatesEnabled) {
    sp.set("rg", "0")
  }
  if (pillarWeightsDiffer(params.pillarWeights, RESET_TO_DEFAULT.pillarWeights)) {
    const norm = normalizePillarWeights(params.pillarWeights)
    const encoded = PILLAR_IDS.map((id) => String(Math.round(norm[id] * 100))).join(",")
    sp.set("pw", encoded)
  }
  if (params.disabledDrivers.length > 0) {
    sp.set("dd", [...params.disabledDrivers].sort().join(","))
  }
  const overrideEntries = Object.entries(params.driverWeightOverrides).sort(([a], [b]) =>
    a.localeCompare(b)
  )
  if (overrideEntries.length > 0) {
    sp.set(
      "dw",
      overrideEntries.map(([k, v]) => `${k}:${Math.round(v)}`).join(",")
    )
  }
  return sp.toString()
}

export function hasParamsInQuery(search: string): boolean {
  const cleaned = search.startsWith("?") ? search.slice(1) : search
  if (!cleaned) return false
  const sp = new URLSearchParams(cleaned)
  const keys = ["preset", "lb", "zb", "zc", "sw", "hl", "vb", "rg", "pw", "dd", "dw"]
  return keys.some((k) => sp.has(k))
}

export function parseParamsFromQuery(search: string): CalcParams {
  const cleaned = search.startsWith("?") ? search.slice(1) : search
  if (!cleaned) {
    return resetCalcParams()
  }
  const sp = new URLSearchParams(cleaned)
  const rawPreset = sp.get("preset")
  const presetId: PresetId =
    rawPreset === "daily_1_5d" ||
    rawPreset === "swing_20d_default" ||
    rawPreset === "macro_cycle_60d" ||
    rawPreset === "custom"
      ? rawPreset
      : hasParamsInQuery(cleaned)
        ? "custom"
        : "swing_20d_default"

  const base = getPresetParams(presetId)

  const parseNum = (key: string, fallback: number): number => {
    const raw = sp.get(key)
    if (raw === null || raw === "") return fallback
    const n = Number(raw)
    return Number.isFinite(n) ? n : fallback
  }

  let pillarWeights: PillarWeights = base.pillarWeights
  const pwRaw = sp.get("pw")
  if (pwRaw) {
    const parts = pwRaw.split(",").map((s) => Number(s.trim()))
    if (parts.length === 6 && parts.every((n) => Number.isFinite(n) && n >= 0)) {
      pillarWeights = normalizePillarWeights({
        A: parts[0]!,
        B: parts[1]!,
        C: parts[2]!,
        D: parts[3]!,
        E: parts[4]!,
        F: parts[5]!
      })
    }
  }

  let disabledDrivers: readonly string[] = base.disabledDrivers
  const ddRaw = sp.get("dd")
  if (ddRaw !== null) {
    disabledDrivers = ddRaw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
  }

  let driverWeightOverrides: Record<string, number> = { ...base.driverWeightOverrides }
  const dwRaw = sp.get("dw")
  if (dwRaw) {
    const parsed: Record<string, number> = {}
    for (const entry of dwRaw.split(",")) {
      const idx = entry.lastIndexOf(":")
      if (idx <= 0) continue
      const key = entry.slice(0, idx).trim()
      const val = Number(entry.slice(idx + 1).trim())
      if (key && Number.isFinite(val)) {
        parsed[key] = val
      }
    }
    driverWeightOverrides = parsed
  }

  const rgRaw = sp.get("rg")
  const riskGatesEnabled =
    rgRaw === "0" || rgRaw === "false"
      ? false
      : rgRaw === "1" || rgRaw === "true"
        ? true
        : base.riskGatesEnabled

  return sanitizeCalcParams({
    presetId,
    deltaLookbackDays: parseNum("lb", base.deltaLookbackDays),
    zBaselineDays: parseNum("zb", base.zBaselineDays),
    zClip: parseNum("zc", base.zClip),
    shapleyWindowDays: parseNum("sw", base.shapleyWindowDays),
    shapleyHalfLifeDays: parseNum("hl", base.shapleyHalfLifeDays),
    pillarWeights,
    driverWeightOverrides,
    disabledDrivers,
    verdictBand: parseNum("vb", base.verdictBand),
    riskGatesEnabled
  })
}

export interface SavedCustomPreset {
  readonly id: string
  readonly name: string
  readonly createdAt: string
  readonly params: CalcParams
}

export const SAVED_CUSTOM_PRESETS_STORAGE_KEY = "ark_watch_saved_custom_presets_v1"

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val)
}

export function validateSavedCustomPreset(raw: unknown): SavedCustomPreset | null {
  if (!isPlainRecord(raw)) return null
  const rawId = typeof raw.id === "string" ? raw.id.trim() : ""
  const rawName = typeof raw.name === "string" ? raw.name.trim() : ""
  if (!rawId || !rawName || !isPlainRecord(raw.params)) return null
  const name = rawName.slice(0, 64)
  const rawCreated = typeof raw.createdAt === "string" ? raw.createdAt.trim() : ""
  const parsedDate = rawCreated ? Date.parse(rawCreated) : Number.NaN
  const createdAt = Number.isFinite(parsedDate) ? rawCreated : new Date().toISOString()

  const rp = raw.params
  const presetId: PresetId =
    rp.presetId === "daily_1_5d" ||
    rp.presetId === "swing_20d_default" ||
    rp.presetId === "macro_cycle_60d" ||
    rp.presetId === "custom"
      ? rp.presetId
      : "custom"

  const rawPw = isPlainRecord(rp.pillarWeights) ? rp.pillarWeights : null
  const pillarWeights: PillarWeights | undefined = rawPw
    ? {
        A: typeof rawPw.A === "number" ? rawPw.A : DEFAULT_PILLAR_WEIGHTS.A,
        B: typeof rawPw.B === "number" ? rawPw.B : DEFAULT_PILLAR_WEIGHTS.B,
        C: typeof rawPw.C === "number" ? rawPw.C : DEFAULT_PILLAR_WEIGHTS.C,
        D: typeof rawPw.D === "number" ? rawPw.D : DEFAULT_PILLAR_WEIGHTS.D,
        E: typeof rawPw.E === "number" ? rawPw.E : DEFAULT_PILLAR_WEIGHTS.E,
        F: typeof rawPw.F === "number" ? rawPw.F : DEFAULT_PILLAR_WEIGHTS.F
      }
    : undefined

  const rawOverrides = isPlainRecord(rp.driverWeightOverrides) ? rp.driverWeightOverrides : undefined
  const driverWeightOverrides: Record<string, number> | undefined = rawOverrides
    ? Object.fromEntries(
        Object.entries(rawOverrides).filter(([, v]) => typeof v === "number" && Number.isFinite(v))
      ) as Record<string, number>
    : undefined

  const disabledDrivers = Array.isArray(rp.disabledDrivers)
    ? rp.disabledDrivers.filter((d): d is string => typeof d === "string")
    : undefined

  const params = sanitizeCalcParams({
    presetId,
    deltaLookbackDays: typeof rp.deltaLookbackDays === "number" ? rp.deltaLookbackDays : undefined,
    zBaselineDays: typeof rp.zBaselineDays === "number" ? rp.zBaselineDays : undefined,
    zClip: typeof rp.zClip === "number" ? rp.zClip : undefined,
    shapleyWindowDays: typeof rp.shapleyWindowDays === "number" ? rp.shapleyWindowDays : undefined,
    shapleyHalfLifeDays: typeof rp.shapleyHalfLifeDays === "number" ? rp.shapleyHalfLifeDays : undefined,
    pillarWeights,
    driverWeightOverrides,
    disabledDrivers,
    verdictBand: typeof rp.verdictBand === "number" ? rp.verdictBand : undefined,
    riskGatesEnabled: typeof rp.riskGatesEnabled === "boolean" ? rp.riskGatesEnabled : undefined
  })

  return {
    id: rawId.slice(0, 64),
    name,
    createdAt,
    params
  }
}

function safeParseJsonArray(rawJson: string): unknown[] | null {
  const trimmed = rawJson.trim()
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) return null
  try {
    const parsed: unknown = JSON.parse(trimmed)
    return Array.isArray(parsed) ? parsed : null
  } catch (error) {
    if (error instanceof SyntaxError) return null
    throw error
  }
}

export function parseSavedCustomPresets(
  rawJson: string | null | undefined,
  maxItems = 20
): SavedCustomPreset[] {
  if (!rawJson || typeof rawJson !== "string") return []
  const parsed = safeParseJsonArray(rawJson)
  if (!parsed) return []
  const out: SavedCustomPreset[] = []
  const seen = new Set<string>()
  for (const item of parsed) {
    const valid = validateSavedCustomPreset(item)
    if (!valid || seen.has(valid.id)) continue
    seen.add(valid.id)
    out.push(valid)
    if (out.length >= maxItems) break
  }
  return out
}

export function serializeSavedCustomPresets(
  presets: readonly SavedCustomPreset[],
  maxItems = 20
): string {
  const clean: SavedCustomPreset[] = []
  const seen = new Set<string>()
  for (const item of presets) {
    const valid = validateSavedCustomPreset(item)
    if (!valid || seen.has(valid.id)) continue
    seen.add(valid.id)
    clean.push(valid)
    if (clean.length >= maxItems) break
  }
  return JSON.stringify(clean)
}

export function upsertSavedCustomPreset(
  existing: readonly SavedCustomPreset[],
  preset: SavedCustomPreset,
  maxItems = 20
): SavedCustomPreset[] {
  const valid = validateSavedCustomPreset(preset)
  if (!valid) return [...existing]
  const filtered = existing.filter((p) => p.id !== valid.id)
  return [valid, ...filtered].slice(0, Math.max(1, maxItems))
}

export function removeSavedCustomPreset(
  existing: readonly SavedCustomPreset[],
  id: string
): SavedCustomPreset[] {
  const cleanId = id.trim()
  return existing.filter((p) => p.id !== cleanId)
}
