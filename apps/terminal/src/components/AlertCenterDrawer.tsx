import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Bell,
  Check,
  CheckCircle,
  CircleNotch,
  PaperPlaneTilt,
  WarningCircle
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import {
  ApiError,
  getWatchAlertDeliveryStatus,
  testWatchAlertDelivery,
  watchApi,
  type WatchAlertTestResponse
} from "@/lib/api"
import { formatTimestamp } from "@/lib/format"
import type { PageId } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { AlertRulesPanel, formatEventTypeLabel } from "./AlertRulesPanel"
import { useAlertRuleForm } from "./useAlertRuleForm"

type TestChannelOption = "telegram" | "discord" | "all"

function formatChannelPill(raw: string): {
  readonly label: string
  readonly external: boolean
  readonly delivered: boolean
} {
  const low = raw.trim().toLowerCase()
  if (low === "telegram") return { label: "Telegram", external: true, delivered: true }
  if (low === "discord") return { label: "Discord", external: true, delivered: true }
  if (low === "in_app" || low === "in-app") return { label: "In-App", external: false, delivered: false }
  return { label: raw, external: false, delivered: false }
}

export type AlertSymbolAction =
  | { readonly kind: "series"; readonly seriesId: string }
  | { readonly kind: "page"; readonly page: PageId }
  | { readonly kind: "asset"; readonly symbol: string }

const TRIGGER_TO_DESK_PAGE: Readonly<Record<string, PageId>> = {
  BASIS_TRADE_SQUEEZE: "desk_plumbing",
  REPO_SOFR_STRESS: "desk_plumbing",
  XCCY_SHORTAGE: "desk_global_fx",
  STABLECOIN_DEPEG: "desk_crypto_inst",
  DERIBIT_VOL_SHOCK: "desk_crypto_inst",
  COMEX_REG_DRAIN: "desk_commodities",
  EIA_CUSHING_SHOCK: "desk_commodities",
  FX_SNB_SIGHT_DEP_SURGE: "desk_global_fx",
  FX_MOF_JPY_INTERVENTION: "desk_global_fx",
  FX_CARRY_CRASH_GATE: "desk_global_fx",
  FX_CB_VERBAL_INTERVENTION: "desk_global_fx"
}

export function resolveAlertSymbolAction(
  eventType: string,
  symbol: string
): AlertSymbolAction {
  const ev = eventType.trim().toUpperCase()
  const rawSym = symbol.trim()
  const symUpper = rawSym.toUpperCase()
  if (ev === "SERIES_THRESHOLD" || rawSym.includes(":")) {
    return { kind: "series", seriesId: rawSym }
  }
  if (ev === "INSTITUTIONAL_TRIGGER" || symUpper in TRIGGER_TO_DESK_PAGE) {
    return { kind: "page", page: TRIGGER_TO_DESK_PAGE[symUpper] ?? "desk_plumbing" }
  }
  if (ev === "REGIME_SHIFT" || symUpper === "REGIME" || symUpper === "MACRO") {
    return { kind: "page", page: "macro_compass" }
  }
  if (ev === "EVENT_COUNTDOWN") {
    return { kind: "page", page: "events_calendar" }
  }
  if (
    ev === "RISK_GATE_FLIP" &&
    (symUpper === "EBP" || symUpper === "SOFR" || symUpper === "CASH_DRAIN" || symUpper === "ALL")
  ) {
    return { kind: "page", page: symUpper === "EBP" ? "risk_credit" : "liq_plumbing" }
  }
  return { kind: "asset", symbol: rawSym }
}

export function AlertCenterDrawer() {
  const {
    alertDrawerOpen,
    setAlertDrawerOpen,
    locale,
    timezone,
    openAssetDeepDive,
    openSeriesProvenance,
    setPage
  } = useTerminal()
  const isId = locale === "id"
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<"history" | "rules">("history")
  const [typeFilter, setTypeFilter] = useState<string>("ALL")
  const [pendingTestChannel, setPendingTestChannel] = useState<TestChannelOption | null>(null)
  const [testReceipt, setTestReceipt] = useState<{
    readonly ok: boolean
    readonly message: string
  } | null>(null)
  const ruleForm = useAlertRuleForm(isId)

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
    queryFn: () => watchApi.alertsHistory({ limit: 50, type: typeFilter }),
    enabled: alertDrawerOpen,
    retry: false
  })

  const rulesQuery = useQuery({
    queryKey: ["watch", "alerts", "rules"],
    queryFn: () => watchApi.alertRules(),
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

  const items = historyQuery.data?.items ?? []
  const unreadCount = historyQuery.data?.unreadCount ?? 0
  const rules = rulesQuery.data?.rules ?? []
  const telegramReady = Boolean(deliveryStatusQuery.data?.telegramConfigured)
  const discordReady = Boolean(deliveryStatusQuery.data?.discordConfigured)

  return (
    <Sheet open={alertDrawerOpen} onOpenChange={setAlertDrawerOpen}>
      <SheetContent
        side="right"
        className="w-full max-w-[calc(100vw-1rem)] overflow-x-hidden p-0 sm:max-w-lg"
      >
        <SheetHeader className="px-3.5 py-3 pr-12 sm:px-5 sm:py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <Bell size={16} className="shrink-0 text-[var(--accent-phi)]" />
            <SheetTitle>{isId ? "Pusat Alert Rezim" : "Regime Alert Center"}</SheetTitle>
            {unreadCount > 0 && <Badge variant="loss">{unreadCount}</Badge>}
          </div>
          <SheetDescription>
            {isId
              ? "Pantau perubahan rezim, gerbang risiko, dan atur pengiriman notifikasi ke In-App, Telegram, atau Discord."
              : "Track regime shifts, risk gate flips, and deliver custom notifications to In-App, Telegram, or Discord."}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-2.5 border-b border-border bg-secondary/25 px-3.5 py-3 sm:px-5">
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
            <span className="w-full text-[11px] font-medium text-[var(--ink-secondary)] sm:w-auto">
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
                  className="min-h-[36px] gap-1 text-[11px] sm:min-h-7"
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

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setTab("history")}
              className={cn(
                "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-xs sm:min-h-7",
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
                "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-xs sm:min-h-7",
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
              className="min-h-[36px] gap-1 text-[11px] text-[var(--accent-phi)] sm:min-h-7"
            >
              <CheckCircle size={12} />
              <span>{isId ? "Tandai Semua Dibaca" : "Mark All Read"}</span>
            </Button>
          )}
        </div>

        <ScrollArea className="min-h-0 flex-1 px-3.5 py-3.5 sm:px-5">
          {tab === "history" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ["ALL", isId ? "Semua" : "All"],
                    ["INSTITUTIONAL_TRIGGER", isId ? "Institusi" : "Institutional"],
                    ["SERIES_THRESHOLD", isId ? "Seri" : "Series"],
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

              {historyQuery.isError ? (
                <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/30 p-3 text-xs text-[var(--semantic-loss)]">
                  <span className="inline-flex items-center gap-1.5">
                    <WarningCircle size={14} className="shrink-0" />
                    <span>{isId ? "Gagal memuat riwayat alert." : "Failed to load alert history."}</span>
                  </span>
                  <Button variant="outline" size="xs" onClick={() => void historyQuery.refetch()}>
                    {isId ? "Coba Lagi" : "Retry"}
                  </Button>
                </div>
              ) : items.length === 0 ? (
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
                                  const action = resolveAlertSymbolAction(item.eventType, item.symbol!)
                                  if (action.kind === "series") {
                                    openSeriesProvenance(action.seriesId)
                                  } else if (action.kind === "page") {
                                    setPage(action.page)
                                  } else {
                                    openAssetDeepDive(action.symbol)
                                  }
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
                                    "font-mono-num inline-flex items-center gap-0.5 rounded-[3px] border px-1.5 py-0.5 text-[9px] font-medium",
                                    pill.external
                                      ? "border-[var(--semantic-profit)]/40 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                                      : "border-border bg-card text-[var(--ink-muted)]"
                                  )}
                                >
                                  <span>{pill.label}</span>
                                  {pill.delivered && <Check size={9} aria-hidden="true" />}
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
            <AlertRulesPanel
              isId={isId}
              ruleName={ruleForm.ruleName}
              onRuleNameChange={ruleForm.setRuleName}
              ruleType={ruleForm.ruleType}
              onRuleTypeChange={ruleForm.setRuleType}
              channel={ruleForm.channel}
              onChannelChange={ruleForm.setChannel}
              symbol={ruleForm.symbol}
              onSymbolChange={ruleForm.setSymbol}
              direction={ruleForm.direction}
              onDirectionChange={ruleForm.setDirection}
              threshold={ruleForm.threshold}
              onThresholdChange={ruleForm.setThreshold}
              windowObs={ruleForm.windowObs}
              onWindowObsChange={ruleForm.setWindowObs}
              statusMsg={ruleForm.statusMsg}
              isCreating={ruleForm.isCreating}
              onCreateRule={ruleForm.handleCreateRule}
              onCreatePreset={ruleForm.handleCreatePreset}
              rules={rules}
              isRulesError={rulesQuery.isError}
              onRetryRules={() => void rulesQuery.refetch()}
              togglingRuleId={ruleForm.togglingRuleId}
              onToggleRule={ruleForm.handleToggleRule}
              onDeleteRule={ruleForm.handleDeleteRule}
            />
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
