import type { SeriesMap, SeriesPoint } from "./watchCalcEngine"
import { meanOf, roundTo, stdOf } from "./watchQuantMatrix"
import {
  FormulaParser,
  inspectAndValidateAst,
  MAX_FORMULA_WINDOW_SIZE,
  tokenizeFormula,
  type DslAst,
  type FormulaDslResult
} from "./watchQuantFormulaParser"

type EvalValue =
  | { readonly kind: "scalar"; readonly value: number }
  | { readonly kind: "series"; readonly points: readonly SeriesPoint[] }

function alignTwoSeriesCausal(
  left: readonly SeriesPoint[],
  right: readonly SeriesPoint[]
): readonly { readonly ts: string; readonly a: number; readonly b: number }[] {
  if (left.length === 0 || right.length === 0) return []
  const lSorted = [...left].sort((x, y) => x[0].localeCompare(y[0]))
  const rSorted = [...right].sort((x, y) => x[0].localeCompare(y[0]))
  const startDate =
    lSorted[0]![0].slice(0, 10) > rSorted[0]![0].slice(0, 10)
      ? lSorted[0]![0].slice(0, 10)
      : rSorted[0]![0].slice(0, 10)

  const dates = Array.from(
    new Set([
      ...lSorted.map((p) => p[0].slice(0, 10)),
      ...rSorted.map((p) => p[0].slice(0, 10))
    ])
  )
    .filter((d) => d >= startDate)
    .sort()

  let li = 0
  let ri = 0
  let lv: number | null = null
  let rv: number | null = null
  const out: { readonly ts: string; readonly a: number; readonly b: number }[] = []

  for (const d of dates) {
    while (li < lSorted.length && lSorted[li]![0].slice(0, 10) <= d) {
      lv = lSorted[li]![1]
      li += 1
    }
    while (ri < rSorted.length && rSorted[ri]![0].slice(0, 10) <= d) {
      rv = rSorted[ri]![1]
      ri += 1
    }
    if (lv !== null && rv !== null && Number.isFinite(lv) && Number.isFinite(rv)) {
      out.push({ ts: d, a: lv, b: rv })
    }
  }
  return out
}

function applyBinOp(op: "+" | "-" | "*" | "/", a: number, b: number): number | null {
  if (op === "+") return a + b
  if (op === "-") return a - b
  if (op === "*") return a * b
  if (Math.abs(b) <= 1e-12) return null
  return a / b
}

function expectWindowArg(arg: EvalValue, fnName: string): number {
  if (arg.kind !== "scalar" || !Number.isFinite(arg.value)) {
    throw new Error(`Function '${fnName}' requires a numeric window argument`)
  }
  const w = Math.floor(arg.value)
  if (w < 2 || w > MAX_FORMULA_WINDOW_SIZE) {
    throw new Error(
      `Function '${fnName}' window must be between 2 and ${MAX_FORMULA_WINDOW_SIZE}`
    )
  }
  return w
}

function expectSeriesArg(arg: EvalValue, fnName: string): readonly SeriesPoint[] {
  if (arg.kind !== "series") {
    throw new Error(`Function '${fnName}' requires a time-series argument`)
  }
  return arg.points
}

function computeRollingZscoreLinear(s: readonly SeriesPoint[], w: number): SeriesPoint[] {
  const n = s.length
  if (n < w) return []
  const out: SeriesPoint[] = []
  const recenterEvery = Math.max(w, 256)
  let ref = s[0]![1]
  let sum = 0
  let sumSq = 0

  const rebuild = (endIdx: number): void => {
    const startIdx = endIdx - w + 1
    ref = s[startIdx]![1]
    sum = 0
    sumSq = 0
    for (let k = startIdx; k <= endIdx; k += 1) {
      const u = s[k]![1] - ref
      sum += u
      sumSq += u * u
    }
  }

  for (let i = 0; i < w - 1; i += 1) {
    const u = s[i]![1] - ref
    sum += u
    sumSq += u * u
  }

  for (let i = w - 1; i < n; i += 1) {
    if (i > w - 1 && (i - (w - 1)) % recenterEvery === 0) {
      rebuild(i)
    } else {
      const uIn = s[i]![1] - ref
      sum += uIn
      sumSq += uIn * uIn
      if (i >= w) {
        const uOut = s[i - w]![1] - ref
        sum -= uOut
        sumSq -= uOut * uOut
      }
    }
    const meanShift = sum / w
    const variance = Math.max(0, (sumSq - (sum * sum) / w) / (w - 1))
    const sd = Math.sqrt(variance)
    if (sd > 1e-12) {
      const currShift = s[i]![1] - ref
      const z = (currShift - meanShift) / sd
      if (Number.isFinite(z)) {
        out.push([s[i]![0], z] as const)
      }
    }
  }

  return out
}

function computeRollingCorrLinear(
  aligned: readonly { readonly ts: string; readonly a: number; readonly b: number }[],
  w: number
): SeriesPoint[] {
  const n = aligned.length
  if (n < w || w < 3) return []
  const out: SeriesPoint[] = []
  const recenterEvery = Math.max(w, 256)
  let refX = aligned[0]!.a
  let refY = aligned[0]!.b
  let sumX = 0
  let sumY = 0
  let sumX2 = 0
  let sumY2 = 0
  let sumXY = 0

  const rebuild = (endIdx: number): void => {
    const startIdx = endIdx - w + 1
    refX = aligned[startIdx]!.a
    refY = aligned[startIdx]!.b
    sumX = 0
    sumY = 0
    sumX2 = 0
    sumY2 = 0
    sumXY = 0
    for (let k = startIdx; k <= endIdx; k += 1) {
      const ux = aligned[k]!.a - refX
      const uy = aligned[k]!.b - refY
      sumX += ux
      sumY += uy
      sumX2 += ux * ux
      sumY2 += uy * uy
      sumXY += ux * uy
    }
  }

  for (let i = 0; i < w - 1; i += 1) {
    const ux = aligned[i]!.a - refX
    const uy = aligned[i]!.b - refY
    sumX += ux
    sumY += uy
    sumX2 += ux * ux
    sumY2 += uy * uy
    sumXY += ux * uy
  }

  for (let i = w - 1; i < n; i += 1) {
    if (i > w - 1 && (i - (w - 1)) % recenterEvery === 0) {
      rebuild(i)
    } else {
      const uxIn = aligned[i]!.a - refX
      const uyIn = aligned[i]!.b - refY
      sumX += uxIn
      sumY += uyIn
      sumX2 += uxIn * uxIn
      sumY2 += uyIn * uyIn
      sumXY += uxIn * uyIn
      if (i >= w) {
        const uxOut = aligned[i - w]!.a - refX
        const uyOut = aligned[i - w]!.b - refY
        sumX -= uxOut
        sumY -= uyOut
        sumX2 -= uxOut * uxOut
        sumY2 -= uyOut * uyOut
        sumXY -= uxOut * uyOut
      }
    }

    const num = sumXY - (sumX * sumY) / w
    const va = sumX2 - (sumX * sumX) / w
    const vb = sumY2 - (sumY * sumY) / w
    if (va > 1e-18 && vb > 1e-18) {
      const r = num / Math.sqrt(va * vb)
      if (Number.isFinite(r)) {
        out.push([aligned[i]!.ts, Math.max(-1, Math.min(1, r))] as const)
      }
    }
  }

  return out
}

function evalAstNode(node: DslAst, seriesMap: SeriesMap): EvalValue {
  if (node.kind === "number") {
    return { kind: "scalar", value: node.value }
  }
  if (node.kind === "series") {
    const pts = seriesMap[node.id] ?? seriesMap[node.id.toUpperCase()]
    if (!pts) {
      throw new Error(`Series '${node.id}' not found`)
    }
    const clean = [...pts]
      .filter((p) => Number.isFinite(p[1]))
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([ts, v]) => [ts.slice(0, 10), v] as const)
    return { kind: "series", points: clean }
  }
  if (node.kind === "unary") {
    const val = evalAstNode(node.operand, seriesMap)
    const sign = node.op === "-" ? -1 : 1
    if (val.kind === "scalar") {
      return { kind: "scalar", value: sign * val.value }
    }
    return {
      kind: "series",
      points: val.points.map(([ts, v]) => [ts, sign * v] as const)
    }
  }
  if (node.kind === "binary") {
    const left = evalAstNode(node.left, seriesMap)
    const right = evalAstNode(node.right, seriesMap)
    if (left.kind === "scalar" && right.kind === "scalar") {
      const r = applyBinOp(node.op, left.value, right.value)
      if (r === null) throw new Error("Division by zero in scalar expression")
      return { kind: "scalar", value: r }
    }
    if (left.kind === "series" && right.kind === "scalar") {
      const out: SeriesPoint[] = []
      for (const [ts, v] of left.points) {
        const r = applyBinOp(node.op, v, right.value)
        if (r !== null && Number.isFinite(r)) out.push([ts, r] as const)
      }
      return { kind: "series", points: out }
    }
    if (left.kind === "scalar" && right.kind === "series") {
      const out: SeriesPoint[] = []
      for (const [ts, v] of right.points) {
        const r = applyBinOp(node.op, left.value, v)
        if (r !== null && Number.isFinite(r)) out.push([ts, r] as const)
      }
      return { kind: "series", points: out }
    }
    const aligned = alignTwoSeriesCausal(
      (left as { readonly kind: "series"; readonly points: readonly SeriesPoint[] }).points,
      (right as { readonly kind: "series"; readonly points: readonly SeriesPoint[] }).points
    )
    const out: SeriesPoint[] = []
    for (const row of aligned) {
      const r = applyBinOp(node.op, row.a, row.b)
      if (r !== null && Number.isFinite(r)) out.push([row.ts, r] as const)
    }
    return { kind: "series", points: out }
  }

  const fn = node.name
  if (fn === "corr") {
    if (node.args.length !== 3) {
      throw new Error("Function 'corr(x, y, w)' requires exactly 3 arguments")
    }
    const sx = expectSeriesArg(evalAstNode(node.args[0]!, seriesMap), fn)
    const sy = expectSeriesArg(evalAstNode(node.args[1]!, seriesMap), fn)
    const w = expectWindowArg(evalAstNode(node.args[2]!, seriesMap), fn)
    const aligned = alignTwoSeriesCausal(sx, sy)
    return { kind: "series", points: computeRollingCorrLinear(aligned, w) }
  }

  if (node.args.length !== 2) {
    throw new Error(`Function '${fn}(x, w)' requires exactly 2 arguments`)
  }
  const s = expectSeriesArg(evalAstNode(node.args[0]!, seriesMap), fn)
  const w = expectWindowArg(evalAstNode(node.args[1]!, seriesMap), fn)
  const out: SeriesPoint[] = []

  if (fn === "ma") {
    let sum = 0
    for (let i = 0; i < s.length; i += 1) {
      sum += s[i]![1]
      if (i >= w) sum -= s[i - w]![1]
      if (i >= w - 1) out.push([s[i]![0], sum / w] as const)
    }
    return { kind: "series", points: out }
  }

  if (fn === "diff") {
    for (let i = w; i < s.length; i += 1) {
      out.push([s[i]![0], s[i]![1] - s[i - w]![1]] as const)
    }
    return { kind: "series", points: out }
  }

  if (fn === "roc") {
    for (let i = w; i < s.length; i += 1) {
      const prev = s[i - w]![1]
      if (Math.abs(prev) <= 1e-12) continue
      out.push([s[i]![0], ((s[i]![1] - prev) / Math.abs(prev)) * 100] as const)
    }
    return { kind: "series", points: out }
  }

  if (fn === "zscore") {
    return { kind: "series", points: computeRollingZscoreLinear(s, w) }
  }

  if (fn === "pctrank") {
    for (let i = w - 1; i < s.length; i += 1) {
      const curr = s[i]![1]
      let lessOrEq = 0
      for (let k = i - w + 1; k <= i; k += 1) {
        if (s[k]![1] <= curr) lessOrEq += 1
      }
      out.push([s[i]![0], (lessOrEq / w) * 100] as const)
    }
    return { kind: "series", points: out }
  }

  throw new Error(`Unsupported transform function '${fn}'`)
}

export function evaluateFormulaDsl(expr: string, seriesMap: SeriesMap): FormulaDslResult {
  const trimmed = expr.trim()
  const tokens = tokenizeFormula(trimmed)
  const ast = new FormulaParser(tokens).parse()
  const referenced = inspectAndValidateAst(ast)

  const evaluated = evalAstNode(ast, seriesMap)
  let points: SeriesPoint[] = []
  if (evaluated.kind === "series") {
    points = evaluated.points.map(([ts, v]) => [ts, roundTo(v, 6)] as const)
  } else {
    const anySeries = Object.values(seriesMap).find((pts) => pts.length > 0)
    if (anySeries) {
      points = anySeries.map(([ts]) => [ts.slice(0, 10), roundTo(evaluated.value, 6)] as const)
    }
  }

  const values = points.map((p) => p[1])
  const count = values.length
  const latestPoint = count > 0 ? points[count - 1]! : null
  let minVal: number | null = null
  let maxVal: number | null = null
  for (let i = 0; i < count; i += 1) {
    const v = values[i]!
    if (minVal === null || v < minVal) minVal = v
    if (maxVal === null || v > maxVal) maxVal = v
  }
  const meanVal = count > 0 ? meanOf(values) : null
  const stdVal = count >= 2 ? stdOf(values, true) : null
  const latestZ =
    latestPoint && meanVal !== null && stdVal !== null && stdVal > 1e-12
      ? roundTo((latestPoint[1] - meanVal) / stdVal, 3)
      : null

  return {
    expression: trimmed,
    referencedSeries: Array.from(referenced),
    points,
    latest: latestPoint ? { ts: latestPoint[0], value: latestPoint[1] } : null,
    stats: {
      count,
      min: minVal !== null ? roundTo(minVal, 4) : null,
      max: maxVal !== null ? roundTo(maxVal, 4) : null,
      mean: meanVal !== null ? roundTo(meanVal, 4) : null,
      std: stdVal !== null ? roundTo(stdVal, 4) : null,
      latestZ
    }
  }
}
