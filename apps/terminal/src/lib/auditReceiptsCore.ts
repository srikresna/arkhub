export type AuditLedgerKind = "walkforward" | "events" | "divergence" | "xccy"

export interface CalculationReceiptParam {
  readonly label: string
  readonly value: string
}

export interface CalculationReceiptStep {
  readonly label: string
  readonly seriesId?: string
  readonly rawValue: string
  readonly transformed?: string
  readonly weight?: string
  readonly contribution: string
  readonly asOf?: string
}

export interface CalculationReceiptData {
  readonly id: string
  readonly title: string
  readonly subtitle: string
  readonly headlineValue: string
  readonly asOf: string
  readonly formula: string
  readonly params: readonly CalculationReceiptParam[]
  readonly steps: readonly CalculationReceiptStep[]
  readonly notes?: readonly string[]
  readonly ledgerKind?: AuditLedgerKind
  readonly ledgerSymbol?: string
  readonly ledgerEventType?: string
  readonly exportSeriesIds?: readonly string[]
  readonly pythonSnippet?: string
}

export function fmtNum(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—"
  const zeroed = Math.abs(v) < 0.00005 ? 0 : v
  const clean = Math.abs(Number(zeroed.toFixed(digits))) === 0 ? 0 : zeroed
  return `${clean.toFixed(digits)}${suffix}`
}

export function fmtSignedNum(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—"
  const zeroed = Math.abs(v) < 0.00005 ? 0 : v
  const clean = Math.abs(Number(zeroed.toFixed(digits))) === 0 ? 0 : zeroed
  return `${clean > 0 ? "+" : ""}${clean.toFixed(digits)}${suffix}`
}

export function csvEscapeCell(val: string | number | null | undefined): string {
  const str = val === null || val === undefined ? "" : String(val)
  if (/[",\r\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`
  return str
}

export function rowsToCsv(
  headers: readonly string[],
  rows: readonly (readonly (string | number | null | undefined)[])[]
): string {
  const lines = [headers.map(csvEscapeCell).join(",")]
  for (const row of rows) {
    lines.push(row.map(csvEscapeCell).join(","))
  }
  return `${lines.join("\n")}\n`
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  if (typeof document === "undefined" || typeof URL === "undefined") return
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function buildAuditLedgerUrl(
  kind: AuditLedgerKind,
  format: "csv" | "jsonl" | "json" = "csv",
  opts?: { readonly symbol?: string; readonly eventType?: string }
): string {
  const sp = new URLSearchParams()
  sp.set("kind", kind)
  sp.set("format", format)
  if (opts?.symbol) sp.set("symbol", opts.symbol)
  if (opts?.eventType) sp.set("eventType", opts.eventType)
  return `/api/watch/quant/ledger?${sp.toString()}`
}

export function receiptToCsv(receipt: CalculationReceiptData): string {
  const headers = [
    "receipt_id",
    "label",
    "series_id",
    "raw_value",
    "transformed",
    "weight",
    "contribution",
    "as_of"
  ]
  const rows = receipt.steps.map((s) => [
    receipt.id,
    s.label,
    s.seriesId ?? "",
    s.rawValue,
    s.transformed ?? "",
    s.weight ?? "",
    s.contribution,
    s.asOf ?? receipt.asOf
  ])
  return rowsToCsv(headers, rows)
}

export function receiptToMarkdown(receipt: CalculationReceiptData): string {
  const lines: string[] = [
    `# ${receipt.title}`,
    `> ${receipt.subtitle}`,
    "",
    `- **Headline:** \`${receipt.headlineValue}\``,
    `- **As Of:** \`${receipt.asOf}\``,
    `- **Formula:** \`${receipt.formula}\``
  ]
  if (receipt.params.length > 0) {
    lines.push(
      `- **Parameters:** ${receipt.params.map((p) => `${p.label}=\`${p.value}\``).join(" · ")}`
    )
  }
  lines.push(
    "",
    "| Component | Series | Raw Value | Transformed | Weight | Contribution | As Of |",
    "| --- | --- | --- | --- | --- | --- | --- |"
  )
  for (const s of receipt.steps) {
    lines.push(
      `| ${s.label} | ${s.seriesId ?? "—"} | ${s.rawValue} | ${s.transformed ?? "—"} | ${s.weight ?? "—"} | ${s.contribution} | ${s.asOf ?? receipt.asOf} |`
    )
  }
  if (receipt.notes && receipt.notes.length > 0) {
    lines.push("", "**Audit Notes:**")
    for (const n of receipt.notes) lines.push(`- ${n}`)
  }
  return `${lines.join("\n")}\n`
}

export function buildPythonVerifyScript(opts: {
  readonly title: string
  readonly formula: string
  readonly seriesIds?: readonly string[]
  readonly ledgerKind?: AuditLedgerKind
  readonly symbol?: string
  readonly eventType?: string
}): string {
  const baseUrl =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://watch.srikresna.tech"
  if (opts.ledgerKind) {
    const path = buildAuditLedgerUrl(opts.ledgerKind, "csv", {
      symbol: opts.symbol,
      eventType: opts.eventType
    })
    return [
      "import os, requests, pandas as pd",
      "from io import StringIO",
      `TITLE = ${JSON.stringify(opts.title)}`,
      `FORMULA = ${JSON.stringify(opts.formula)}`,
      `URL = ${JSON.stringify(`${baseUrl}${path.replace("/api/watch/quant/ledger", "/api/quant/v1/ledger")}`)}`,
      'TOKEN = os.environ.get("ARKWATCH_API_TOKEN", "")',
      'resp = requests.get(URL, headers={"Authorization": f"Bearer {TOKEN}"}, timeout=30)',
      "resp.raise_for_status()",
      "df = pd.read_csv(StringIO(resp.text))",
      "print(TITLE, '| rows:', len(df))",
      "print('Formula:', FORMULA)",
      "print(df.head(10).to_string(index=False))"
    ].join("\n")
  }
  const ids = opts.seriesIds && opts.seriesIds.length > 0 ? opts.seriesIds : ["FRED:DFII10"]
  return [
    "import os, requests, pandas as pd",
    "from io import StringIO",
    `TITLE = ${JSON.stringify(opts.title)}`,
    `FORMULA = ${JSON.stringify(opts.formula)}`,
    `IDS = ${JSON.stringify(ids.join(","))}`,
    `URL = f"${baseUrl}/api/quant/v1/export?ids={IDS}&format=csv&vintage=realtime"`,
    'TOKEN = os.environ.get("ARKWATCH_API_TOKEN", "")',
    'resp = requests.get(URL, headers={"Authorization": f"Bearer {TOKEN}"}, timeout=30)',
    "resp.raise_for_status()",
    "df = pd.read_csv(StringIO(resp.text))",
    "piv = df.pivot(index='ts', columns='series_id', values='value').sort_index().ffill()",
    "print(TITLE, '| shape:', piv.shape)",
    "print('Formula:', FORMULA)",
    "print(piv.tail(10).to_string())"
  ].join("\n")
}
