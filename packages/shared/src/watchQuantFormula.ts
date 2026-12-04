import type { SeriesMap, SeriesPoint } from "./watchCalcEngine"
import { meanOf, roundTo, stdOf } from "./watchQuantMatrix"

export const MAX_FORMULA_AST_NODES = 40
export const MAX_FORMULA_WINDOW_CALLS = 6
export const MAX_FORMULA_WINDOW_SIZE = 504

export interface FormulaDslResult {
  readonly expression: string
  readonly referencedSeries: readonly string[]
  readonly points: readonly SeriesPoint[]
  readonly latest: { readonly ts: string; readonly value: number } | null
  readonly stats: {
    readonly count: number
    readonly min: number | null
    readonly max: number | null
    readonly mean: number | null
    readonly std: number | null
    readonly latestZ: number | null
  }
}

type TokenType = "NUMBER" | "IDENT" | "OP" | "LPAREN" | "RPAREN" | "COMMA" | "EOF"

interface Token {
  readonly type: TokenType
  readonly value: string
  readonly pos: number
}

const DSL_FUNCTIONS = new Set(["zscore", "roc", "diff", "ma", "pctrank", "corr"])

function tokenizeFormula(expr: string): Token[] {
  if (expr.length === 0 || expr.length > 500) {
    throw new Error("Formula expression must be between 1 and 500 characters")
  }
  const tokens: Token[] = []
  let i = 0
  while (i < expr.length) {
    const ch = expr[i]!
    if (/\s/.test(ch)) {
      i += 1
      continue
    }
    if (ch === "+" || ch === "-" || ch === "*" || ch === "/") {
      tokens.push({ type: "OP", value: ch, pos: i })
      i += 1
      continue
    }
    if (ch === "(") {
      tokens.push({ type: "LPAREN", value: ch, pos: i })
      i += 1
      continue
    }
    if (ch === ")") {
      tokens.push({ type: "RPAREN", value: ch, pos: i })
      i += 1
      continue
    }
    if (ch === ",") {
      tokens.push({ type: "COMMA", value: ch, pos: i })
      i += 1
      continue
    }
    if (/[0-9.]/.test(ch)) {
      const start = i
      let seenDot = false
      while (i < expr.length && /[0-9.]/.test(expr[i]!)) {
        if (expr[i] === ".") {
          if (seenDot) throw new Error(`Invalid number near position ${i}`)
          seenDot = true
        }
        i += 1
      }
      const raw = expr.slice(start, i)
      if (raw === "." || !Number.isFinite(Number(raw))) {
        throw new Error(`Invalid numeric literal '${raw}' at position ${start}`)
      }
      tokens.push({ type: "NUMBER", value: raw, pos: start })
      continue
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i
      while (i < expr.length && /[A-Za-z0-9_.:]/.test(expr[i]!)) {
        i += 1
      }
      tokens.push({ type: "IDENT", value: expr.slice(start, i), pos: start })
      continue
    }
    throw new Error(`Unexpected character '${ch}' at position ${i}`)
  }
  tokens.push({ type: "EOF", value: "", pos: expr.length })
  return tokens
}

type DslAst =
  | { readonly kind: "number"; readonly value: number }
  | { readonly kind: "series"; readonly id: string }
  | { readonly kind: "unary"; readonly op: "+" | "-"; readonly operand: DslAst }
  | { readonly kind: "binary"; readonly op: "+" | "-" | "*" | "/"; readonly left: DslAst; readonly right: DslAst }
  | { readonly kind: "call"; readonly name: string; readonly args: readonly DslAst[] }

class FormulaParser {
  private idx = 0
  private depth = 0
  private readonly tokens: readonly Token[]

  constructor(tokens: readonly Token[]) {
    this.tokens = tokens
  }

  private peek(): Token {
    return this.tokens[this.idx] ?? { type: "EOF", value: "", pos: -1 }
  }

  private consume(): Token {
    const tok = this.peek()
    this.idx += 1
    return tok
  }

  parse(): DslAst {
    const node = this.parseExpr()
    const next = this.peek()
    if (next.type !== "EOF") {
      throw new Error(`Unexpected token '${next.value}' at position ${next.pos}`)
    }
    return node
  }

  private parseExpr(): DslAst {
    let left = this.parseTerm()
    while (this.peek().type === "OP" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.consume().value as "+" | "-"
      const right = this.parseTerm()
      left = { kind: "binary", op, left, right }
    }
    return left
  }

  private parseTerm(): DslAst {
    let left = this.parseUnary()
    while (this.peek().type === "OP" && (this.peek().value === "*" || this.peek().value === "/")) {
      const op = this.consume().value as "*" | "/"
      const right = this.parseUnary()
      left = { kind: "binary", op, left, right }
    }
    return left
  }

  private parseUnary(): DslAst {
    if (this.peek().type === "OP" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.consume().value as "+" | "-"
      return { kind: "unary", op, operand: this.parseUnary() }
    }
    return this.parsePrimary()
  }

  private parsePrimary(): DslAst {
    this.depth += 1
    if (this.depth > 32) {
      throw new Error("Formula nesting depth limit exceeded")
    }
    try {
      const tok = this.peek()
      if (tok.type === "NUMBER") {
        this.consume()
        return { kind: "number", value: Number(tok.value) }
      }
      if (tok.type === "LPAREN") {
        this.consume()
        const inner = this.parseExpr()
        const close = this.consume()
        if (close.type !== "RPAREN") {
          throw new Error(`Expected ')' at position ${close.pos}`)
        }
        return inner
      }
      if (tok.type === "IDENT") {
        this.consume()
        if (this.peek().type === "LPAREN") {
          const fnName = tok.value.toLowerCase()
          if (!DSL_FUNCTIONS.has(fnName)) {
            throw new Error(`Unsupported transform function '${tok.value}'`)
          }
          this.consume()
          const args: DslAst[] = []
          if (this.peek().type !== "RPAREN") {
            args.push(this.parseExpr())
            while (this.peek().type === "COMMA") {
              this.consume()
              args.push(this.parseExpr())
            }
          }
          const close = this.consume()
          if (close.type !== "RPAREN") {
            throw new Error(`Expected ')' after arguments of '${tok.value}'`)
          }
          return { kind: "call", name: fnName, args }
        }
        return { kind: "series", id: tok.value }
      }
      throw new Error(`Unexpected token '${tok.value || "EOF"}' at position ${tok.pos}`)
    } finally {
      this.depth -= 1
    }
  }
}

function inspectAndValidateAst(ast: DslAst): Set<string> {
  const seriesIds = new Set<string>()
  let nodeCount = 0
  let windowCalls = 0

  const visit = (node: DslAst): void => {
    nodeCount += 1
    if (nodeCount > MAX_FORMULA_AST_NODES) {
      throw new Error(`Formula exceeds maximum complexity of ${MAX_FORMULA_AST_NODES} AST nodes`)
    }
    if (node.kind === "series") {
      seriesIds.add(node.id)
    } else if (node.kind === "unary") {
      visit(node.operand)
    } else if (node.kind === "binary") {
      visit(node.left)
      visit(node.right)
    } else if (node.kind === "call") {
      windowCalls += 1
      if (windowCalls > MAX_FORMULA_WINDOW_CALLS) {
        throw new Error(
          `Formula exceeds maximum of ${MAX_FORMULA_WINDOW_CALLS} window function calls`
        )
      }
      for (const arg of node.args) visit(arg)
    }
  }

  visit(ast)
  return seriesIds
}

export function extractFormulaSeriesIds(expr: string): string[] {
  const tokens = tokenizeFormula(expr.trim())
  const ast = new FormulaParser(tokens).parse()
  const ids = inspectAndValidateAst(ast)
  return Array.from(ids)
}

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
