import type { ReactNode } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export interface DeskI098PanelProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

export interface TileItem {
  readonly label: string
  readonly value: string
  readonly sub: string
  readonly asOf?: string | null
  readonly tone?: "neutral" | "profit" | "loss" | "warn"
  readonly onClick?: () => void
}

export function DeskShell({
  icon,
  title,
  desc,
  asOf,
  isId,
  hasData,
  tiles,
  extra
}: {
  readonly icon: ReactNode
  readonly title: string
  readonly desc: string
  readonly asOf: string
  readonly isId: boolean
  readonly hasData: boolean
  readonly tiles: readonly TileItem[]
  readonly extra?: ReactNode
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            {icon}
            <span>{title}</span>
          </CardTitle>
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Sinkronisasi" : "Bundle"} {asOf}
          </span>
        </div>
        <CardDescription>{desc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!hasData ? (
          <div className="rounded-[6px] border border-dashed border-border bg-secondary/15 px-3 py-3 text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Data cross-asset institusional menunggu sinkronisasi pembaruan terbaru."
              : "Institutional cross-asset telemetry is awaiting the next publication refresh."}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {tiles.map((t) => {
                const color =
                  t.tone === "loss"
                    ? "var(--semantic-loss)"
                    : t.tone === "warn"
                      ? "var(--semantic-warn)"
                      : t.tone === "profit"
                        ? "var(--semantic-profit)"
                        : "var(--ink-primary)"
                return (
                  <button
                    key={t.label}
                    type="button"
                    onClick={t.onClick}
                    className="flex cursor-pointer flex-col justify-between rounded-[6px] border border-border bg-secondary/25 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)]"
                  >
                    <div>
                      <div className="font-mono-num truncate text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                        {t.label}
                      </div>
                      <div className="font-mono-num mt-1 text-sm font-semibold" style={{ color }}>
                        {t.value}
                      </div>
                      <div className="font-mono-num mt-0.5 text-[10px] leading-snug break-words text-[var(--ink-secondary)]">
                        {t.sub}
                      </div>
                    </div>
                    <div className="font-mono-num mt-1.5 text-[9px] text-[var(--ink-muted)]">
                      {isId ? "Per" : "As of"} {t.asOf ?? "—"}
                    </div>
                  </button>
                )
              })}
            </div>
            {extra}
          </>
        )}
      </CardContent>
    </Card>
  )
}
