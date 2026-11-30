import type { tradeJournals } from "@phark/db"
import type { JournalAnalyticsSummary } from "@phark/shared"
import { formatWibDate } from "./utils"

function sanitizeCsvCell(value: string): string {
  const cleaned = value.replace(/\r?\n/g, " ")
  const neutralized = /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned
  if (neutralized.includes(",") || neutralized.includes('"')) {
    return `"${neutralized.replaceAll('"', '""')}"`
  }
  return neutralized
}

export function buildTradesCsv(trades: (typeof tradeJournals.$inferSelect)[]): Uint8Array {
  const header = [
    "Date (WIB)",
    "Asset",
    "Symbol",
    "Direction",
    "Status",
    "R-Multiple",
    "Net PnL (USD)",
    "Session",
    "Confluence",
    "Notes",
    "Review Status"
  ]

  const rows = trades.map((t) => {
    const status =
      t.rMultiple === null && t.netPnl === null
        ? "OPEN"
        : (t.rMultiple ?? t.netPnl ?? 0) > 0
          ? "WIN"
          : (t.rMultiple ?? t.netPnl ?? 0) < 0
            ? "LOSS"
            : "BE"
    const sessionTag = t.setupTags.find((tag) =>
      ["asia", "london", "ny am", "ny pm"].includes(tag.toLowerCase())
    )
    const cells = [
      formatWibDate(t.openedAt),
      t.assetClass,
      t.symbol,
      t.direction.toUpperCase(),
      status,
      t.rMultiple !== null ? String(t.rMultiple) : "",
      t.netPnl !== null ? String(t.netPnl) : "",
      sessionTag ?? "",
      t.metadata?.confluence ?? "",
      t.notes ?? "",
      t.reviewStatus
    ]
    return cells.map((c) => sanitizeCsvCell(c)).join(",")
  })

  const csv = [header.join(","), ...rows].join("\r\n")
  return new TextEncoder().encode("\uFEFF" + csv)
}

function pdfEscape(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, " ")
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)")
}

export function buildTradesPdf(
  handle: string,
  periodLabel: string,
  trades: (typeof tradeJournals.$inferSelect)[],
  stats: JournalAnalyticsSummary
): Uint8Array {
  const lines: string[] = [
    `PHARK TRADING JOURNAL EXPORT - ${periodLabel.toUpperCase()}`,
    `Trader: ${handle} | Generated: ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`,
    "--------------------------------------------------------------------------------",
    `Total Trades: ${stats.totalTrades} (Closed: ${stats.closedTrades}) | W/L/BE: ${stats.wins}/${stats.losses}/${stats.breakeven}`,
    `Win Rate: ${stats.winrate}% | Total R: ${stats.totalR >= 0 ? "+" : ""}${stats.totalR}R | Avg R: ${stats.averageR}R | Net PnL: $${stats.netPnl}`,
    "--------------------------------------------------------------------------------",
    "DATE       | SYMBOL     | DIR   | STAT | R-MULT  | PNL($)    | CONFLUENCE",
    "--------------------------------------------------------------------------------"
  ]

  for (const t of trades.slice(0, 180)) {
    const dateStr = t.openedAt.toISOString().slice(0, 10)
    const sym = t.symbol.slice(0, 10).padEnd(10, " ")
    const dir = t.direction.toUpperCase().padEnd(5, " ")
    const isClosed = t.rMultiple !== null || t.netPnl !== null
    const score = t.rMultiple !== null ? t.rMultiple : (t.netPnl ?? 0)
    const stat = (!isClosed ? "OPEN" : score > 0 ? "WIN" : score < 0 ? "LOSS" : "BE").padEnd(4, " ")
    const rStr = (t.rMultiple !== null ? `${t.rMultiple >= 0 ? "+" : ""}${t.rMultiple}R` : "-").padEnd(7, " ")
    const pnlStr = (t.netPnl !== null ? `${t.netPnl >= 0 ? "+" : ""}${t.netPnl}` : "-").padEnd(9, " ")
    const conf = (t.metadata?.confluence ?? t.notes ?? "").slice(0, 32)
    lines.push(`${dateStr} | ${sym} | ${dir} | ${stat} | ${rStr} | ${pnlStr} | ${conf}`)
  }

  const linesPerPage = 48
  const pages: string[][] = []
  for (let i = 0; i < lines.length; i += linesPerPage) {
    pages.push(lines.slice(i, i + linesPerPage))
  }
  if (pages.length === 0) pages.push(["No trades available."])

  const objects: string[] = []
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")

  const pageObjNums: number[] = []
  const firstPageObj = 4
  for (let i = 0; i < pages.length; i++) {
    pageObjNums.push(firstPageObj + i * 2)
  }

  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pages.length} >>\nendobj\n`
  )
  objects.push(
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n"
  )

  for (let i = 0; i < pages.length; i++) {
    const pageObj = firstPageObj + i * 2
    const contentObj = pageObj + 1
    const cmds = ["BT", "/F1 9 Tf", "40 780 Td", "14 TL"]
    for (const line of pages[i]) {
      cmds.push(`(${pdfEscape(line)}) Tj T*`)
    }
    cmds.push("ET")
    const stream = cmds.join("\n")
    objects.push(
      `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 820] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`
    )
    objects.push(
      `${contentObj} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    )
  }

  let pdf = "%PDF-1.4\n"
  const offsets: number[] = [0]
  for (const obj of objects) {
    offsets.push(pdf.length)
    pdf += obj
  }
  const xrefPos = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`
  return new TextEncoder().encode(pdf)
}
