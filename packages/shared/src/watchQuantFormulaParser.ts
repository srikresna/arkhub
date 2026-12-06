import type { SeriesPoint } from "./watchCalcEngine"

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

export type TokenType = "NUMBER" | "IDENT" | "OP" | "LPAREN" | "RPAREN" | "COMMA" | "EOF"

export interface Token {
  readonly type: TokenType
  readonly value: string
  readonly pos: number
}

const DSL_FUNCTIONS = new Set(["zscore", "roc", "diff", "ma", "pctrank", "corr"])

export function tokenizeFormula(expr: string): Token[] {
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
      let seenColon = false
      while (i < expr.length) {
        const cur = expr[i]!
        if (/[A-Za-z0-9_.]/.test(cur)) {
          i += 1
          continue
        }
        if (cur === ":") {
          seenColon = true
          i += 1
          continue
        }
        if (cur === "-" && seenColon && i + 1 < expr.length && /[A-Za-z0-9_]/.test(expr[i + 1]!)) {
          let j = i + 1
          while (j < expr.length && /[A-Za-z0-9_.]/.test(expr[j]!)) {
            j += 1
          }
          const segment = expr.slice(i + 1, j)
          const nextAfter = j < expr.length ? expr[j]! : ""
          const isNumericLiteral = /^[0-9]+(?:\.[0-9]+)?$/.test(segment)
          if (nextAfter !== ":" && nextAfter !== "(" && !isNumericLiteral) {
            i = j
            continue
          }
        }
        break
      }
      tokens.push({ type: "IDENT", value: expr.slice(start, i), pos: start })
      continue
    }
    throw new Error(`Unexpected character '${ch}' at position ${i}`)
  }
  tokens.push({ type: "EOF", value: "", pos: expr.length })
  return tokens
}

export type DslAst =
  | { readonly kind: "number"; readonly value: number }
  | { readonly kind: "series"; readonly id: string }
  | { readonly kind: "unary"; readonly op: "+" | "-"; readonly operand: DslAst }
  | { readonly kind: "binary"; readonly op: "+" | "-" | "*" | "/"; readonly left: DslAst; readonly right: DslAst }
  | { readonly kind: "call"; readonly name: string; readonly args: readonly DslAst[] }

export class FormulaParser {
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

export function inspectAndValidateAst(ast: DslAst): Set<string> {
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
