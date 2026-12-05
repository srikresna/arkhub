import type { AssetClass, TradeDirection } from "@phark/shared"
import { detectAssetClass, escapeHtml, normalizeSymbol, truncateText } from "./utils"
import type { TradeOutcomeChoice } from "./types"

export interface ParsedJournalEntry {
  assetClass: AssetClass
  symbol: string
  direction: TradeDirection
  outcome: TradeOutcomeChoice
  rMultiple: number | null
  netPnl: number | null
  session: string | null
  confluence: string | null
  notes: string | null
  bias: string | null
}

export interface JournalParseResult {
  entry?: ParsedJournalEntry
  error?: string
}

const FIELD_REGEX =
  /^(pair|symbol|asset|asset\s*type|type|direction|rr|result|pnl|session|killzone|confluence|setup|bias|notes?)\s*[:=]\s*(.+)$/i
const RR_NUMERIC_REGEX = /^([+-]?\d+(?:\.\d+)?)\s*r?$/i
const RR_STATUS_REGEX = /^(WIN|LOSS|BE|OPEN)\s*([+-]?\d+(?:\.\d+)?)?\s*(rr|r)?$/i

export function isHashtagJournal(text: string): boolean {
  return /^#journal\b/i.test(text.trim())
}

function parseAssetOverride(val: string): AssetClass | null {
  const s = val.trim().toLowerCase()
  if (s === "forex" || s === "fx") return "forex"
  if (s === "gold" || s === "commodities" || s === "commodity" || s === "metals") {
    return "commodities"
  }
  if (s === "indices" || s === "index" || s === "futures") return "indices"
  if (s === "crypto" || s === "btc") return "crypto"
  return null
}

function parseSessionLabel(val: string): string {
  const s = val.trim().toLowerCase()
  if (s === "asia" || s === "asian") return "Asia"
  if (s === "london" || s === "lo") return "London"
  if (s === "ny am" || s === "nyam" || s === "am" || s === "ny_am") return "NY AM"
  if (s === "ny pm" || s === "nypm" || s === "pm" || s === "ny_pm") return "NY PM"
  return truncateText(val.trim(), 48)
}

export function parseHashtagJournal(text: string): JournalParseResult {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length === 0 || !isHashtagJournal(lines[0])) {
    return { error: "Pesan harus diawali dengan <code>#journal</code>." }
  }

  let symbol = ""
  let assetOverride: AssetClass | null = null
  let direction: TradeDirection | null = null
  let outcome: TradeOutcomeChoice = "OPEN"
  let rMultiple: number | null = null
  let netPnl: number | null = null
  let session: string | null = null
  let confluence: string | null = null
  let notes: string | null = null
  let bias: string | null = null
  let invalidRR = ""
  let invalidPnl = ""

  for (const rawLine of lines.slice(1)) {
    const line = rawLine.trim()
    if (!line) continue
    const match = FIELD_REGEX.exec(line)
    if (!match) continue
    const key = match[1].toLowerCase().replace(/\s+/g, "")
    const val = match[2].trim()

    if (key === "pair" || key === "symbol") {
      symbol = normalizeSymbol(val)
    } else if (key === "asset" || key === "assettype") {
      assetOverride = parseAssetOverride(val)
    } else if (key === "type" || key === "direction") {
      const upper = val.toUpperCase()
      if (upper === "BUY" || upper === "LONG") direction = "long"
      else if (upper === "SELL" || upper === "SHORT") direction = "short"
    } else if (key === "rr" || key === "result") {
      const numMatch = RR_NUMERIC_REGEX.exec(val)
      const statusMatch = RR_STATUS_REGEX.exec(val)
      if (numMatch) {
        const parsed = Number(numMatch[1])
        if (!Number.isFinite(parsed)) {
          invalidRR = val
        } else {
          rMultiple = parsed
          outcome = parsed > 0 ? "WIN" : parsed < 0 ? "LOSS" : "BE"
        }
      } else if (statusMatch) {
        const status = statusMatch[1].toUpperCase() as TradeOutcomeChoice
        const amount = statusMatch[2] ? Math.abs(Number(statusMatch[2])) : null
        if (amount !== null && !Number.isFinite(amount)) {
          invalidRR = val
        } else {
          outcome = status
          if (status === "WIN") rMultiple = amount ?? 1
          else if (status === "LOSS") rMultiple = amount !== null ? -amount : -1
          else if (status === "BE") rMultiple = 0
          else rMultiple = null
        }
      } else {
        invalidRR = val
      }
    } else if (key === "pnl") {
      const cleaned = val.replace(/[$,\s]/g, "")
      const parsed = Number(cleaned)
      if (!cleaned || !Number.isFinite(parsed)) {
        invalidPnl = val
      } else {
        netPnl = parsed
      }
    } else if (key === "session" || key === "killzone") {
      session = parseSessionLabel(val)
    } else if (key === "confluence" || key === "setup") {
      confluence = truncateText(val, 1500)
    } else if (key === "bias") {
      bias = truncateText(val, 240)
    } else if (key === "note" || key === "notes") {
      notes = truncateText(val, 1500)
    }
  }

  const missing: string[] = []
  if (!symbol) missing.push("Pair/Symbol")
  if (!direction) missing.push("Type/Direction (BUY/SELL atau LONG/SHORT)")

  if (missing.length > 0) {
    return {
      error: [
        `Field wajib belum diisi: <b>${missing.join(", ")}</b>`,
        "",
        "Contoh format:",
        "<pre>#journal\nPair: NQ1!\nType: LONG\nRR: +2.5\nPnL: 500\nSession: NY AM\nConfluence: Silver Bullet FVG + SMT</pre>"
      ].join("\n")
    }
  }

  if (invalidRR) {
    return {
      error: `Format RR tidak valid: <code>${escapeHtml(invalidRR)}</code>\nGunakan angka (+2, -1, 0) atau WIN 2R / LOSS 1R / BE / OPEN.`
    }
  }

  if (invalidPnl) {
    return {
      error: `Format PnL tidak valid: <code>${escapeHtml(invalidPnl)}</code>\nContoh: <code>PnL: 450</code> atau <code>PnL: -150</code>.`
    }
  }

  return {
    entry: {
      assetClass: assetOverride ?? detectAssetClass(symbol),
      symbol,
      direction: direction!,
      outcome,
      rMultiple,
      netPnl,
      session,
      confluence,
      notes,
      bias
    }
  }
}
