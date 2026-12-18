import { useEffect, useMemo, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Archive,
  ChartBar,
  Check,
  CheckCircle,
  Code,
  Eye,
  PaperPlaneTilt,
  Plus,
  RocketLaunch,
  Trash,
  Warning
} from "@phosphor-icons/react"
import type {
  QuestDifficulty,
  QuestKind,
  QuestOptimalRegime,
  QuestStatus,
  QuestVisibility
} from "@phark/shared"
import { ApiError } from "../lib/api/http"
import {
  questsApi,
  type AdminQuestListItemDto,
  type AdminQuestUpdatePayload,
  type QuestFunnelByHostRowDto,
  type QuestFunnelCountsDto
} from "../lib/api/quests"
import { useApp } from "../lib/context"
import {
  BlurFade,
  MagicCard,
  MagicPageHeader,
  ShimmerButton
} from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  SegmentedTabs,
  Select,
  SkeletonRows,
  SlideOver,
  Switch,
  Textarea
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import { BlindMtfChart } from "../components/quest/BlindMtfChart"
import {
  buildEmbedIframeSnippet,
  type QuestTfKey
} from "../components/quest/questFlowState"

interface EditQuestFormState {
  title: string
  slug: string
  status: QuestStatus
  visibility: QuestVisibility
  difficulty: QuestDifficulty
  activeDateKey: string
  closesAt: string
  embedEnabled: boolean
  embedAllowedOriginsText: string
  optimalRegime: QuestOptimalRegime
  mentorNote: string
}

interface BuildRequestFormState {
  symbol: string
  cutoffUtcLocal: string
  horizonMinutes: string
  title: string
  slug: string
  kind: QuestKind
  mentorNote: string
}

function statusTone(status: QuestStatus): "neutral" | "phi" | "profit" | "loss" {
  if (status === "published") return "profit"
  if (status === "approved" || status === "scheduled") return "phi"
  return "neutral"
}

function buildStatusTone(
  status: "pending" | "processing" | "completed" | "failed"
): "neutral" | "phi" | "profit" | "loss" {
  if (status === "completed") return "profit"
  if (status === "failed") return "loss"
  if (status === "processing") return "phi"
  return "neutral"
}

function slugifyQuest(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
}

function sanitizeSlugInput(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .slice(0, 80)
}

function parseDatetimeLocalUtcIso(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const hasSeconds = /T\d{2}:\d{2}:\d{2}/.test(trimmed)
  const candidate = trimmed.endsWith("Z")
    ? trimmed
    : hasSeconds
      ? `${trimmed}Z`
      : `${trimmed}:00Z`
  const dt = new Date(candidate)
  if (Number.isNaN(dt.getTime())) return null
  return dt.toISOString()
}

function isoToDatetimeLocal(raw: string | null): string {
  if (!raw) return ""
  const dt = new Date(raw)
  if (Number.isNaN(dt.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}`
}

function parseOriginsText(raw: string): string[] | null {
  const parts = raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  return parts.length > 0 ? parts : null
}

function formatPct(num: number, denom: number): string {
  if (denom <= 0) return "—"
  return `${((num / denom) * 100).toFixed(1)}%`
}

function FunnelPanelContent({
  counts,
  byHost,
  totalEvents,
  isId
}: {
  counts: QuestFunnelCountsDto
  byHost: readonly QuestFunnelByHostRowDto[]
  totalEvents: number
  isId: boolean
}) {
  const steps = [
    { key: "view", label: isId ? "Views" : "Views", value: counts.view, prev: null as number | null },
    { key: "start", label: isId ? "Starts" : "Starts", value: counts.start, prev: counts.view },
    { key: "submit", label: isId ? "Submits" : "Submits", value: counts.submit, prev: counts.start },
    { key: "claim", label: isId ? "Claims" : "Claims", value: counts.claim, prev: counts.submit },
    {
      key: "register_converted",
      label: isId ? "Registrations" : "Registrations",
      value: counts.register_converted,
      prev: counts.claim
    }
  ]

  const maxVal = Math.max(1, ...steps.map((s) => s.value))

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {steps.map((step) => (
          <div
            key={step.key}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
          >
            <span className="block text-[10px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
              {step.label}
            </span>
            <span className="font-mono-num mt-1 block text-xl font-semibold text-[var(--ink-primary)]">
              {step.value}
            </span>
            <span className="font-mono-num mt-0.5 block text-[10px] text-[var(--accent-phi)]">
              {step.prev !== null ? formatPct(step.value, step.prev) : `${totalEvents} total`}
            </span>
          </div>
        ))}
      </div>

      <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
        {steps.map((step) => {
          const widthPct = Math.max(step.value > 0 ? 4 : 0, Math.round((step.value / maxVal) * 100))
          return (
            <div key={step.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--ink-secondary)]">{step.label}</span>
                <span className="font-mono-num text-[var(--ink-primary)]">{step.value}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  style={{ width: `${widthPct}%` }}
                  className="h-full rounded-full bg-[#C8A24A]"
                />
              </div>
            </div>
          )
        })}
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
          {isId ? "Distribusi per Embed Host" : "Breakdown by Embed Host"}
        </h3>
        {byHost.length === 0 ? (
          <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--ink-muted)]">
            {isId ? "Belum ada event funnel tercatat." : "No funnel events recorded yet."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] text-[var(--ink-muted)]">
                <tr>
                  <th className="px-3 py-2 font-medium">Host</th>
                  <th className="px-3 py-2 font-medium">Views</th>
                  <th className="px-3 py-2 font-medium">Starts</th>
                  <th className="px-3 py-2 font-medium">Submits</th>
                  <th className="px-3 py-2 font-medium">Claims</th>
                  <th className="px-3 py-2 font-medium">Reg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {byHost.map((row) => (
                  <tr key={row.embedHost} className="bg-[var(--bg-surface)]">
                    <td className="font-mono-num px-3 py-2 font-medium text-[var(--ink-primary)]">
                      {row.embedHost}
                    </td>
                    <td className="font-mono-num px-3 py-2">{row.view}</td>
                    <td className="font-mono-num px-3 py-2">{row.start}</td>
                    <td className="font-mono-num px-3 py-2">{row.submit}</td>
                    <td className="font-mono-num px-3 py-2">{row.claim}</td>
                    <td className="font-mono-num px-3 py-2 text-[var(--accent-phi)]">
                      {row.register_converted}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export function AdminQuestsPage() {
  const { locale, theme, t } = useApp()
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const isId = locale === "id"

  const [activeTab, setActiveTab] = useState<"queue" | "builder" | "funnel">("queue")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [kindFilter, setKindFilter] = useState<string>("all")
  const [visibilityFilter, setVisibilityFilter] = useState<string>("all")

  const [inspectQuestId, setInspectQuestId] = useState<string | null>(null)
  const [previewTf, setPreviewTf] = useState<QuestTfKey>("ltf")
  const [editForm, setEditForm] = useState<EditQuestFormState | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminQuestListItemDto | null>(null)
  const [copiedEmbedId, setCopiedEmbedId] = useState<string | null>(null)

  const [funnelDrawerQuest, setFunnelDrawerQuest] = useState<AdminQuestListItemDto | null>(null)
  const [selectedFunnelQuestId, setSelectedFunnelQuestId] = useState<string>("")

  const [buildForm, setBuildForm] = useState<BuildRequestFormState>({
    symbol: "XAUUSD",
    cutoffUtcLocal: "",
    horizonMinutes: "240",
    title: "",
    slug: "",
    kind: "campaign",
    mentorNote: ""
  })

  const questsQuery = useQuery({
    queryKey: ["admin", "quests", statusFilter, kindFilter, visibilityFilter],
    queryFn: () =>
      questsApi.admin.listQuests({
        status: statusFilter === "all" ? undefined : (statusFilter as QuestStatus),
        kind: kindFilter === "all" ? undefined : (kindFilter as QuestKind),
        visibility: visibilityFilter === "all" ? undefined : (visibilityFilter as QuestVisibility)
      }),
    staleTime: 15_000
  })

  const allQuestsQuery = useQuery({
    queryKey: ["admin", "quests", "all"],
    queryFn: () => questsApi.admin.listQuests(),
    enabled: activeTab === "funnel",
    staleTime: 20_000
  })

  const detailQuery = useQuery({
    queryKey: ["admin", "quest-detail", inspectQuestId],
    queryFn: () => questsApi.admin.getQuest(inspectQuestId!),
    enabled: Boolean(inspectQuestId),
    staleTime: 0
  })

  useEffect(() => {
    const q = detailQuery.data?.quest
    if (!q) return
    setEditForm({
      title: q.title,
      slug: q.slug,
      status: q.status,
      visibility: q.visibility,
      difficulty: q.difficulty,
      activeDateKey: q.activeDateKey ?? "",
      closesAt: isoToDatetimeLocal(q.closesAt),
      embedEnabled: q.embedEnabled,
      embedAllowedOriginsText: (q.embedAllowedOrigins ?? []).join("\n"),
      optimalRegime: q.sealedPayload.optimalRegime,
      mentorNote: q.sealedPayload.mentorNote ?? ""
    })
    setPreviewTf("ltf")
  }, [detailQuery.data?.quest])

  const buildRequestsQuery = useQuery({
    queryKey: ["admin", "quest-build-requests"],
    queryFn: () => questsApi.admin.listBuildRequests({ limit: 50 }),
    refetchInterval: (query) => {
      const items = query.state.data?.buildRequests ?? []
      const hasPending = items.some(
        (item) => item.status === "pending" || item.status === "processing"
      )
      return hasPending ? 5_000 : false
    },
    staleTime: 5_000
  })

  const allQuests = allQuestsQuery.data?.quests ?? []

  useEffect(() => {
    if (!selectedFunnelQuestId && allQuests.length > 0) {
      const preferred = allQuests.find((q) => q.status === "published") ?? allQuests[0]
      if (preferred) setSelectedFunnelQuestId(preferred.id)
    }
  }, [allQuests, selectedFunnelQuestId])

  const activeFunnelTargetId = funnelDrawerQuest?.id ?? (activeTab === "funnel" ? selectedFunnelQuestId : "")

  const funnelQuery = useQuery({
    queryKey: ["admin", "quest-funnel", activeFunnelTargetId],
    queryFn: () => questsApi.admin.getFunnel(activeFunnelTargetId),
    enabled: Boolean(activeFunnelTargetId),
    staleTime: 10_000
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: AdminQuestUpdatePayload }) =>
      questsApi.admin.updateQuest(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "quests"] })
      queryClient.invalidateQueries({ queryKey: ["quests-public"] })
      notify(isId ? "Quest diperbarui." : "Quest updated.", "success")
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : t.common.errorGeneric, "error")
    }
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => questsApi.admin.deleteQuest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "quests"] })
      setDeleteTarget(null)
      notify(isId ? "Quest dihapus." : "Quest deleted.", "info")
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : t.common.errorGeneric, "error")
    }
  })

  const createBuildMutation = useMutation({
    mutationFn: () => {
      const cutoffUtcIso = parseDatetimeLocalUtcIso(buildForm.cutoffUtcLocal)
      if (!cutoffUtcIso) {
        throw new Error(
          isId
            ? "Masukkan tanggal & jam cutoff UTC yang valid."
            : "Enter a valid UTC cutoff date & time."
        )
      }
      const cleanSlug = slugifyQuest(buildForm.slug)
      const horizon = Number(buildForm.horizonMinutes)
      return questsApi.admin.createBuildRequest({
        symbol: buildForm.symbol.trim().toUpperCase(),
        cutoffUtc: cutoffUtcIso,
        horizonMinutes: Number.isInteger(horizon) ? horizon : 240,
        title: buildForm.title.trim(),
        slug: cleanSlug,
        kind: buildForm.kind,
        mentorNote: buildForm.mentorNote.trim() || null
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "quest-build-requests"] })
      setBuildForm((prev) => ({
        ...prev,
        title: "",
        slug: "",
        mentorNote: ""
      }))
      notify(
        isId
          ? "Permintaan build skenario ditambahkan ke antrean."
          : "Custom scenario build request queued.",
        "success"
      )
    },
    onError: (err) => {
      notify(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : t.common.errorGeneric,
        "error"
      )
    }
  })

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault()
    if (!inspectQuestId || !editForm) return
    let closesAtIso: string | null = null
    if (editForm.closesAt.trim().length > 0) {
      closesAtIso = parseDatetimeLocalUtcIso(editForm.closesAt)
      if (!closesAtIso) {
        notify(
          isId ? "Format Closes At (UTC) tidak valid." : "Invalid Closes At (UTC) timestamp.",
          "error"
        )
        return
      }
    }
    updateMutation.mutate(
      {
        id: inspectQuestId,
        patch: {
          title: editForm.title.trim(),
          slug: slugifyQuest(editForm.slug),
          status: editForm.status,
          visibility: editForm.visibility,
          difficulty: editForm.difficulty,
          activeDateKey: editForm.activeDateKey.trim() || null,
          closesAt: closesAtIso,
          embedEnabled: editForm.embedEnabled,
          embedAllowedOrigins: parseOriginsText(editForm.embedAllowedOriginsText),
          optimalRegime: editForm.optimalRegime,
          mentorNote: editForm.mentorNote.trim() || null
        }
      },
      {
        onSuccess: () => {
          setInspectQuestId(null)
          setEditForm(null)
        }
      }
    )
  }

  const handleCopyEmbedSnippet = async (item: AdminQuestListItemDto) => {
    const snippet = buildEmbedIframeSnippet(window.location.origin, item.slug, "dark")
    try {
      await navigator.clipboard.writeText(snippet)
      setCopiedEmbedId(item.id)
      notify(isId ? "Snippet iframe disalin." : "Iframe snippet copied.", "success")
      window.setTimeout(() => {
        setCopiedEmbedId((prev) => (prev === item.id ? null : prev))
      }, 2000)
    } catch {
      notify(isId ? "Gagal menyalin snippet." : "Failed to copy snippet.", "error")
    }
  }

  const quests = questsQuery.data?.quests ?? []
  const buildRequests = buildRequestsQuery.data?.buildRequests ?? []

  const funnelQuestOptions = useMemo(
    () =>
      allQuests.map((q) => ({
        value: q.id,
        label: `${q.title} (${q.slug})`
      })),
    [allQuests]
  )

  return (
    <div className="space-y-6">
      <BlurFade>
        <MagicPageHeader
          eyebrow="ΦARK · QUEST CURATOR DESK"
          title={isId ? "Kurasi & Operasi Chart Quest" : "Chart Quest Curator Desk"}
          description={
            isId
              ? "Tinjau antrean skenario harian & kampanye, atur kebijakan embed, bangun kampanye kustom on-demand, dan pantau funnel konversi."
              : "Curate daily & campaign scenarios, configure embed policies, queue on-demand custom builds, and monitor conversion funnels."
          }
          actions={
            <SegmentedTabs
              layoutId="admin-quests-tabs"
              ariaLabel="Admin quest tabs"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: "queue", label: isId ? "Antrean Quest" : "Quest Queue" },
                { value: "builder", label: isId ? "Kampanye Kustom" : "Campaign Builder" },
                { value: "funnel", label: isId ? "Funnel Marketing" : "Marketing Funnel" }
              ]}
            />
          }
        />
      </BlurFade>

      {activeTab === "queue" ? (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-3">
            <Field label={isId ? "Status" : "Status"}>
              <Select
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: "all", label: isId ? "Semua Status" : "All Statuses" },
                  { value: "draft", label: "Draft" },
                  { value: "approved", label: "Approved" },
                  { value: "scheduled", label: "Scheduled" },
                  { value: "published", label: "Published" },
                  { value: "archived", label: "Archived" }
                ]}
              />
            </Field>
            <Field label={isId ? "Jenis" : "Kind"}>
              <Select
                value={kindFilter}
                onChange={setKindFilter}
                options={[
                  { value: "all", label: isId ? "Semua Jenis" : "All Kinds" },
                  { value: "daily", label: "Daily" },
                  { value: "campaign", label: "Campaign" }
                ]}
              />
            </Field>
            <Field label={isId ? "Visibilitas" : "Visibility"}>
              <Select
                value={visibilityFilter}
                onChange={setVisibilityFilter}
                options={[
                  { value: "all", label: isId ? "Semua Visibilitas" : "All Visibilities" },
                  { value: "public", label: "Public" },
                  { value: "member_only", label: "Member Only" }
                ]}
              />
            </Field>
          </div>

          {questsQuery.isLoading ? (
            <SkeletonRows rows={5} label={t.common.loading} />
          ) : questsQuery.isError ? (
            <ErrorState
              message={t.common.errorGeneric}
              onRetry={() => questsQuery.refetch()}
              retryLabel={t.common.retry}
            />
          ) : quests.length === 0 ? (
            <EmptyState
              title={isId ? "Tidak Ada Quest di Filter Ini" : "No Quests Match These Filters"}
              description={
                isId
                  ? "Ubah filter status/jenis atau buat skenario kustom baru di tab Kampanye Kustom."
                  : "Adjust your filters or queue a new custom scenario in the Campaign Builder tab."
              }
              action={
                <Button size="sm" onClick={() => setActiveTab("builder")}>
                  <Plus size={14} aria-hidden="true" />
                  <span>{isId ? "Buat Kampanye Kustom" : "Open Campaign Builder"}</span>
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {quests.map((item) => {
                const canDelete = item.status === "draft" || item.status === "archived"
                return (
                  <MagicCard key={item.id} className="p-4 sm:p-5">
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={statusTone(item.status)}>{item.status.toUpperCase()}</Badge>
                          <Badge tone={item.kind === "campaign" ? "phi" : "neutral"}>
                            {item.kind}
                          </Badge>
                          <Badge tone="neutral">{item.visibility}</Badge>
                          <Badge tone={item.difficulty === "trap" ? "loss" : "neutral"}>
                            {item.difficulty}
                          </Badge>
                          {item.embedEnabled ? (
                            <Badge tone="profit">Embed ON</Badge>
                          ) : (
                            <Badge tone="neutral">Embed OFF</Badge>
                          )}
                          {item.activeDateKey ? (
                            <Badge tone="neutral" className="font-mono-num">
                              {item.activeDateKey}
                            </Badge>
                          ) : null}
                        </div>

                        <div>
                          <h3 className="phark-heading-sans text-base font-semibold text-[var(--ink-primary)]">
                            {item.title}
                          </h3>
                          <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                            /{item.slug} · {item.sessionLabel} · {item.htfTf}/{item.mtfTf}/{item.ltfTf}
                            {item.symbol ? ` · ${item.symbol}` : ""}
                          </p>
                        </div>

                        <div className="font-mono-num flex flex-wrap items-center gap-3 text-[11px] text-[var(--ink-secondary)]">
                          <span>
                            {isId ? "Percobaan" : "Attempts"}: {item.attemptCount}
                          </span>
                          <span>·</span>
                          <span>
                            Funnel: {item.funnelSummary.view}v → {item.funnelSummary.start}s →{" "}
                            {item.funnelSummary.submit}sub → {item.funnelSummary.claim}clm
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.status === "draft" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={updateMutation.isPending}
                            onClick={() =>
                              updateMutation.mutate({
                                id: item.id,
                                patch: { status: "approved" }
                              })
                            }
                            className="gap-1"
                          >
                            <CheckCircle size={14} aria-hidden="true" />
                            <span>{isId ? "Setujui" : "Approve"}</span>
                          </Button>
                        ) : null}

                        {item.status !== "published" ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={updateMutation.isPending}
                            onClick={() =>
                              updateMutation.mutate({
                                id: item.id,
                                patch: { status: "published" }
                              })
                            }
                            className="gap-1"
                          >
                            <RocketLaunch size={14} aria-hidden="true" />
                            <span>{isId ? "Publikasikan" : "Publish"}</span>
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={updateMutation.isPending}
                            onClick={() =>
                              updateMutation.mutate({
                                id: item.id,
                                patch: { status: "archived" }
                              })
                            }
                            className="gap-1"
                          >
                            <Archive size={14} aria-hidden="true" />
                            <span>{isId ? "Arsipkan" : "Archive"}</span>
                          </Button>
                        )}

                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => setInspectQuestId(item.id)}
                          className="gap-1"
                        >
                          <Eye size={14} aria-hidden="true" />
                          <span>{isId ? "Preview & Edit" : "Preview & Edit"}</span>
                        </Button>

                        {item.embedEnabled ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleCopyEmbedSnippet(item)}
                            className="gap-1"
                          >
                            {copiedEmbedId === item.id ? (
                              <Check size={14} aria-hidden="true" />
                            ) : (
                              <Code size={14} aria-hidden="true" />
                            )}
                            <span>Embed</span>
                          </Button>
                        ) : null}

                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setFunnelDrawerQuest(item)}
                          className="gap-1"
                        >
                          <ChartBar size={14} aria-hidden="true" />
                          <span>Funnel</span>
                        </Button>

                        {canDelete ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={isId ? "Hapus Quest" : "Delete Quest"}
                            className="text-[var(--semantic-loss)] hover:bg-[var(--semantic-loss-soft)]"
                          >
                            <Trash size={14} aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </MagicCard>
                )
              })}
            </div>
          )}
        </div>
      ) : activeTab === "builder" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <MagicCard className="p-5 lg:col-span-5">
            <div className="border-b border-[var(--border-subtle)] pb-3">
              <p className="font-mono-num text-[11px] font-medium tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                ON-DEMAND GENERATOR
              </p>
              <h2 className="phark-heading-sans mt-0.5 text-base font-semibold text-[var(--ink-primary)]">
                {isId ? "Bangun Kampanye Quest Kustom" : "Create Custom Campaign Build"}
              </h2>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                createBuildMutation.mutate()
              }}
              className="mt-4 space-y-3.5"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={isId ? "Simbol Instrumen" : "Symbol"} required>
                  <Input
                    required
                    value={buildForm.symbol}
                    onChange={(e) =>
                      setBuildForm((p) => ({ ...p, symbol: e.target.value.toUpperCase() }))
                    }
                    placeholder="XAUUSD"
                  />
                </Field>
                <Field label={isId ? "Jenis Quest" : "Kind"}>
                  <Select
                    value={buildForm.kind}
                    onChange={(val) => setBuildForm((p) => ({ ...p, kind: val as QuestKind }))}
                    options={[
                      { value: "campaign", label: "Campaign" },
                      { value: "daily", label: "Daily" }
                    ]}
                  />
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Cutoff UTC" required>
                  <Input
                    type="datetime-local"
                    required
                    value={buildForm.cutoffUtcLocal}
                    onChange={(e) =>
                      setBuildForm((p) => ({ ...p, cutoffUtcLocal: e.target.value }))
                    }
                  />
                </Field>
                <Field label={isId ? "Horizon (Menit)" : "Horizon (Minutes)"} required>
                  <Input
                    type="number"
                    min={15}
                    max={4320}
                    required
                    value={buildForm.horizonMinutes}
                    onChange={(e) =>
                      setBuildForm((p) => ({ ...p, horizonMinutes: e.target.value }))
                    }
                  />
                </Field>
              </div>

              <Field label={isId ? "Judul Skenario" : "Scenario Title"} required>
                <Input
                  required
                  value={buildForm.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value
                    setBuildForm((p) => ({
                      ...p,
                      title: nextTitle,
                      slug: p.slug ? p.slug : slugifyQuest(nextTitle)
                    }))
                  }}
                  placeholder={isId ? "NY Open Sweep — CPI Reversal" : "NY Open Sweep — CPI Reversal"}
                />
              </Field>

              <Field label="Slug" required>
                <div className="flex gap-2">
                  <Input
                    required
                    value={buildForm.slug}
                    onChange={(e) =>
                      setBuildForm((p) => ({ ...p, slug: sanitizeSlugInput(e.target.value) }))
                    }
                    onBlur={() =>
                      setBuildForm((p) => ({ ...p, slug: slugifyQuest(p.slug) }))
                    }
                    placeholder="ny-open-sweep-cpi"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setBuildForm((p) => ({
                        ...p,
                        slug: slugifyQuest(p.title || p.symbol)
                      }))
                    }
                  >
                    Auto
                  </Button>
                </div>
              </Field>

              <Field label={isId ? "Catatan Mentor (Opsional)" : "Mentor Note (Optional)"}>
                <Textarea
                  rows={3}
                  maxLength={2000}
                  value={buildForm.mentorNote}
                  onChange={(e) => setBuildForm((p) => ({ ...p, mentorNote: e.target.value }))}
                  placeholder={
                    isId
                      ? "Tulis konteks debrief yang dibuka setelah trader submit..."
                      : "Write debrief notes unlocked after submission..."
                  }
                />
              </Field>

              <ShimmerButton
                type="submit"
                disabled={createBuildMutation.isPending}
                className="w-full"
              >
                <PaperPlaneTilt size={15} weight="fill" aria-hidden="true" />
                <span>
                  {createBuildMutation.isPending
                    ? t.common.loading
                    : isId
                      ? "Antrekan Build Skenario"
                      : "Queue Scenario Build"}
                </span>
              </ShimmerButton>
            </form>
          </MagicCard>

          <MagicCard className="p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <p className="font-mono-num text-[11px] font-medium tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                  LIVE BUILD QUEUE
                </p>
                <h2 className="phark-heading-sans mt-0.5 text-base font-semibold text-[var(--ink-primary)]">
                  {isId ? "Status Build Skenario" : "Build Request Status"}
                </h2>
              </div>
              <Badge tone="neutral" className="font-mono-num">
                {buildRequests.length}
              </Badge>
            </div>

            {buildRequestsQuery.isLoading ? (
              <div className="mt-4">
                <SkeletonRows rows={4} label={t.common.loading} />
              </div>
            ) : buildRequests.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--ink-muted)]">
                {isId
                  ? "Belum ada permintaan build skenario kustom."
                  : "No custom build requests queued yet."}
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {buildRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={buildStatusTone(req.status)}>{req.status.toUpperCase()}</Badge>
                        <span className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                          {req.symbol}
                        </span>
                        <span className="text-xs font-medium text-[var(--ink-primary)]">
                          {req.title}
                        </span>
                      </div>
                      {req.scenarioId ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setActiveTab("queue")
                            setInspectQuestId(req.scenarioId)
                          }}
                        >
                          {isId ? "Buka Draft" : "Inspect Draft"}
                        </Button>
                      ) : null}
                    </div>
                    <p className="font-mono-num mt-1.5 text-[11px] text-[var(--ink-muted)]">
                      /{req.slug} · Cutoff {new Date(req.cutoffUtc).toISOString().slice(0, 16)} UTC ·{" "}
                      {req.horizonMinutes}m
                    </p>
                    {req.errorMessage ? (
                      <p className="mt-1.5 text-xs text-[var(--semantic-loss)]">
                        {req.errorMessage}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </MagicCard>
        </div>
      ) : (
        <MagicCard className="space-y-5 p-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <p className="font-mono-num text-[11px] font-medium tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                CONVERSION TELEMETRY
              </p>
              <h2 className="phark-heading-sans mt-0.5 text-base font-semibold text-[var(--ink-primary)]">
                {isId ? "Funnel Akuisisi & Embed Host" : "Acquisition Funnel & Embed Attribution"}
              </h2>
            </div>
            <div className="w-full sm:w-80">
              <Field label={isId ? "Pilih Quest" : "Select Quest"}>
                <Select
                  value={selectedFunnelQuestId}
                  onChange={setSelectedFunnelQuestId}
                  options={
                    funnelQuestOptions.length > 0
                      ? funnelQuestOptions
                      : [{ value: "", label: isId ? "Belum ada quest" : "No quests" }]
                  }
                />
              </Field>
            </div>
          </div>

          {!selectedFunnelQuestId ? (
            <p className="py-8 text-center text-xs text-[var(--ink-muted)]">
              {isId ? "Pilih quest untuk melihat analitik funnel." : "Select a quest to view funnel analytics."}
            </p>
          ) : funnelQuery.isLoading ? (
            <SkeletonRows rows={4} label={t.common.loading} />
          ) : funnelQuery.isError || !funnelQuery.data ? (
            <ErrorState
              message={t.common.errorGeneric}
              onRetry={() => funnelQuery.refetch()}
              retryLabel={t.common.retry}
            />
          ) : (
            <FunnelPanelContent
              counts={funnelQuery.data.byEventType}
              byHost={funnelQuery.data.byEmbedHost}
              totalEvents={funnelQuery.data.totalEvents}
              isId={isId}
            />
          )}
        </MagicCard>
      )}

      <Modal
        open={Boolean(inspectQuestId)}
        onClose={() => {
          setInspectQuestId(null)
          setEditForm(null)
        }}
        title={isId ? "Preview & Edit Quest" : "Preview & Edit Quest"}
        maxWidth="sm:max-w-4xl"
      >
        <div className="space-y-5">
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)] p-3.5 text-xs text-[var(--ink-primary)]">
            <Warning
              size={18}
              weight="fill"
              className="mt-0.5 shrink-0 text-[var(--accent-phi)]"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              {isId
                ? "Peringatan Kurator: Membuka preview skenario aktif mencatat akses kurator secara otomatis dan mengecualikan akunmu dari Papan Skor Resmi serta perolehan ΦP pada quest ini."
                : "Curator Spoiler Notice: Previewing a live quest automatically records a curator view and excludes your account from the Official Leaderboard and ΦP rewards for this quest."}
            </p>
          </div>

          {detailQuery.isLoading ? (
            <SkeletonRows rows={5} label={t.common.loading} />
          ) : detailQuery.isError ? (
            <ErrorState
              message={
                detailQuery.error instanceof ApiError
                  ? detailQuery.error.message
                  : t.common.errorGeneric
              }
              onRetry={() => detailQuery.refetch()}
              retryLabel={t.common.retry}
            />
          ) : !detailQuery.data || !editForm ? (
            <SkeletonRows rows={5} label={t.common.loading} />
          ) : (
            <div className="space-y-5">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                <div className="flex flex-wrap items-center gap-3 font-mono-num">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {detailQuery.data.quest.sealedPayload.symbol}
                  </span>
                  <Badge tone="phi">{detailQuery.data.quest.sealedPayload.assetClass}</Badge>
                  <span className="text-[var(--ink-secondary)]">
                    {detailQuery.data.quest.sealedPayload.regimeTag}
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    Future LTF bars: {detailQuery.data.quest.sealedPayload.futureLtfBars.length}
                  </span>
                </div>
              </div>

              <BlindMtfChart
                blind={detailQuery.data.quest.blindPayload}
                theme={theme}
                locale={locale}
                activeTf={previewTf}
                viewedTfs={["htf", "mtf", "ltf"]}
                onSelectTf={setPreviewTf}
                interactiveLevels={false}
                replayBars={detailQuery.data.quest.sealedPayload.futureLtfBars}
                replayIndex={detailQuery.data.quest.sealedPayload.futureLtfBars.length}
                compact
              />

              <form onSubmit={handleSaveEdit} className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={isId ? "Judul" : "Title"} required>
                    <Input
                      required
                      value={editForm.title}
                      onChange={(e) => setEditForm((p) => (p ? { ...p, title: e.target.value } : p))}
                    />
                  </Field>
                  <Field label="Slug" required>
                    <Input
                      required
                      value={editForm.slug}
                      onChange={(e) =>
                        setEditForm((p) =>
                          p ? { ...p, slug: sanitizeSlugInput(e.target.value) } : p
                        )
                      }
                      onBlur={() =>
                        setEditForm((p) => (p ? { ...p, slug: slugifyQuest(p.slug) } : p))
                      }
                    />
                  </Field>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Status">
                    <Select
                      value={editForm.status}
                      onChange={(val) =>
                        setEditForm((p) => (p ? { ...p, status: val as QuestStatus } : p))
                      }
                      options={[
                        { value: "draft", label: "Draft" },
                        { value: "approved", label: "Approved" },
                        { value: "scheduled", label: "Scheduled" },
                        { value: "published", label: "Published" },
                        { value: "archived", label: "Archived" }
                      ]}
                    />
                  </Field>
                  <Field label={isId ? "Visibilitas" : "Visibility"}>
                    <Select
                      value={editForm.visibility}
                      onChange={(val) =>
                        setEditForm((p) => (p ? { ...p, visibility: val as QuestVisibility } : p))
                      }
                      options={[
                        { value: "public", label: "Public" },
                        { value: "member_only", label: "Member Only" }
                      ]}
                    />
                  </Field>
                  <Field label={isId ? "Kesulitan" : "Difficulty"}>
                    <Select
                      value={editForm.difficulty}
                      onChange={(val) =>
                        setEditForm((p) => (p ? { ...p, difficulty: val as QuestDifficulty } : p))
                      }
                      options={[
                        { value: "standard", label: "Standard" },
                        { value: "advanced", label: "Advanced" },
                        { value: "trap", label: "Trap" }
                      ]}
                    />
                  </Field>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Active Date Key (YYYY-MM-DD)">
                    <Input
                      value={editForm.activeDateKey}
                      onChange={(e) =>
                        setEditForm((p) => (p ? { ...p, activeDateKey: e.target.value } : p))
                      }
                      placeholder="2026-06-15"
                    />
                  </Field>
                  <Field label="Closes At (UTC)">
                    <Input
                      type="datetime-local"
                      value={editForm.closesAt}
                      onChange={(e) =>
                        setEditForm((p) => (p ? { ...p, closesAt: e.target.value } : p))
                      }
                    />
                  </Field>
                  <Field label={isId ? "Rezim Optimal" : "Optimal Regime"}>
                    <Select
                      value={editForm.optimalRegime}
                      onChange={(val) =>
                        setEditForm((p) =>
                          p ? { ...p, optimalRegime: val as QuestOptimalRegime } : p
                        )
                      }
                      options={[
                        { value: "directional_long", label: "Directional Long" },
                        { value: "directional_short", label: "Directional Short" },
                        { value: "no_trade_trap", label: "No-Trade Trap" }
                      ]}
                    />
                  </Field>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-3">
                  <Switch
                    checked={editForm.embedEnabled}
                    onChange={(checked) =>
                      setEditForm((p) => (p ? { ...p, embedEnabled: checked } : p))
                    }
                    label={isId ? "Aktifkan Embed Iframe Publik" : "Enable Public Iframe Embed"}
                    description={
                      isId
                        ? "Izinkan quest disematkan melalui /embed/q/:slug tanpa cookie."
                        : "Allow embedding via stateless /embed/q/:slug iframe."
                    }
                  />
                  <Field
                    label={
                      isId
                        ? "Embed Allowed Origins (Opsional, 1 HTTPS origin per baris)"
                        : "Embed Allowed Origins (Optional, one HTTPS origin per line)"
                    }
                  >
                    <Textarea
                      rows={2}
                      value={editForm.embedAllowedOriginsText}
                      onChange={(e) =>
                        setEditForm((p) =>
                          p ? { ...p, embedAllowedOriginsText: e.target.value } : p
                        )
                      }
                      placeholder="https://blog.example.com"
                    />
                  </Field>
                </div>

                <Field label={isId ? "Catatan Mentor (Debrief)" : "Mentor Note (Debrief)"}>
                  <Textarea
                    rows={3}
                    maxLength={2000}
                    value={editForm.mentorNote}
                    onChange={(e) =>
                      setEditForm((p) => (p ? { ...p, mentorNote: e.target.value } : p))
                    }
                  />
                </Field>

                <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setInspectQuestId(null)
                      setEditForm(null)
                    }}
                  >
                    {t.common.cancel}
                  </Button>
                  <Button type="submit" disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? t.common.loading : t.common.save}
                  </Button>
                </div>
              </form>
            </div>
          )}
        </div>
      </Modal>

      <SlideOver
        open={Boolean(funnelDrawerQuest)}
        onClose={() => setFunnelDrawerQuest(null)}
        title={
          funnelDrawerQuest
            ? `Funnel · ${funnelDrawerQuest.title}`
            : isId
              ? "Analitik Funnel"
              : "Funnel Analytics"
        }
      >
        {funnelQuery.isLoading ? (
          <SkeletonRows rows={4} label={t.common.loading} />
        ) : funnelQuery.isError || !funnelQuery.data ? (
          <ErrorState
            message={t.common.errorGeneric}
            onRetry={() => funnelQuery.refetch()}
            retryLabel={t.common.retry}
          />
        ) : (
          <FunnelPanelContent
            counts={funnelQuery.data.byEventType}
            byHost={funnelQuery.data.byEmbedHost}
            totalEvents={funnelQuery.data.totalEvents}
            isId={isId}
          />
        )}
      </SlideOver>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={isId ? "Hapus Quest Ini?" : "Delete This Quest?"}
        description={
          isId
            ? `Quest "${deleteTarget?.title ?? ""}" (status ${deleteTarget?.status ?? ""}) akan dihapus permanen.`
            : `Quest "${deleteTarget?.title ?? ""}" (${deleteTarget?.status ?? ""}) will be permanently deleted.`
        }
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
