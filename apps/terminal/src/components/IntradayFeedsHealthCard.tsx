import { useQuery } from "@tanstack/react-query"
import { watchApi } from "@/lib/api"
import { Badge } from "@/components/ui/badge"

interface IntradayFeedsHealthCardProps {
  readonly open: boolean
  readonly isId: boolean
}

export function IntradayFeedsHealthCard({ open, isId }: IntradayFeedsHealthCardProps) {
  const intradayQuery = useQuery({
    queryKey: ["watch", "intraday", "health"],
    queryFn: watchApi.intradayHealth,
    enabled: open,
    refetchInterval: open ? 15_000 : false,
    retry: false
  })

  const data = intradayQuery.data
  if (!data) return null

  return (
    <div className="space-y-2 rounded-[6px] border border-border bg-secondary/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono-num text-[11px] font-semibold uppercase text-[var(--ink-primary)]">
          {isId ? "Intraday Live Tape Hub" : "Intraday Live Tape Hub"}
        </span>
        <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
          {data.hubSymbolsCount}/{data.maxSymbols} {isId ? "simbol" : "symbols"} · {data.ringCapacityPerSymbol}m ring
        </span>
      </div>
      {data.feeds.length === 0 ? (
        <div className="text-[11px] text-[var(--ink-muted)]">
          {isId
            ? "Daemon arkwatch-intraday belum mengirim frame live."
            : "arkwatch-intraday daemon has not pushed a live frame yet."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {data.feeds.map((feed) => (
            <div
              key={feed.feedId}
              className="flex items-center justify-between gap-2 rounded border border-border/70 bg-card px-2.5 py-1.5 text-[11px]"
            >
              <div className="min-w-0">
                <div className="font-mono-num truncate font-semibold">{feed.feedId}</div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {feed.symbolsCount} sym · {feed.lastMsgAgeSec !== null ? `${feed.lastMsgAgeSec}s` : "-"} · reconn {feed.reconnects1h}
                </div>
              </div>
              <Badge
                variant={
                  feed.status === "LIVE"
                    ? "profit"
                    : feed.status === "NETWORK_BLOCKED" || feed.status === "TRIPPED"
                      ? "loss"
                      : feed.status === "CLOSED"
                        ? "outline"
                        : "warn"
                }
                className="font-mono-num shrink-0 text-[10px]"
              >
                {feed.status}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
