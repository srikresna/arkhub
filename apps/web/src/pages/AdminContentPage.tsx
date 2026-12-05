import { useEffect, useRef, useState, type FormEvent } from "react"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PencilSimple, Plus, Trash, UploadSimple } from "@phosphor-icons/react"
import type { AssetClass, LivePlatform, ResourceType } from "@phark/shared"
import { api } from "../lib/api"
import { useApp } from "../lib/context"
import { BlurFade, MagicCard, MagicPageHeader, ShimmerButton } from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  DateTimePicker,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  SegmentedTabs,
  Select,
  SkeletonRows,
  Textarea
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"

const DATE_FMT_ID = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric"
})

const DATE_FMT_EN = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric"
})

const TIME_FMT_24 = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
})

function formatSessionStamp(iso: string, locale: "id" | "en"): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "-"
  const datePart = (locale === "id" ? DATE_FMT_ID : DATE_FMT_EN).format(d)
  const timePart = TIME_FMT_24.format(d)
  return `${datePart} · ${timePart}`
}

export function AdminContentPage() {
  const { t, locale } = useApp()
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<"live" | "resources">("live")
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: "live" | "resources"; id: string; title: string } | null>(
    null
  )

  const [title, setTitle] = useState("")
  const [summary, setSummary] = useState("")
  const [mentorName, setMentorName] = useState("")
  const [startsAt, setStartsAt] = useState("")
  const [platform, setPlatform] = useState<LivePlatform>("discord_stage")
  const [joinUrl, setJoinUrl] = useState("")
  const [recordingUrl, setRecordingUrl] = useState("")

  const [resType, setResType] = useState<ResourceType>("article")
  const [category, setCategory] = useState("Playbook")
  const [assetClass, setAssetClass] = useState<string>("")
  const [contentMarkdown, setContentMarkdown] = useState("")
  const [externalUrl, setExternalUrl] = useState("")
  const [pdfFileUrl, setPdfFileUrl] = useState("")
  const [uploadingPdf, setUploadingPdf] = useState(false)
  const [announce, setAnnounce] = useState(true)
  const [allowedRoleIds, setAllowedRoleIds] = useState<string[]>([])
  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const rolesQuery = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => api.admin.listRoles(),
    staleTime: 60_000
  })
  const liveQuery = useQuery({
    queryKey: ["admin", "schedule"],
    queryFn: () => api.admin.listSchedule(),
    enabled: tab === "live",
    placeholderData: keepPreviousData,
    staleTime: 30_000
  })
  const resQuery = useQuery({
    queryKey: ["admin", "resources"],
    queryFn: () => api.admin.listResources(),
    enabled: tab === "resources",
    placeholderData: keepPreviousData,
    staleTime: 30_000
  })

  const saveLive = useMutation({
    mutationFn: (vars: {
      editId: string | null
      payload: {
        title: string
        description: string | null
        mentorName: string
        assetClass: AssetClass | null
        startsAt: string
        platform: LivePlatform
        joinUrl: string
        recordingUrl: string | null
        allowedRoleIds: string[]
      }
    }) =>
      vars.editId
        ? api.admin.updateSchedule(vars.editId, vars.payload)
        : api.admin.createSchedule(vars.payload),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "schedule"] })
      queryClient.invalidateQueries({ queryKey: ["schedule"] })
      setModalOpen(false)
      notify(
        vars.editId
          ? locale === "id"
            ? "Jadwal live diperbarui."
            : "Live session updated."
          : locale === "id"
            ? "Jadwal live dibuat & pengingat otomatis terjadwal."
            : "Live session created & reminders scheduled.",
        "success"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const saveResource = useMutation({
    mutationFn: (vars: {
      editId: string | null
      payload: {
        title: string
        summary: string | null
        type: ResourceType
        category: string
        assetClass: AssetClass | null
        contentMarkdown: string | null
        externalUrl: string | null
        fileUrl: string | null
        allowedRoleIds: string[]
        announceOnPublish: boolean
        isPublished: boolean
      }
    }) =>
      vars.editId
        ? api.admin.updateResource(vars.editId, vars.payload)
        : api.admin.createResource(vars.payload),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "resources"] })
      queryClient.invalidateQueries({ queryKey: ["resources"] })
      setModalOpen(false)
      notify(
        vars.editId
          ? locale === "id"
            ? "Materi diperbarui."
            : "Resource updated."
          : locale === "id"
            ? "Materi berhasil dipublikasikan."
            : "Resource published.",
        "success"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const deleteLive = useMutation({
    mutationFn: (id: string) => api.admin.deleteSchedule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "schedule"] })
      queryClient.invalidateQueries({ queryKey: ["schedule"] })
      setDeleteTarget(null)
      notify(locale === "id" ? "Jadwal live dihapus." : "Live session deleted.", "info")
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const deleteResource = useMutation({
    mutationFn: (id: string) => api.admin.deleteResource(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "resources"] })
      queryClient.invalidateQueries({ queryKey: ["resources"] })
      setDeleteTarget(null)
      notify(locale === "id" ? "Materi dihapus." : "Resource deleted.", "info")
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const handlePdfUpload = async (file: File) => {
    setUploadingPdf(true)
    try {
      const saved = await api.media.uploadPdf(file)
      if (!isMountedRef.current) return
      setPdfFileUrl(saved.fileUrl)
      notify(locale === "id" ? "PDF terunggah & terproteksi role." : "Protected PDF uploaded.", "success")
    } catch {
      if (!isMountedRef.current) return
      notify(locale === "id" ? "Gagal mengunggah PDF." : "PDF upload failed.", "error")
    } finally {
      if (isMountedRef.current) setUploadingPdf(false)
    }
  }

  const toggleRole = (id: string) => {
    setAllowedRoleIds((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]))
  }

  const handleOpenCreate = () => {
    setEditingId(null)
    setTitle("")
    setSummary("")
    setMentorName("")
    const defaultStart = new Date()
    defaultStart.setHours(20, 0, 0, 0)
    if (defaultStart.getTime() < Date.now()) {
      defaultStart.setDate(defaultStart.getDate() + 1)
    }
    setStartsAt(defaultStart.toISOString())
    setPlatform("discord_stage")
    setJoinUrl("")
    setRecordingUrl("")
    setResType("article")
    setCategory("Playbook")
    setAssetClass("")
    setContentMarkdown("")
    setExternalUrl("")
    setPdfFileUrl("")
    setAnnounce(true)
    setAllowedRoleIds([])
    setModalOpen(true)
  }

  const handleEditLive = (s: NonNullable<typeof liveQuery.data>["sessions"][number]) => {
    setTab("live")
    setEditingId(s.id)
    setTitle(s.title)
    setSummary(s.description ?? "")
    setMentorName(s.mentorName)
    setStartsAt(new Date(s.startsAt).toISOString())
    setPlatform(s.platform)
    setJoinUrl(s.joinUrl ?? "")
    setRecordingUrl(s.recordingUrl ?? "")
    setAssetClass(s.assetClass ?? "")
    setAllowedRoleIds(s.allowedRoleIds ?? [])
    setModalOpen(true)
  }

  const handleEditResource = (item: NonNullable<typeof resQuery.data>["resources"][number]) => {
    setTab("resources")
    setEditingId(item.id)
    setTitle(item.title)
    setSummary(item.summary ?? "")
    setResType(item.type)
    setCategory(item.category)
    setAssetClass(item.assetClass ?? "")
    setContentMarkdown(item.contentMarkdown ?? "")
    setExternalUrl(item.externalUrl ?? "")
    setPdfFileUrl(item.fileUrl ?? "")
    setAnnounce(false)
    setAllowedRoleIds(item.allowedRoleIds ?? [])
    setModalOpen(true)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (tab === "live") {
      if (saveLive.isPending) return
      const parsedStart = new Date(startsAt)
      if (!startsAt || Number.isNaN(parsedStart.getTime())) {
        notify(
          locale === "id" ? "Pilih tanggal dan jam mulai sesi live." : "Select a start date and time.",
          "error"
        )
        return
      }
      saveLive.mutate({
        editId: editingId,
        payload: {
          title: title.trim(),
          description: summary.trim() || null,
          mentorName: mentorName.trim(),
          assetClass: (assetClass || null) as AssetClass | null,
          startsAt: parsedStart.toISOString(),
          platform,
          joinUrl: joinUrl.trim(),
          recordingUrl: recordingUrl.trim() || null,
          allowedRoleIds
        }
      })
    } else {
      if (saveResource.isPending || uploadingPdf) return
      if (resType === "pdf" && !pdfFileUrl) {
        notify(
          locale === "id" ? "Unggah file PDF terlebih dahulu." : "Please upload a PDF file first.",
          "error"
        )
        return
      }
      saveResource.mutate({
        editId: editingId,
        payload: {
          title: title.trim(),
          summary: summary.trim() || null,
          type: resType,
          category: category.trim(),
          assetClass: (assetClass || null) as AssetClass | null,
          contentMarkdown: contentMarkdown.trim() || null,
          externalUrl: externalUrl.trim() || null,
          fileUrl: pdfFileUrl || null,
          allowedRoleIds,
          announceOnPublish: editingId ? false : announce,
          isPublished: true
        }
      })
    }
  }

  const roles = rolesQuery.data?.roles ?? []

  return (
    <BlurFade className="space-y-6">
      <MagicPageHeader
        eyebrow="ADMIN CRM · CONTENT MANAGER"
        title={t.admin.contentTitle}
        description={
          locale === "id"
            ? "Kelola jadwal live Telegram, Discord, & Google Meet serta katalog materi pembelajaran."
            : "Manage Telegram, Discord, & Google Meet live sessions and the member learning catalog."
        }
        actions={
          <>
            <SegmentedTabs
              layoutId="admin-content-tab"
              value={tab}
              onChange={setTab}
              options={[
                { value: "live", label: t.nav.schedule },
                { value: "resources", label: t.nav.library }
              ]}
            />
            <ShimmerButton onClick={handleOpenCreate}>
              <Plus size={16} aria-hidden="true" />
              <span>{tab === "live" ? t.admin.createLive : t.admin.createResource}</span>
            </ShimmerButton>
          </>
        }
      />

      {tab === "live" ? (
        liveQuery.isLoading ? (
          <SkeletonRows rows={4} label={t.common.loading} />
        ) : liveQuery.isError ? (
          <ErrorState
            message={t.common.errorGeneric}
            onRetry={() => liveQuery.refetch()}
            retryLabel={t.common.retry}
          />
        ) : (liveQuery.data?.sessions ?? []).length === 0 ? (
          <EmptyState
            title={locale === "id" ? "Belum ada jadwal sesi live" : "No live sessions created yet"}
            description={
              locale === "id"
                ? "Tambahkan jadwal sesi Telegram, Discord, atau Google Meet agar member menerima pengingat otomatis."
                : "Create a Telegram, Discord, or Google Meet session schedule so members receive automatic reminders."
            }
            action={
              <Button onClick={handleOpenCreate}>
                <Plus size={16} aria-hidden="true" />
                <span>{t.admin.createLive}</span>
              </Button>
            }
          />
        ) : (
          <MagicCard className="divide-y divide-[var(--border-subtle)] p-0">
            {(liveQuery.data?.sessions ?? []).map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                    {formatSessionStamp(s.startsAt, locale)} · {s.mentorName} ·{" "}
                    {s.platform.replace("_", " ").toUpperCase()}
                  </p>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">{s.title}</p>
                  {s.recordingUrl ? (
                    <Badge tone="profit" className="mt-1.5">
                      {locale === "id" ? "Rekaman Terlampir" : "Recording Attached"}
                    </Badge>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => handleEditLive(s)}>
                    <PencilSimple size={14} aria-hidden="true" />
                    <span>{t.common.edit}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${s.title}`}
                    onClick={() => setDeleteTarget({ kind: "live", id: s.id, title: s.title })}
                  >
                    <Trash size={15} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </MagicCard>
        )
      ) : resQuery.isLoading ? (
        <SkeletonRows rows={4} label={t.common.loading} />
      ) : resQuery.isError ? (
        <ErrorState
          message={t.common.errorGeneric}
          onRetry={() => resQuery.refetch()}
          retryLabel={t.common.retry}
        />
      ) : (resQuery.data?.resources ?? []).length === 0 ? (
        <EmptyState
          title={locale === "id" ? "Belum ada materi dipublikasikan" : "No trading resources published yet"}
          description={
            locale === "id"
              ? "Publikasikan playbook Markdown, rekaman video, atau PDF terproteksi untuk diakses oleh member."
              : "Publish Markdown playbooks, video links, or protected PDFs for your members."
          }
          action={
            <Button onClick={handleOpenCreate}>
              <Plus size={16} aria-hidden="true" />
              <span>{t.admin.createResource}</span>
            </Button>
          }
        />
      ) : (
        <MagicCard className="divide-y divide-[var(--border-subtle)] p-0">
          {(resQuery.data?.resources ?? []).map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">{item.type.toUpperCase()}</Badge>
                  <span className="text-xs text-[var(--ink-muted)]">{item.category}</span>
                </div>
                <p className="mt-1 font-semibold text-[var(--ink-primary)]">{item.title}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => handleEditResource(item)}>
                  <PencilSimple size={14} aria-hidden="true" />
                  <span>{t.common.edit}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Delete ${item.title}`}
                  onClick={() =>
                    setDeleteTarget({ kind: "resources", id: item.id, title: item.title })
                  }
                >
                  <Trash size={15} aria-hidden="true" />
                </Button>
              </div>
            </div>
          ))}
        </MagicCard>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingId
            ? `${t.common.edit}: ${title}`
            : tab === "live"
              ? t.admin.createLive
              : t.admin.createResource
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Title" htmlFor="c-title">
            <Input id="c-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>

          <Field label="Summary / Description" htmlFor="c-sum">
            <Textarea id="c-sum" value={summary} onChange={(e) => setSummary(e.target.value)} />
          </Field>

          {tab === "live" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Mentor / Host" htmlFor="l-mentor">
                  <Input
                    id="l-mentor"
                    required
                    value={mentorName}
                    onChange={(e) => setMentorName(e.target.value)}
                  />
                </Field>
                <Field label="Platform" htmlFor="l-platform">
                  <Select
                    id="l-platform"
                    value={platform}
                    onChange={(val) => setPlatform(val as LivePlatform)}
                    options={[
                      { value: "telegram", label: "Telegram Live" },
                      { value: "discord_stage", label: "Discord Stage" },
                      { value: "google_meet", label: "Google Meet" },
                      { value: "youtube_live", label: "YouTube Live" },
                      { value: "other", label: "Other" }
                    ]}
                  />
                </Field>
              </div>
              <Field label={locale === "id" ? "Waktu Mulai" : "Start Date & Time"} htmlFor="l-start">
                <DateTimePicker
                  id="l-start"
                  required
                  locale={locale}
                  value={startsAt}
                  onChange={setStartsAt}
                />
              </Field>
              <Field label="Join URL" htmlFor="l-join">
                <Input
                  id="l-join"
                  type="url"
                  required
                  placeholder="https://..."
                  value={joinUrl}
                  onChange={(e) => setJoinUrl(e.target.value)}
                />
              </Field>
              <Field label="Recording URL (optional, add after session ends)" htmlFor="l-rec">
                <Input
                  id="l-rec"
                  type="url"
                  placeholder="https://..."
                  value={recordingUrl}
                  onChange={(e) => setRecordingUrl(e.target.value)}
                />
              </Field>
            </>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Format" htmlFor="r-type">
                  <Select
                    id="r-type"
                    value={resType}
                    onChange={(val) => setResType(val as ResourceType)}
                    options={[
                      { value: "article", label: "Playbook (Markdown)" },
                      { value: "video", label: "Video Link" },
                      { value: "pdf", label: "PDF Document" }
                    ]}
                  />
                </Field>
                <Field label="Category" htmlFor="r-cat">
                  <Input
                    id="r-cat"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  />
                </Field>
                <Field label="Asset Class" htmlFor="r-asset">
                  <Select
                    id="r-asset"
                    value={assetClass}
                    onChange={setAssetClass}
                    options={[
                      { value: "", label: "All Futures" },
                      { value: "forex", label: "Forex Futures" },
                      { value: "commodities", label: "Commodities Futures" },
                      { value: "indices", label: "Indices Futures" },
                      { value: "crypto", label: "Crypto Futures" }
                    ]}
                  />
                </Field>
              </div>

              {resType === "article" ? (
                <Field label="Playbook Content (Markdown)" htmlFor="r-md">
                  <Textarea
                    id="r-md"
                    value={contentMarkdown}
                    onChange={(e) => setContentMarkdown(e.target.value)}
                    className="min-h-[160px]"
                  />
                </Field>
              ) : null}

              {resType === "video" ? (
                <Field label="Video URL (YouTube Unlisted / Vimeo)" htmlFor="r-vid">
                  <Input
                    id="r-vid"
                    type="url"
                    required
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                  />
                </Field>
              ) : null}

              {resType === "pdf" ? (
                <div className="space-y-2">
                  <label className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-xs font-medium">
                    <UploadSimple size={15} aria-hidden="true" />
                    <span>{uploadingPdf ? "Uploading PDF..." : "Upload Protected PDF (max 25MB)"}</span>
                    <input
                      type="file"
                      accept="application/pdf"
                      className="sr-only"
                      onChange={(e) => e.target.files?.[0] && handlePdfUpload(e.target.files[0])}
                    />
                  </label>
                  {pdfFileUrl ? (
                    <p className="font-mono-num text-xs text-[var(--semantic-profit)]">
                      Uploaded: {pdfFileUrl}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {!editingId ? (
                <Checkbox
                  checked={announce}
                  onChange={setAnnounce}
                  label={t.admin.announceOnPublish}
                />
              ) : null}
            </>
          )}

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[var(--ink-secondary)]">
              Allowed Roles (empty = accessible to all members)
            </span>
            <div className="flex flex-wrap gap-2">
              {roles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleRole(r.id)}
                  className={cn(
                    "h-8 rounded-lg border px-3 text-xs font-medium",
                    allowedRoleIds.includes(r.id)
                      ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
                  )}
                >
                  {r.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={saveLive.isPending || saveResource.isPending || uploadingPdf}>
              {saveLive.isPending || saveResource.isPending ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget ? `Delete "${deleteTarget.title}"?` : ""}
        description={
          locale === "id"
            ? "Item ini akan dihapus permanen dari katalog member."
            : "This item will be permanently removed from the member catalog."
        }
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        loading={deleteLive.isPending || deleteResource.isPending}
        onConfirm={() => {
          if (!deleteTarget) return
          if (deleteTarget.kind === "live") {
            deleteLive.mutate(deleteTarget.id)
          } else {
            deleteResource.mutate(deleteTarget.id)
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </BlurFade>
  )
}
