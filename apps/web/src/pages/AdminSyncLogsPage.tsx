import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowsClockwise,
  BellRinging,
  CheckCircle,
  DiscordLogo,
  FloppyDisk,
  PaperPlaneTilt,
  Pulse,
  ShieldCheck,
  WarningCircle
} from "@phosphor-icons/react"
import {
  api,
  type AdminAuditLogItem,
  type SyncLogItem,
  type TelegramSchedulerSettings
} from "../lib/api"
import { useApp } from "../lib/context"
import {
  AnimatedList,
  BlurFade,
  BorderBeam,
  MagicCard,
  MagicPageHeader,
  MagicStatCard,
  NumberTicker
} from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  SegmentedTabs,
  Select,
  SkeletonRows,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "../components/ui/Primitives"
import { Switch } from "../components/ui/switch"
import { useToast } from "../components/ui/Toast"

const DAY_OPTIONS = [
  { value: "0", labelId: "Minggu", labelEn: "Sunday" },
  { value: "1", labelId: "Senin", labelEn: "Monday" },
  { value: "2", labelId: "Selasa", labelEn: "Tuesday" },
  { value: "3", labelId: "Rabu", labelEn: "Wednesday" },
  { value: "4", labelId: "Kamis", labelEn: "Thursday" },
  { value: "5", labelId: "Jumat", labelEn: "Friday" },
  { value: "6", labelId: "Sabtu", labelEn: "Saturday" }
]

function formatAuditMetadata(meta: Record<string, unknown> | null): string {
  if (!meta) return "-"
  const entries = Object.entries(meta).filter(([, value]) => value !== null && value !== undefined && value !== "")
  if (entries.length === 0) return "-"
  return entries
    .slice(0, 3)
    .map(([key, value]) => {
      const rendered = Array.isArray(value)
        ? value.join(", ")
        : typeof value === "object"
          ? JSON.stringify(value)
          : String(value)
      return `${key}: ${rendered.length > 42 ? `${rendered.slice(0, 42)}…` : rendered}`
    })
    .join(" · ")
}

function getAuditActionTone(action: string): "profit" | "loss" | "phi" | "neutral" {
  const lower = action.toLowerCase()
  if (lower.includes("delete") || lower.includes("revoke") || lower.includes("remove")) return "loss"
  if (lower.includes("create") || lower.includes("grant") || lower.includes("assign")) return "profit"
  if (lower.includes("update") || lower.includes("resync") || lower.includes("role")) return "phi"
  return "neutral"
}

export function AdminSyncLogsPage() {
  const { t, locale } = useApp()
  const { notify } = useToast()
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ["admin", "sync-logs"],
    queryFn: () => api.admin.syncLogs(),
    refetchInterval: 10_000
  })

  const schedulerQuery = useQuery({
    queryKey: ["admin", "telegram-scheduler"],
    queryFn: () => api.admin.getTelegramScheduler()
  })

  const auditLogsQuery = useQuery({
    queryKey: ["admin", "audit-logs"],
    queryFn: () => api.admin.auditLogs(50)
  })

  const [activeLogTab, setActiveLogTab] = useState<"bot" | "audit">("bot")

  const [form, setForm] = useState<{
    targetChatId: string
    targetThreadId: string
    weeklyReportEnabled: boolean
    weeklyReportDay: number
    weeklyReportHourWib: number
    challengeAnnounceEnabled: boolean
    challengeAnnounceHourWib: number
    newsAlertEnabled: boolean
    newsAlertMinutesBefore: number
    newsAlertCurrencies: string
    dailyReminderEnabled: boolean
  } | null>(null)

  useEffect(() => {
    const s: TelegramSchedulerSettings | undefined = schedulerQuery.data?.settings
    if (!s) return
    setForm({
      targetChatId: s.targetChatId ?? "",
      targetThreadId: s.targetThreadId !== null ? String(s.targetThreadId) : "",
      weeklyReportEnabled: s.weeklyReportEnabled,
      weeklyReportDay: s.weeklyReportDay,
      weeklyReportHourWib: s.weeklyReportHourWib,
      challengeAnnounceEnabled: s.challengeAnnounceEnabled,
      challengeAnnounceHourWib: s.challengeAnnounceHourWib,
      newsAlertEnabled: s.newsAlertEnabled,
      newsAlertMinutesBefore: s.newsAlertMinutesBefore,
      newsAlertCurrencies: s.newsAlertCurrencies.join(", "),
      dailyReminderEnabled: s.dailyReminderEnabled
    })
  }, [schedulerQuery.data?.settings])

  const retryMutation = useMutation({
    mutationFn: (jobId: string) => api.admin.retryJob(jobId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "sync-logs"] })
      notify(
        locale === "id" ? "Job dimasukkan ulang ke antrean." : "Job re-queued for execution.",
        "info"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const saveSchedulerMutation = useMutation({
    mutationFn: () => {
      if (!form) throw new Error("Missing form state")
      const currencies = form.newsAlertCurrencies
        .split(",")
        .map((c) => c.trim().toUpperCase())
        .filter((c) => c && c !== "ALL")
      const threadNum = form.targetThreadId.trim() ? Number(form.targetThreadId.trim()) : null
      return api.admin.updateTelegramScheduler({
        targetChatId: form.targetChatId.trim() || null,
        targetThreadId: threadNum !== null && Number.isInteger(threadNum) ? threadNum : null,
        weeklyReportEnabled: form.weeklyReportEnabled,
        weeklyReportDay: form.weeklyReportDay,
        weeklyReportHourWib: form.weeklyReportHourWib,
        challengeAnnounceEnabled: form.challengeAnnounceEnabled,
        challengeAnnounceHourWib: form.challengeAnnounceHourWib,
        newsAlertEnabled: form.newsAlertEnabled,
        newsAlertMinutesBefore: form.newsAlertMinutesBefore,
        newsAlertCurrencies: currencies,
        dailyReminderEnabled: form.dailyReminderEnabled
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "telegram-scheduler"] })
      notify(
        locale === "id"
          ? "Pengaturan Telegram Auto-Scheduler tersimpan."
          : "Telegram Auto-Scheduler settings saved.",
        "success"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  if (query.isLoading) {
    return <SkeletonRows rows={5} label={t.common.loading} />
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        message={t.common.errorGeneric}
        onRetry={() => query.refetch()}
        retryLabel={t.common.retry}
      />
    )
  }

  const { discordConfigured, telegramConfigured, pendingJobCount, failedJobs, logs } = query.data
  const auditLogs: AdminAuditLogItem[] = auditLogsQuery.data?.auditLogs ?? []

  return (
    <BlurFade className="space-y-6">
      <MagicPageHeader
        eyebrow="DESK OPS · BOT TELEMETRY"
        title={t.admin.syncLogsTitle}
        description={
          locale === "id"
            ? "Status worker bot, jadwal otomatis Telegram, dan jejak sinkronisasi."
            : "Bot worker health, Telegram scheduler rules, and sync event stream."
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              query.refetch()
              schedulerQuery.refetch()
              auditLogsQuery.refetch()
            }}
            aria-label="Refresh sync logs"
          >
            <ArrowsClockwise size={14} aria-hidden="true" />
            <span>{locale === "id" ? "Muat Ulang" : "Refresh"}</span>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <MagicStatCard
          tone={discordConfigured ? "profit" : "ink"}
          icon={<DiscordLogo size={15} aria-hidden="true" />}
          label="Discord Bot"
          value={
            <span className="text-lg">
              {discordConfigured ? "Configured" : "Token Missing"}
            </span>
          }
          sublabel={discordConfigured ? "Role sync active" : "Set DISCORD_BOT_TOKEN"}
        />
        <MagicStatCard
          tone={telegramConfigured ? "profit" : "ink"}
          icon={<PaperPlaneTilt size={15} aria-hidden="true" />}
          label="Telegram Bot"
          value={
            <span className="text-lg">
              {telegramConfigured ? "Configured" : "Token Missing"}
            </span>
          }
          sublabel={
            telegramConfigured
              ? "Bot Commands · Auto-Scheduler"
              : "Set TELEGRAM_BOT_TOKEN"
          }
        />
        <MagicStatCard
          tone="phi"
          icon={<Pulse size={15} aria-hidden="true" />}
          label="Pending Queue"
          value={<NumberTicker value={pendingJobCount} decimals={0} />}
          sublabel={`${failedJobs.length} failed · ${logs.length} recent events`}
        />
      </div>

      {form ? (
        <MagicCard className="p-6">
          <div className="space-y-6">
            <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <BellRinging size={17} className="text-[var(--accent-phi)]" aria-hidden="true" />
                  <h2 className="font-editorial text-xl font-semibold text-[var(--ink-primary)]">
                    Telegram Auto-Scheduler (WIB)
                  </h2>
                </div>
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {locale === "id"
                    ? "Tersinkron dengan perintah /scheduler di Telegram. Perubahan berlaku dalam 60 detik."
                    : "Synced with /scheduler on Telegram. Updates take effect within 60 seconds."}
                </p>
              </div>
              <Button
                size="sm"
                className="shrink-0 self-start sm:self-auto"
                disabled={saveSchedulerMutation.isPending}
                onClick={() => saveSchedulerMutation.mutate()}
              >
                <FloppyDisk size={14} aria-hidden="true" />
                <span>{locale === "id" ? "Simpan Jadwal" : "Save Schedule"}</span>
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                  Target Group / Channel Chat ID
                </label>
                <Input
                  value={form.targetChatId}
                  onChange={(e) => setForm({ ...form, targetChatId: e.target.value })}
                  placeholder="-1001234567890 (atau /scheduler target here)"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                  Forum Topic Thread ID (Opsional)
                </label>
                <Input
                  value={form.targetThreadId}
                  onChange={(e) => setForm({ ...form, targetThreadId: e.target.value })}
                  placeholder="Kosongkan jika bukan forum topic"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      Weekly Community Report
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                      {locale === "id"
                        ? "Ringkasan eksekusi, winrate, dan top performer mingguan."
                        : "Weekly execution, winrate, and top performer recap."}
                    </p>
                  </div>
                  <Switch
                    className="mt-0.5 shrink-0"
                    checked={form.weeklyReportEnabled}
                    onCheckedChange={(v) => setForm({ ...form, weeklyReportEnabled: v })}
                  />
                </div>
                <div className="grid grid-cols-[1fr_110px] gap-3">
                  <div className="space-y-1">
                    <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
                      Hari (WIB)
                    </span>
                    <Select
                      value={String(form.weeklyReportDay)}
                      onChange={(val) => setForm({ ...form, weeklyReportDay: Number(val) })}
                      options={DAY_OPTIONS.map((d) => ({
                        value: d.value,
                        label: locale === "id" ? d.labelId : d.labelEn
                      }))}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
                      Jam (0-23)
                    </span>
                    <Input
                      type="number"
                      min={0}
                      max={23}
                      value={form.weeklyReportHourWib}
                      onChange={(e) =>
                        setForm({ ...form, weeklyReportHourWib: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      New Weekly Challenge (Senin)
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                      {locale === "id"
                        ? "Pengumuman challenge mingguan otomatis setiap Senin."
                        : "Automated weekly challenge announcement every Monday."}
                    </p>
                  </div>
                  <Switch
                    className="mt-0.5 shrink-0"
                    checked={form.challengeAnnounceEnabled}
                    onCheckedChange={(v) => setForm({ ...form, challengeAnnounceEnabled: v })}
                  />
                </div>
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
                    Jam Pengumuman Senin (WIB, 0-23)
                  </span>
                  <Input
                    type="number"
                    min={0}
                    max={23}
                    className="max-w-[140px]"
                    value={form.challengeAnnounceHourWib}
                    onChange={(e) =>
                      setForm({ ...form, challengeAnnounceHourWib: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      High-Impact News Alert
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                      {locale === "id"
                        ? "Peringatan sebelum rilis berita Red Folder."
                        : "Alert ahead of Red Folder macro releases."}
                    </p>
                  </div>
                  <Switch
                    className="mt-0.5 shrink-0"
                    checked={form.newsAlertEnabled}
                    onCheckedChange={(v) => setForm({ ...form, newsAlertEnabled: v })}
                  />
                </div>
                <div className="grid grid-cols-[100px_1fr] gap-3">
                  <div className="space-y-1">
                    <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
                      H-Menit
                    </span>
                    <Input
                      type="number"
                      min={5}
                      max={180}
                      value={form.newsAlertMinutesBefore}
                      onChange={(e) =>
                        setForm({ ...form, newsAlertMinutesBefore: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
                      Currencies (kosong = ALL)
                    </span>
                    <Input
                      value={form.newsAlertCurrencies}
                      onChange={(e) => setForm({ ...form, newsAlertCurrencies: e.target.value })}
                      placeholder="USD, EUR, GBP"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-start justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    Daily Reminders (/reminder)
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                    {locale === "id"
                      ? "Aktifkan pengingat harian DM dan grup (jam personal diatur via /reminder)."
                      : "Master switch for daily DM and group reminders (personal hours via /reminder)."}
                  </p>
                </div>
                <Switch
                  className="mt-0.5 shrink-0"
                  checked={form.dailyReminderEnabled}
                  onCheckedChange={(v) => setForm({ ...form, dailyReminderEnabled: v })}
                />
              </div>
            </div>
          </div>
        </MagicCard>
      ) : null}

      {failedJobs.length > 0 ? (
        <BorderBeam active tone="live">
          <section className="space-y-3 p-5">
            <h2 className="font-mono-num text-xs font-semibold tracking-wider text-[var(--semantic-loss)] uppercase">
              {t.admin.failedJobs} ({failedJobs.length})
            </h2>
            <div className="space-y-2">
              {failedJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                >
                  <div>
                    <p className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                      {job.type} · Attempts: {job.attempts}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--semantic-loss)]">
                      {job.lastError ?? "Unknown worker error"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={retryMutation.isPending}
                    onClick={() => retryMutation.mutate(job.id)}
                  >
                    <ArrowsClockwise size={14} aria-hidden="true" />
                    <span>{t.admin.retryNow}</span>
                  </Button>
                </div>
              ))}
            </div>
          </section>
        </BorderBeam>
      ) : null}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {activeLogTab === "audit" ? (
              <ShieldCheck size={19} className="text-[var(--accent-phi)]" aria-hidden="true" />
            ) : null}
            <h2 className="font-editorial text-2xl font-semibold text-[var(--ink-primary)]">
              {activeLogTab === "bot"
                ? t.admin.recentStream
                : locale === "id"
                  ? "Jejak Audit Admin"
                  : "Admin Audit Trail"}
            </h2>
          </div>
          <SegmentedTabs
            value={activeLogTab}
            onChange={setActiveLogTab}
            ariaLabel={locale === "id" ? "Pilih tampilan log" : "Select log view"}
            compact
            options={[
              {
                value: "bot",
                label:
                  locale === "id"
                    ? `Event Bot (${logs.length})`
                    : `Bot Events (${logs.length})`
              },
              {
                value: "audit",
                label:
                  locale === "id"
                    ? `Audit Admin (${auditLogs.length})`
                    : `Audit Trail (${auditLogs.length})`
              }
            ]}
          />
        </div>

        {activeLogTab === "bot" ? (
          logs.length === 0 ? (
            <EmptyState
              title={locale === "id" ? "Belum ada event bot tercatat" : "No bot events recorded yet"}
              description={
                locale === "id"
                  ? "Sinkronisasi role, undangan Telegram, dan pengingat sesi tercatat di sini."
                  : "Role syncs, Telegram invites, and session reminders stream here."
              }
            />
          ) : (
            <AnimatedList
              items={logs}
              renderItem={(log: SyncLogItem) => (
                <MagicCard className="px-4 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {log.status === "synced" ? (
                        <CheckCircle
                          size={16}
                          className="shrink-0 text-[var(--semantic-profit)]"
                          aria-hidden="true"
                        />
                      ) : log.status === "failed" ? (
                        <WarningCircle
                          size={16}
                          className="shrink-0 text-[var(--semantic-loss)]"
                          aria-hidden="true"
                        />
                      ) : null}
                      <div>
                        <p className="text-sm text-[var(--ink-primary)]">{log.message}</p>
                        <p className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                          {new Date(log.createdAt).toLocaleString()} · {log.platform.toUpperCase()} ·{" "}
                          {log.action}
                          {log.userName ? ` · ${log.userName}` : ""}
                        </p>
                      </div>
                    </div>
                    <Badge
                      tone={
                        log.status === "synced"
                          ? "profit"
                          : log.status === "failed"
                            ? "loss"
                            : "neutral"
                      }
                    >
                      {log.status}
                    </Badge>
                  </div>
                </MagicCard>
              )}
            />
          )
        ) : auditLogsQuery.isLoading ? (
          <SkeletonRows rows={4} label={t.common.loading} />
        ) : auditLogsQuery.isError ? (
          <ErrorState
            message={t.common.errorGeneric}
            onRetry={() => auditLogsQuery.refetch()}
            retryLabel={t.common.retry}
          />
        ) : auditLogs.length === 0 ? (
          <EmptyState
            title={locale === "id" ? "Belum ada log audit admin" : "No admin audit entries yet"}
            description={
              locale === "id"
                ? "Perubahan role, konfigurasi, dan aksi admin tercatat di sini."
                : "Role updates, configuration changes, and admin actions appear here."
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-[var(--border-subtle)] hover:bg-transparent">
                  <TableHead className="font-mono-num text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                    {locale === "id" ? "Waktu" : "Timestamp"}
                  </TableHead>
                  <TableHead className="font-mono-num text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                    {locale === "id" ? "Aktor" : "Actor"}
                  </TableHead>
                  <TableHead className="font-mono-num text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                    {locale === "id" ? "Aksi" : "Action"}
                  </TableHead>
                  <TableHead className="font-mono-num text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                    Target
                  </TableHead>
                  <TableHead className="font-mono-num text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                    {locale === "id" ? "Detail" : "Details"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auditLogs.map((entry) => (
                  <TableRow
                    key={entry.id}
                    className="border-b border-[var(--border-subtle)] last:border-b-0"
                  >
                    <TableCell className="whitespace-nowrap font-mono-num text-xs text-[var(--ink-secondary)]">
                      {new Date(entry.createdAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="min-w-[160px]">
                      <p className="text-xs font-medium text-[var(--ink-primary)]">
                        {entry.actorName ?? entry.actorUserId}
                      </p>
                      {entry.actorEmail ? (
                        <p className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                          {entry.actorEmail}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge tone={getAuditActionTone(entry.action)}>{entry.action}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="text-xs font-medium text-[var(--ink-primary)]">
                        {entry.targetType}
                      </span>
                      {entry.targetId ? (
                        <span className="ml-1.5 font-mono-num text-[11px] text-[var(--ink-muted)]">
                          {entry.targetId.length > 14
                            ? `${entry.targetId.slice(0, 14)}…`
                            : entry.targetId}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="max-w-[300px]">
                      <p className="truncate font-mono-num text-[11px] text-[var(--ink-secondary)]">
                        {formatAuditMetadata(entry.metadataJson)}
                      </p>
                      {entry.ipAddress ? (
                        <p className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                          IP {entry.ipAddress}
                        </p>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </BlurFade>
  )
}
