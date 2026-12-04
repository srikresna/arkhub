import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Bell,
  Check,
  CheckCircle,
  CircleNotch,
  PaperPlaneTilt,
  Plus,
  Trash,
  WarningCircle
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import {
  ApiError,
  getWatchAlertDeliveryStatus,
  testWatchAlertDelivery,
  watchApi,
  type WatchAlertHistoryItem,
  type WatchAlertRuleItem,
  type WatchAlertTestResponse
} from "@/lib/api"
import { formatTimestamp } from "@/lib/format"
import { ASSET_GROUPS_ORDER } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"

const ALL_SYMBOLS = ASSET_GROUPS_ORDER.flatMap((g) => g.symbols)

type TestChannelOption = "telegram" | "discord" | "all"

function formatChannelPill(raw: string): { readonly label: string; readonly external: boolean } {
  const low = raw.trim().toLowerCase()
  if (low === "telegram") return { label: "Telegram ✓", external: true }
  if (low === "discord") return { label: "Discord ✓", external: true }
  if (low === "in_app" || low === "in-app") return { label: "In-App", external: false }
  return { label: raw, external: false }
}

function formatEventTypeLabel(eventType: string, isId: boolean): string {
  const up = eventType.toUpperCase()
  if (up === "REGIME_SHIFT") return isId ? "Pergeseran Rezim" : "Regime Shift"
  if (up === "ASSET_SCORE_CROSS") return isId ? "Skor Aset" : "Asset Score"
  if (up === "RISK_GATE_FLIP") return isId ? "Gerbang Risiko" : "Risk Gate"
  if (up === "EVENT_COUNTDOWN") return isId ? "Agenda Makro" : "Macro Event"
  if (up === "TEST_DELIVERY") return isId ? "Uji Kirim" : "Test Delivery"
  return eventType
}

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
  const [pendingTestChannel, setPendingTestChannel] = useState<TestChannelOption | null>(null)
  const [testReceipt, setTestReceipt] = useState<{
    readonly ok: boolean
    readonly message: string
  } | null>(null)

  const deliveryStatusQuery = useQuery({
    queryKey: ["watch", "alerts", "delivery-status"],
    queryFn: async () => {
      try {
        return await getWatchAlertDeliveryStatus()
      } catch {
        return { telegramConfigured: false, discordConfigured: false, channels: [] as readonly string[] }
      }
    },
    enabled: alertDrawerOpen,
    staleTime: 30_000,
    retry: false
  })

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

  const testDeliveryMutation = useMutation({
    mutationFn: (target: TestChannelOption) => testWatchAlertDelivery(target),
    onMutate: (target) => {
      setPendingTestChannel(target)
      setTestReceipt(null)
    },
    onSuccess: (res: WatchAlertTestResponse) => {
      const deliveredExternal = res.deliveredChannels
        .filter((ch) => ch === "telegram" || ch === "discord")
        .map((ch) => (ch === "telegram" ? "Telegram" : "Discord"))

      if (res.ok && deliveredExternal.length > 0) {
        setTestReceipt({
          ok: true,
          message: isId
            ? `Terkirim ke ${deliveredExternal.join(" & ")}.`
            : `Delivered to ${deliveredExternal.join(" & ")}.`
        })
      } else if (res.errors.length > 0) {
        const errText = res.errors
          .map((e) => `${e.channel.toUpperCase()}: ${e.message}`)
          .join(" · ")
        setTestReceipt({
          ok: false,
          message:
            deliveredExternal.length > 0
              ? isId
                ? `Sebagian terkirim (${deliveredExternal.join(", ")}), gagal: ${errText}`
                : `Partial delivery (${deliveredExternal.join(", ")}), error: ${errText}`
              : errText
        })
      } else {
        setTestReceipt({
          ok: false,
          message: isId
            ? "Saluran eksternal belum dikonfigurasi."
            : "External delivery channel is not configured yet."
        })
      }
      void queryClient.invalidateQueries({ queryKey: ["watch", "alerts", "history"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "alerts", "delivery-status"] })
    },
    onError: (err) => {
      const isForbidden = err instanceof ApiError && err.status === 403
      setTestReceipt({
        ok: false,
        message: isForbidden
          ? isId
            ? "Uji pengiriman Telegram/Discord hanya tersedia untuk akun admin."
            : "External Telegram/Discord test delivery is restricted to admin accounts."
          : err instanceof Error
            ? err.message
            : isId
              ? "Gagal mengirim uji notifikasi."
              : "Failed to dispatch test notification."
      })
    },
    onSettled: () => {
      setPendingTestChannel(null)
    }
  })

  const createRuleMutation = useMutation({
    mutationFn: watchApi.createAlertRule,
    onSuccess: () => {
      setRuleName("")
      setStatusMsg(isId ? "Aturan notifikasi berhasil dibuat." : "Alert rule created.")
      void queryClient.invalidateQueries({ queryKey: ["watch", "alerts", "rules"] })
    },
    onError: (err) => {
      const isForbidden = err instanceof ApiError && err.status === 403
      setStatusMsg(
        isForbidden
          ? isId
            ? "Saluran eksternal (Telegram/Discord) khusus admin. Pilih saluran In-App untuk aturan personal."
            : "External channels (Telegram/Discord) are admin-only. Select In-App for personal alert rules."
          : err instanceof Error
            ? err.message
            : isId
              ? "Layanan notifikasi sedang tidak tersedia."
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
  const telegramReady = Boolean(deliveryStatusQuery.data?.telegramConfigured)
  const discordReady = Boolean(deliveryStatusQuery.data?.discordConfigured)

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
              ? "Pantau perubahan rezim, gerbang risiko, dan atur pengiriman notifikasi ke In-App, Telegram, atau Discord."
              : "Track regime shifts, risk gate flips, and deliver custom notifications to In-App, Telegram, or Discord."}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-2.5 border-b border-border bg-secondary/25 px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              {isId ? "Status Saluran Pengiriman" : "Delivery Channels"}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={telegramReady ? "profit" : "secondary"} className="gap-1 text-[10px]">
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    telegramReady ? "bg-[var(--semantic-profit)]" : "bg-[var(--ink-muted)]"
                  )}
                />
                <span>
                  Telegram ·{" "}
                  {telegramReady
                    ? isId
                      ? "Terhubung"
                      : "Connected"
                    : isId
                      ? "Belum Dikonfigurasi"
                      : "Not Configured"}
                </span>
              </Badge>
              <Badge variant={discordReady ? "profit" : "secondary"} className="gap-1 text-[10px]">
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    discordReady ? "bg-[var(--semantic-profit)]" : "bg-[var(--ink-muted)]"
                  )}
                />
                <span>
                  Discord ·{" "}
                  {discordReady
                    ? isId
                      ? "Terhubung"
                      : "Connected"
                    : isId
                      ? "Belum Dikonfigurasi"
                      : "Not Configured"}
                </span>
              </Badge>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
              {isId ? "Test Kirim:" : "Test Delivery:"}
            </span>
            {(
              [
                { id: "telegram", labelId: "Telegram", labelEn: "Telegram" },
                { id: "discord", labelId: "Discord", labelEn: "Discord" },
                { id: "all", labelId: "Kirim Semua", labelEn: "Send All" }
              ] as const
            ).map((btn) => {
              const isBusy = testDeliveryMutation.isPending && pendingTestChannel === btn.id
              return (
                <Button
                  key={btn.id}
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={testDeliveryMutation.isPending}
                  onClick={() => testDeliveryMutation.mutate(btn.id)}
                  className="gap-1 text-[11px]"
                >
                  {isBusy ? (
                    <CircleNotch size={11} className="animate-spin text-[var(--accent-phi)]" />
                  ) : (
                    <PaperPlaneTilt size={11} className="text-[var(--accent-phi)]" />
                  )}
                  <span>{isId ? btn.labelId : btn.labelEn}</span>
                </Button>
              )
            })}
          </div>

          {testReceipt && (
            <div
              className={cn(
                "flex items-start gap-1.5 rounded-[5px] border px-2.5 py-1.5 text-[11px]",
                testReceipt.ok
                  ? "border-[var(--semantic-profit)]/40 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                  : "border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
              )}
            >
              {testReceipt.ok ? (
                <CheckCircle size={13} className="mt-0.5 shrink-0" />
              ) : (
                <WarningCircle size={13} className="mt-0.5 shrink-0" />
              )}
              <span className="min-w-0 break-words">{testReceipt.message}</span>
            </div>
          )}
        </div>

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
                    ["RISK_GATE_FLIP", isId ? "Gerbang Risiko" : "Risk Gate"],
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
                    const channels =
                      item.deliveredChannels && item.deliveredChannels.length > 0
                        ? item.deliveredChannels
                        : ["in_app"]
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
                              {formatEventTypeLabel(item.eventType, isId)}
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
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-1">
                            {channels.map((ch) => {
                              const pill = formatChannelPill(ch)
                              return (
                                <span
                                  key={`${item.id}-${ch}`}
                                  className={cn(
                                    "font-mono-num rounded-[3px] border px-1.5 py-0.5 text-[9px] font-medium",
                                    pill.external
                                      ? "border-[var(--semantic-profit)]/40 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                                      : "border-border bg-card text-[var(--ink-muted)]"
                                  )}
                                >
                                  {pill.label}
                                </span>
                              )
                            })}
                          </div>
                          {unread && (
                            <button
                              type="button"
                              onClick={() => readMutation.mutate({ ids: [item.id] })}
                              className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-[var(--accent-phi)] hover:underline"
                            >
                              <Check size={11} />
                              <span>{isId ? "Tandai dibaca" : "Mark read"}</span>
                            </button>
                          )}
                        </div>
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
                      <option value="RISK_GATE_FLIP">{isId ? "Status Gerbang Risiko Berubah" : "Risk Gate Flip"}</option>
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
                          {formatEventTypeLabel(r.ruleType, isId)}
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
