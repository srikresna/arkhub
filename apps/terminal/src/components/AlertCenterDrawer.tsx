import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Bell,
  Check,
  CheckCircle,
  Plus,
  Trash
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import {
  watchApi,
  type WatchAlertHistoryItem,
  type WatchAlertRuleItem
} from "@/lib/api"
import { formatTimestamp } from "@/lib/format"
import { ASSET_GROUPS_ORDER } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"

const ALL_SYMBOLS = ASSET_GROUPS_ORDER.flatMap((g) => g.symbols)

export function useAlertsUnreadCount(): number {
  const query = useQuery({
    queryKey: ["watch", "alerts", "history", "ALL"],
    queryFn: async () => {
      try {
        return await watchApi.alertsHistory({ limit: 50 })
      } catch {
        return { items: [] as readonly WatchAlertHistoryItem[], unreadCount: 0 }
      }
    },
    staleTime: 60_000,
    retry: false
  })
  return query.data?.unreadCount ?? 0
}

export function AlertCenterDrawer() {
  const { alertDrawerOpen, setAlertDrawerOpen, locale, timezone, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<"history" | "rules">("history")
  const [typeFilter, setTypeFilter] = useState<string>("ALL")
  const [ruleName, setRuleName] = useState("")
  const [ruleType, setRuleType] = useState("ASSET_SCORE_CROSS")
  const [symbol, setSymbol] = useState("XAUUSD")
  const [direction, setDirection] = useState("above")
  const [threshold, setThreshold] = useState("40")
  const [channel, setChannel] = useState("in_app")
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  const historyQuery = useQuery({
    queryKey: ["watch", "alerts", "history", typeFilter],
    queryFn: async () => {
      try {
        return await watchApi.alertsHistory({ limit: 50, type: typeFilter })
      } catch {
        return { items: [] as readonly WatchAlertHistoryItem[], unreadCount: 0 }
      }
    },
    enabled: alertDrawerOpen,
    retry: false
  })

  const rulesQuery = useQuery({
    queryKey: ["watch", "alerts", "rules"],
    queryFn: async () => {
      try {
        return await watchApi.alertRules()
      } catch {
        return { rules: [] as readonly WatchAlertRuleItem[] }
      }
    },
    enabled: alertDrawerOpen,
    retry: false
  })

  const readMutation = useMutation({
    mutationFn: watchApi.markAlertsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["watch", "alerts", "history"] })
    }
  })

  const createRuleMutation = useMutation({
    mutationFn: watchApi.createAlertRule,
    onSuccess: () => {
      setRuleName("")
      setStatusMsg(isId ? "Aturan alert berhasil dibuat." : "Alert rule created.")
      void queryClient.invalidateQueries({ queryKey: ["watch", "alerts", "rules"] })
    },
    onError: (err) => {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : isId
            ? "Endpoint alert belum aktif di server."
            : "Alert service unavailable."
      )
    }
  })

  const deleteRuleMutation = useMutation({
    mutationFn: watchApi.deleteAlertRule,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["watch", "alerts", "rules"] })
    }
  })

  const items = historyQuery.data?.items ?? []
  const unreadCount = historyQuery.data?.unreadCount ?? 0
  const rules = rulesQuery.data?.rules ?? []

  const handleCreateRule = () => {
    const cleanName =
      ruleName.trim() ||
      `${ruleType === "ASSET_SCORE_CROSS" ? symbol : ruleType} ${direction} ${threshold}`
    const parsedNum = Number(threshold)
    createRuleMutation.mutate({
      name: cleanName,
      ruleType,
      symbol: ruleType === "ASSET_SCORE_CROSS" || ruleType === "RISK_GATE_FLIP" ? symbol : null,
      direction,
      threshold: Number.isFinite(parsedNum) ? parsedNum : null,
      channel
    })
  }

  return (
    <Sheet open={alertDrawerOpen} onOpenChange={setAlertDrawerOpen}>
      <SheetContent side="right" className="w-full max-w-lg p-0">
        <SheetHeader>
          <div className="flex items-center gap-2">
            <Bell size={16} className="text-[var(--accent-phi)]" />
            <SheetTitle>{isId ? "Pusat Alert Rezim" : "Regime Alert Center"}</SheetTitle>
            {unreadCount > 0 && <Badge variant="loss">{unreadCount}</Badge>}
          </div>
          <SheetDescription>
            {isId
              ? "Pantau perubahan rezim, gerbang risiko, dan buat aturan notifikasi kustom (In-App / Telegram / Discord)."
              : "Track regime shifts, risk gate flips, and configure custom notification rules (In-App / Telegram / Discord)."}
          </SheetDescription>
        </SheetHeader>

        <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-2.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTab("history")}
              className={cn(
                "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2.5 text-xs",
                tab === "history"
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/45 text-[var(--ink-secondary)]"
              )}
            >
              {isId ? `Riwayat (${items.length})` : `Log (${items.length})`}
            </button>
            <button
              type="button"
              onClick={() => setTab("rules")}
              className={cn(
                "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2.5 text-xs",
                tab === "rules"
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/45 text-[var(--ink-secondary)]"
              )}
            >
              {isId ? `Aturan (${rules.length})` : `Rules (${rules.length})`}
            </button>
          </div>

          {tab === "history" && unreadCount > 0 && (
            <Button
              variant="ghost"
              size="xs"
              disabled={readMutation.isPending}
              onClick={() => readMutation.mutate({ all: true })}
              className="gap-1 text-[11px] text-[var(--accent-phi)]"
            >
              <CheckCircle size={12} />
              <span>{isId ? "Tandai Semua Dibaca" : "Mark All Read"}</span>
            </Button>
          )}
        </div>

        <ScrollArea className="flex-1 px-5 py-3.5">
          {tab === "history" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ["ALL", isId ? "Semua" : "All"],
                    ["REGIME_SHIFT", isId ? "Rezim" : "Regime"],
                    ["ASSET_SCORE_CROSS", isId ? "Skor Aset" : "Asset Score"],
                    ["RISK_GATE_FLIP", "Risk Gate"],
                    ["EVENT_COUNTDOWN", isId ? "Event" : "Event"]
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTypeFilter(key)}
                    className={cn(
                      "font-mono-num h-6 cursor-pointer rounded-[3px] border px-2 text-[10px]",
                      typeFilter === key
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                        : "border-border bg-secondary/40 text-[var(--ink-muted)]"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {items.length === 0 ? (
                <div className="rounded-[6px] border border-dashed border-border p-6 text-center text-xs text-[var(--ink-muted)]">
                  {isId
                    ? "Belum ada alert rezim masuk. Tambahkan aturan di tab Aturan untuk mulai menerima notifikasi."
                    : "No regime alerts yet. Create a rule in the Rules tab to start receiving notifications."}
                </div>
              ) : (
                <div className="space-y-2">
                  {items.map((item) => {
                    const unread = !item.readAt
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "space-y-1.5 rounded-[6px] border p-3 text-xs",
                          unread
                            ? "border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)]/20"
                            : "border-border bg-secondary/30"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.symbol && (
                              <button
                                type="button"
                                onClick={() => {
                                  openAssetDeepDive(item.symbol!)
                                  setAlertDrawerOpen(false)
                                }}
                                className="font-mono-num cursor-pointer rounded-[3px] border border-border bg-card px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)]"
                              >
                                {item.symbol}
                              </button>
                            )}
                            <Badge
                              variant={
                                item.severity === "HIGH" || item.severity === "critical"
                                  ? "loss"
                                  : item.severity === "MEDIUM" || item.severity === "warn"
                                    ? "warn"
                                    : "secondary"
                              }
                              className="text-[9px]"
                            >
                              {item.eventType}
                            </Badge>
                          </div>
                          <span className="font-mono-num shrink-0 text-[10px] text-[var(--ink-muted)]">
                            {formatTimestamp(item.createdAt, timezone)}
                          </span>
                        </div>
                        <div className="font-semibold text-foreground">{item.title}</div>
                        <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                          {item.detail}
                        </p>
                        {unread && (
                          <div className="flex justify-end pt-0.5">
                            <button
                              type="button"
                              onClick={() => readMutation.mutate({ ids: [item.id] })}
                              className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-[var(--accent-phi)] hover:underline"
                            >
                              <Check size={11} />
                              <span>{isId ? "Tandai dibaca" : "Mark read"}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2.5 rounded-[6px] border border-border bg-secondary/30 p-3.5 text-xs">
                <div className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
                  {isId ? "Buat Aturan Alert Baru" : "Create Custom Alert Rule"}
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-[var(--ink-muted)]">
                    {isId ? "Nama Aturan" : "Rule Name"}
                  </label>
                  <input
                    type="text"
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    placeholder={isId ? "Contoh: XAUUSD Tailwind Kuat > +40" : "e.g. XAUUSD Strong Tailwind > +40"}
                    className="h-8 w-full rounded-[4px] border border-border bg-card px-2.5 text-xs text-foreground outline-none focus:border-[var(--accent-phi)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-[var(--ink-muted)]">
                      {isId ? "Tipe Pemicu" : "Trigger Type"}
                    </label>
                    <select
                      value={ruleType}
                      onChange={(e) => setRuleType(e.target.value)}
                      className="h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
                    >
                      <option value="ASSET_SCORE_CROSS">{isId ? "Skor Aset Melintas" : "Asset Score Cross"}</option>
                      <option value="REGIME_SHIFT">{isId ? "Pergeseran Rezim" : "Regime Shift"}</option>
                      <option value="RISK_GATE_FLIP">{isId ? "Status Risk Gate Berubah" : "Risk Gate Flip"}</option>
                      <option value="EVENT_COUNTDOWN">{isId ? "Hitung Mundur Event" : "Event Countdown"}</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[var(--ink-muted)]">
                      {isId ? "Saluran" : "Channel"}
                    </label>
                    <select
                      value={channel}
                      onChange={(e) => setChannel(e.target.value)}
                      className="h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
                    >
                      <option value="in_app">In-App</option>
                      <option value="telegram">Telegram</option>
                      <option value="discord">Discord</option>
                      <option value="all">{isId ? "Semua Saluran" : "All Channels"}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-[var(--ink-muted)]">
                      {isId ? "Aset" : "Symbol"}
                    </label>
                    <select
                      value={symbol}
                      disabled={ruleType === "REGIME_SHIFT" || ruleType === "EVENT_COUNTDOWN"}
                      onChange={(e) => setSymbol(e.target.value)}
                      className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground disabled:opacity-50"
                    >
                      {ALL_SYMBOLS.map((sym) => (
                        <option key={sym} value={sym}>
                          {sym}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[var(--ink-muted)]">
                      {isId ? "Arah" : "Direction"}
                    </label>
                    <select
                      value={direction}
                      onChange={(e) => setDirection(e.target.value)}
                      className="h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
                    >
                      <option value="above">{isId ? "Di atas (>)" : "Above (>)"}</option>
                      <option value="below">{isId ? "Di bawah (<)" : "Below (<)"}</option>
                      <option value="change">{isId ? "Perubahan status" : "Any change"}</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-[var(--ink-muted)]">
                      {isId ? "Ambang" : "Threshold"}
                    </label>
                    <input
                      type="number"
                      value={threshold}
                      onChange={(e) => setThreshold(e.target.value)}
                      className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-card px-2 text-xs text-foreground outline-none focus:border-[var(--accent-phi)]"
                    />
                  </div>
                </div>

                {statusMsg && (
                  <div className="text-[11px] text-[var(--accent-phi)]">{statusMsg}</div>
                )}

                <Button
                  variant="phi"
                  size="xs"
                  disabled={createRuleMutation.isPending}
                  onClick={handleCreateRule}
                  className="w-full gap-1.5"
                >
                  <Plus size={12} />
                  <span>{isId ? "Simpan Aturan Alert" : "Save Alert Rule"}</span>
                </Button>
              </div>

              <div className="space-y-2">
                <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  {isId ? `Aturan Aktif (${rules.length})` : `Active Rules (${rules.length})`}
                </div>
                {rules.length === 0 ? (
                  <div className="rounded-[5px] border border-dashed border-border p-4 text-center text-xs text-[var(--ink-muted)]">
                    {isId ? "Belum ada aturan alert tersimpan." : "No alert rules configured yet."}
                  </div>
                ) : (
                  rules.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-[5px] border border-border bg-secondary/35 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-foreground">{r.name}</div>
                        <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                          {r.ruleType}
                          {r.symbol ? ` · ${r.symbol}` : ""}
                          {r.direction ? ` · ${r.direction}` : ""}
                          {typeof r.threshold === "number" ? ` ${r.threshold}` : ""} · {r.channel}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteRuleMutation.mutate(r.id)}
                        aria-label={`Delete rule ${r.name}`}
                        className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-border text-[var(--ink-muted)] hover:border-[var(--semantic-loss)] hover:text-[var(--semantic-loss)]"
                      >
                        <Trash size={13} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
