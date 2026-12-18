import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowRight,
  BookmarkSimple,
  CheckCircle,
  Images,
  ListChecks,
  PencilSimple,
  Plus,
  Trash,
  UploadSimple
} from "@phosphor-icons/react"
import {
  ASSET_CLASSES,
  formatAssetClassLabel,
  type AssetClass,
  type PlanChartItem
} from "@phark/shared"
import { api, ApiError, type PlaybookRecord } from "../lib/api"
import { useApp } from "../lib/context"
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  Select,
  SkeletonRows,
  Textarea
} from "../components/ui/Primitives"
import {
  BlurFade,
  MagicCard,
  MagicPageHeader,
  ShimmerButton
} from "../components/magic/MagicPrimitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"

const PLAYBOOK_TEMPLATES = [
  {
    name: "Q2 Sweep + M5 CISD",
    setupType: "Quarterly Theory · PO3",
    assetClass: "indices" as AssetClass,
    summary: "Entry setelah manipulasi Q2 menyapu likuiditas sesi sebelumnya diikuti perubahan struktur M5.",
    entryCriteria:
      "1. HTF bias jelas searah Weekly/Daily DOL.\n2. Q2 melakukan sweep PDH/PDL atau London High/Low.\n3. Terbentuk SMT antar NQ & ES.\n4. M5/M15 CISD + FVG entry di dalam NY AM Killzone.",
    invalidationRules: "Tutup body candle M15 di luar titik sweep Q2 atau terjadi rilis Red Folder News mendadak.",
    checklistItems: [
      "HTF Daily/H4 bias searah draw on liquidity",
      "Sweep likuiditas terjadi di window Q2 / Killzone",
      "Konfirmasi SMT divergence atau displacement kuat",
      "M5 CISD valid dengan RR minimal 1:2",
      "Tidak ada Red Folder News dalam 15 menit"
    ]
  },
  {
    name: "NY Open MMXM Continuation",
    setupType: "MMXM · Time & Price",
    assetClass: "indices" as AssetClass,
    summary: "Model kelanjutan fase distribusi/akumulasi MMXM di pembukaan New York 09:30 ET.",
    entryCriteria:
      "1. Smart Money Reversal sudah terjadi di London/Pre-NY.\n2. Harga retrace ke OTE / Orderblock pada NY Open 09:30 ET.\n3. Ekspansi menuju opposing liquidity pool.",
    invalidationRules: "Harga menembus kembali level SMR atau kehilangan momentum di akhir NY AM.",
    checklistItems: [
      "Fase MMXM sudah jelas (SMR terkonfirmasi)",
      "Retracement masuk area discount/premium",
      "Entry di jendela waktu NY Open 09:30–11:00 ET",
      "Target likuiditas opposing jelas"
    ]
  },
  {
    name: "CRT Reversal",
    setupType: "Candle Range Theory",
    assetClass: "commodities" as AssetClass,
    summary: "Purge satu sisi range candle HTF (H4/D1) lalu ekspansi menuju sisi berlawanan.",
    entryCriteria:
      "1. Tandai High/Low candle referensi H4/D1.\n2. Candle berikutnya melakukan turtle soup / purge wick di luar range lalu close kembali di dalam range.\n3. Entry LTF pada retest breaker/FVG.",
    invalidationRules: "Candle H4 close penuh di luar ekstrem range tanpa penolakan.",
    checklistItems: [
      "Range candle referensi H4/D1 sudah jelas",
      "Purge terjadi pada level key level HTF",
      "Close kembali ke dalam range terkonfirmasi",
      "Stop loss diletakkan aman di balik wick purge"
    ]
  }
] as const

interface PlaybookFormState {
  id: string | null
  name: string
  setupType: string
  assetClass: AssetClass | ""
  summary: string
  entryCriteria: string
  invalidationRules: string
  checklistItems: string[]
  exampleCharts: PlanChartItem[]
}

const EMPTY_FORM: PlaybookFormState = {
  id: null,
  name: "",
  setupType: "",
  assetClass: "indices",
  summary: "",
  entryCriteria: "",
  invalidationRules: "",
  checklistItems: [""],
  exampleCharts: []
}

export function PlaybooksPage() {
  const { locale, t } = useApp()
  const isId = locale === "id"
  const { notify } = useToast()
  const queryClient = useQueryClient()

  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState<PlaybookFormState>(EMPTY_FORM)
  const [uploadingChart, setUploadingChart] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<PlaybookRecord | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const playbooksQuery = useQuery({
    queryKey: ["playbooks"],
    queryFn: () => api.playbooks.list(),
    staleTime: 30_000
  })

  const saveMutation = useMutation({
    mutationFn: ({
      editingId,
      payload
    }: {
      editingId: string | null
      payload: {
        name: string
        setupType: string | null
        assetClass: AssetClass | null
        summary: string | null
        entryCriteria: string
        invalidationRules: string | null
        checklistItems: string[]
        exampleCharts: PlanChartItem[]
      }
    }) =>
      editingId ? api.playbooks.update(editingId, payload) : api.playbooks.create(payload),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ["playbooks"] })
      setModalOpen(false)
      notify(
        vars.editingId
          ? isId
            ? "Playbook diperbarui."
            : "Playbook updated."
          : isId
            ? "Playbook baru disimpan."
            : "Playbook created.",
        "success"
      )
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : t.common.errorGeneric, "error")
    }
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.playbooks.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["playbooks"] })
      setDeleteTarget(null)
      notify(isId ? "Playbook dihapus." : "Playbook deleted.", "info")
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const openCreate = (template?: (typeof PLAYBOOK_TEMPLATES)[number]) => {
    if (template) {
      setForm({
        id: null,
        name: template.name,
        setupType: template.setupType,
        assetClass: template.assetClass,
        summary: template.summary,
        entryCriteria: template.entryCriteria,
        invalidationRules: template.invalidationRules,
        checklistItems: [...template.checklistItems],
        exampleCharts: []
      })
    } else {
      setForm(EMPTY_FORM)
    }
    setModalOpen(true)
  }

  const openEdit = (pb: PlaybookRecord) => {
    setForm({
      id: pb.id,
      name: pb.name,
      setupType: pb.setupType ?? "",
      assetClass: pb.assetClass ?? "",
      summary: pb.summary ?? "",
      entryCriteria: pb.entryCriteria,
      invalidationRules: pb.invalidationRules ?? "",
      checklistItems: pb.checklistItems.length > 0 ? [...pb.checklistItems] : [""],
      exampleCharts: pb.exampleCharts ?? []
    })
    setModalOpen(true)
  }

  const handleUploadExampleCharts = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const remainingSlots = Math.max(0, 6 - form.exampleCharts.length)
    if (remainingSlots === 0) {
      notify(isId ? "Maksimal 6 contoh chart per playbook." : "Maximum 6 example charts per playbook.", "info")
      return
    }
    const valid = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, remainingSlots)
    if (valid.length === 0) {
      notify(isId ? "Pilih file gambar yang valid." : "Please select valid image files.", "error")
      return
    }
    setUploadingChart(true)
    try {
      const res = await api.media.uploadCharts(valid)
      setForm((prev) => ({
        ...prev,
        exampleCharts: [
          ...prev.exampleCharts,
          ...res.charts.map((c) => ({
            imageUrl: c.imageUrl,
            thumbUrl: c.thumbUrl,
            width: c.width,
            height: c.height,
            timeframe: "Ideal"
          }))
        ].slice(0, 6)
      }))
      notify(isId ? "Chart contoh ditambahkan." : "Example chart uploaded.", "success")
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : isId
            ? "Gagal unggah chart."
            : "Failed to upload chart."
      notify(msg, "error")
    } finally {
      setUploadingChart(false)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const cleanName = form.name.trim()
    const cleanEntry = form.entryCriteria.trim()
    if (cleanName.length < 2) {
      notify(isId ? "Nama playbook minimal 2 karakter." : "Playbook name must be at least 2 characters.", "error")
      return
    }
    if (cleanEntry.length < 3) {
      notify(isId ? "Kriteria entry minimal 3 karakter." : "Entry criteria must be at least 3 characters.", "error")
      return
    }
    const dedupedChecklist = Array.from(
      new Set(form.checklistItems.map((s) => s.trim()).filter(Boolean))
    )
    saveMutation.mutate({
      editingId: form.id,
      payload: {
        name: cleanName,
        setupType: form.setupType.trim() || null,
        assetClass: (form.assetClass || null) as AssetClass | null,
        summary: form.summary.trim() || null,
        entryCriteria: cleanEntry,
        invalidationRules: form.invalidationRules.trim() || null,
        checklistItems: dedupedChecklist,
        exampleCharts: form.exampleCharts
      }
    })
  }

  const playbooks = playbooksQuery.data?.playbooks ?? []

  return (
    <div className="space-y-6">
      <BlurFade>
        <MagicPageHeader
          eyebrow="ΦARK · EXECUTION PLAYBOOKS"
          title={isId ? "Playbook & Model Setup" : "Playbooks & Setup Models"}
          description={
            isId
              ? "Standarkan model eksekusi dari kurikulum ke checklist pre-trade, lalu ukur winrate & expectancy tiap model secara otomatis."
              : "Standardize execution models into pre-trade checklists and track winrate, avg R, and expectancy per setup automatically."
          }
          actions={
            <ShimmerButton type="button" onClick={() => openCreate()}>
              <Plus size={15} aria-hidden="true" />
              <span>{isId ? "Buat Playbook" : "New Playbook"}</span>
            </ShimmerButton>
          }
        />
      </BlurFade>

      {playbooksQuery.isLoading ? (
        <SkeletonRows rows={4} label={isId ? "Memuat playbooks..." : "Loading playbooks..."} />
      ) : playbooksQuery.isError ? (
        <ErrorState
          message={isId ? "Gagal memuat daftar Playbook." : "Failed to load playbooks."}
          onRetry={() => playbooksQuery.refetch()}
          retryLabel={isId ? "Coba Lagi" : "Retry"}
        />
      ) : playbooks.length === 0 ? (
        <MagicCard className="space-y-6 p-6 sm:p-8">
          <EmptyState
            title={isId ? "Belum ada Playbook Setup" : "No Playbooks Defined Yet"}
            description={
              isId
                ? "Buat model setup pertamamu atau mulai dari salah satu template Time & Price di bawah."
                : "Create your first setup model or start from a Time & Price template below."
            }
            action={
              <Button type="button" variant="primary" size="sm" onClick={() => openCreate()}>
                <Plus size={14} aria-hidden="true" />
                <span>{isId ? "Buat Dari Kosong" : "Create From Scratch"}</span>
              </Button>
            }
          />

          <div className="grid gap-3 border-t border-[var(--border-subtle)] pt-5 md:grid-cols-3">
            {PLAYBOOK_TEMPLATES.map((tpl) => (
              <div
                key={tpl.name}
                className="flex flex-col justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
              >
                <div className="space-y-1.5">
                  <Badge tone="phi" className="font-mono-num">
                    {tpl.setupType}
                  </Badge>
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{tpl.name}</h3>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {tpl.summary}
                  </p>
                  <p className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                    {tpl.checklistItems.length} {isId ? "item checklist" : "checklist items"}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => openCreate(tpl)}
                  className="w-full justify-center"
                >
                  {isId ? "Gunakan Template" : "Use Template"}
                </Button>
              </div>
            ))}
          </div>
        </MagicCard>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {playbooks.map((pb) => {
              const isExpanded = expandedId === pb.id
              const positiveR = pb.stats.totalR > 0
              const negativeR = pb.stats.totalR < 0
              return (
                <MagicCard key={pb.id} className="flex flex-col justify-between gap-4 p-5">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                            {pb.name}
                          </h2>
                          {pb.setupType ? (
                            <Badge tone="phi" className="font-mono-num">
                              {pb.setupType}
                            </Badge>
                          ) : null}
                          {pb.assetClass ? (
                            <Badge tone="neutral">
                              {formatAssetClassLabel(pb.assetClass, locale)}
                            </Badge>
                          ) : null}
                        </div>
                        {pb.summary ? (
                          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                            {pb.summary}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(pb)}
                          aria-label={isId ? "Edit Playbook" : "Edit Playbook"}
                          className="rounded-sm p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        >
                          <PencilSimple size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(pb)}
                          aria-label={isId ? "Hapus Playbook" : "Delete Playbook"}
                          className="rounded-sm p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--semantic-loss-soft)] hover:text-[var(--semantic-loss)]"
                        >
                          <Trash size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-center sm:grid-cols-4">
                      <div>
                        <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                          Trades
                        </span>
                        <span className="font-mono-num mt-0.5 block text-sm font-semibold text-[var(--ink-primary)]">
                          {pb.stats.totalTrades}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                          Winrate
                        </span>
                        <span className="font-mono-num mt-0.5 block text-sm font-semibold text-[var(--ink-primary)]">
                          {pb.stats.winrate !== null ? `${pb.stats.winrate}%` : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                          Net R
                        </span>
                        <span
                          className={cn(
                            "font-mono-num mt-0.5 block text-sm font-semibold",
                            positiveR
                              ? "text-[var(--semantic-profit)]"
                              : negativeR
                                ? "text-[var(--semantic-loss)]"
                                : "text-[var(--ink-primary)]"
                          )}
                        >
                          {pb.stats.totalTrades > 0
                            ? `${pb.stats.totalR > 0 ? "+" : ""}${pb.stats.totalR.toFixed(2)}R`
                            : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                          Exp (R)
                        </span>
                        <span className="font-mono-num mt-0.5 block text-sm font-semibold text-[var(--accent-phi)]">
                          {pb.stats.expectancy !== null
                            ? `${pb.stats.expectancy > 0 ? "+" : ""}${pb.stats.expectancy.toFixed(2)}R`
                            : "—"}
                        </span>
                      </div>
                    </div>

                    {isExpanded ? (
                      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
                        <div>
                          <p className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                            {isId ? "Kriteria Entry" : "Entry Criteria"}
                          </p>
                          <p className="mt-1 whitespace-pre-line leading-relaxed text-[var(--ink-primary)]">
                            {pb.entryCriteria}
                          </p>
                        </div>
                        {pb.invalidationRules ? (
                          <div>
                            <p className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--semantic-loss)] uppercase">
                              {isId ? "Aturan Invalidasi" : "Invalidation Rules"}
                            </p>
                            <p className="mt-1 whitespace-pre-line leading-relaxed text-[var(--ink-secondary)]">
                              {pb.invalidationRules}
                            </p>
                          </div>
                        ) : null}
                        {pb.checklistItems.length > 0 ? (
                          <div>
                            <p className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                              Pre-Trade Checklist ({pb.checklistItems.length})
                            </p>
                            <ul className="mt-1.5 space-y-1">
                              {pb.checklistItems.map((item, idx) => (
                                <li key={idx} className="flex items-start gap-2 text-[var(--ink-secondary)]">
                                  <CheckCircle
                                    size={14}
                                    className="mt-0.5 shrink-0 text-[var(--accent-phi)]"
                                  />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                        {pb.exampleCharts.length > 0 ? (
                          <div className="grid grid-cols-2 gap-2">
                            {pb.exampleCharts.map((ch, idx) => (
                              <a
                                key={idx}
                                href={ch.imageUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="overflow-hidden rounded-md border border-[var(--border-subtle)]"
                              >
                                <img
                                  src={ch.thumbUrl || ch.imageUrl}
                                  alt={`${pb.name} chart ${idx + 1}`}
                                  className="h-32 w-full object-cover"
                                />
                              </a>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                    {(pb.questStudyCases?.length ?? 0) > 0 ? (
                      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                            <BookmarkSimple size={12} weight="fill" aria-hidden="true" />
                            <span>
                              {isId ? "Studi Kasus Quest" : "Quest Study Cases"} (
                              {pb.questStudyCases!.length})
                            </span>
                          </p>
                        </div>
                        <div className="space-y-2">
                          {(isExpanded
                            ? pb.questStudyCases!
                            : pb.questStudyCases!.slice(0, 2)
                          ).map((sc) => (
                            <div
                              key={sc.id}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
                                    {sc.symbol || sc.scenarioTitle}
                                  </span>
                                  {sc.regimeTag ? (
                                    <Badge tone="neutral">{sc.regimeTag}</Badge>
                                  ) : null}
                                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                                    {new Date(sc.createdAt).toLocaleDateString(
                                      isId ? "id-ID" : "en-US",
                                      { day: "2-digit", month: "short", year: "numeric" }
                                    )}
                                  </span>
                                </div>
                                <div className="font-mono-num flex items-center gap-2">
                                  <span
                                    className={cn(
                                      "font-semibold",
                                      sc.simulatedR > 0
                                        ? "text-[var(--semantic-profit)]"
                                        : sc.simulatedR < 0
                                          ? "text-[var(--semantic-loss)]"
                                          : "text-[var(--ink-secondary)]"
                                    )}
                                  >
                                    {sc.simulatedR > 0 ? "+" : ""}
                                    {sc.simulatedR.toFixed(2)}R
                                  </span>
                                  <span className="text-[11px] text-[var(--accent-phi)]">
                                    {sc.compositeScore}/100
                                  </span>
                                </div>
                              </div>
                              <p className="mt-1.5 whitespace-pre-line leading-relaxed text-[var(--ink-secondary)]">
                                {sc.lessonNote}
                              </p>
                              <div className="mt-2 flex items-center justify-between gap-2">
                                <span className="truncate text-[11px] text-[var(--ink-muted)]">
                                  {sc.scenarioTitle}
                                </span>
                                <Link
                                  to={`/app/quest/${encodeURIComponent(sc.scenarioSlug)}`}
                                  className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--accent-phi)] hover:underline"
                                >
                                  <span>{isId ? "Buka Quest" : "Open Quest"}</span>
                                  <ArrowRight size={11} aria-hidden="true" />
                                </Link>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="flex items-center gap-3 text-[11px] text-[var(--ink-muted)]">
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <ListChecks size={13} aria-hidden="true" />
                        {pb.checklistItems.length} {isId ? "checklist" : "checks"}
                      </span>
                      {(pb.questStudyCases?.length ?? 0) > 0 ? (
                        <span className="inline-flex items-center gap-1 font-mono-num text-[var(--accent-phi)]">
                          <BookmarkSimple size={13} weight="fill" aria-hidden="true" />
                          {pb.questStudyCases!.length}
                        </span>
                      ) : null}
                      {pb.exampleCharts.length > 0 ? (
                        <span className="inline-flex items-center gap-1 font-mono-num">
                          <Images size={13} aria-hidden="true" />
                          {pb.exampleCharts.length}
                        </span>
                      ) : null}
                      {pb.stats.onPlanPct !== null ? (
                        <span className="font-mono-num text-[var(--semantic-profit)]">
                          {pb.stats.onPlanPct}% On-Plan
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setExpandedId(isExpanded ? null : pb.id)}
                      >
                        {isExpanded
                          ? isId
                            ? "Tutup Detail"
                            : "Hide Details"
                          : isId
                            ? "Lihat Detail"
                            : "Inspect"}
                      </Button>
                      <Button asChild variant="secondary" size="sm" className="gap-1">
                        <Link to={`/app/journal/new?playbookId=${encodeURIComponent(pb.id)}`}>
                          <span>{isId ? "Catat Trade" : "Log Trade"}</span>
                          <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </MagicCard>
              )
            })}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          form.id
            ? isId
              ? "Edit Playbook Setup"
              : "Edit Playbook"
            : isId
              ? "Buat Playbook Setup Baru"
              : "Create New Playbook"
        }
        maxWidth="sm:max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={isId ? "Nama Model / Playbook" : "Playbook Name"} required>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Q2 Sweep + M5 CISD"
              />
            </Field>
            <Field label={isId ? "Kategori / Konsep" : "Setup Type"}>
              <Input
                value={form.setupType}
                onChange={(e) => setForm((p) => ({ ...p, setupType: e.target.value }))}
                placeholder="Quarterly Theory · PO3"
              />
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={isId ? "Kelas Aset Utama" : "Primary Asset Class"}>
              <Select
                value={form.assetClass}
                onChange={(val) => setForm((p) => ({ ...p, assetClass: val as AssetClass | "" }))}
                options={[
                  { value: "", label: isId ? "Semua Aset" : "All Asset Classes" },
                  ...ASSET_CLASSES.map((ac) => ({
                    value: ac,
                    label: formatAssetClassLabel(ac, locale)
                  }))
                ]}
              />
            </Field>
            <Field label={isId ? "Ringkasan Singkat" : "Short Summary"}>
              <Input
                value={form.summary}
                onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
                placeholder={isId ? "Kapan model ini dipakai..." : "When to deploy this setup..."}
              />
            </Field>
          </div>

          <Field label={isId ? "Aturan & Kriteria Entry" : "Entry Criteria"} required>
            <Textarea
              required
              rows={4}
              value={form.entryCriteria}
              onChange={(e) => setForm((p) => ({ ...p, entryCriteria: e.target.value }))}
              placeholder={
                isId
                  ? "Tulis syarat wajib sebelum entry (HTF bias, liquidity sweep, konfirmasi LTF)..."
                  : "Document mandatory conditions before entry..."
              }
            />
          </Field>

          <Field label={isId ? "Aturan Invalidasi" : "Invalidation Rules"}>
            <Textarea
              rows={2}
              value={form.invalidationRules}
              onChange={(e) => setForm((p) => ({ ...p, invalidationRules: e.target.value }))}
              placeholder={
                isId
                  ? "Kondisi yang membatalkan setup ini..."
                  : "Conditions that invalidate this setup..."
              }
            />
          </Field>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--ink-primary)]">
                Pre-Trade Checklist
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    checklistItems: [...p.checklistItems, ""]
                  }))
                }
                className="gap-1"
              >
                <Plus size={13} />
                <span>{isId ? "Tambah Poin" : "Add Item"}</span>
              </Button>
            </div>
            <div className="space-y-2">
              {form.checklistItems.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    value={item}
                    onChange={(e) => {
                      const val = e.target.value
                      setForm((p) => ({
                        ...p,
                        checklistItems: p.checklistItems.map((c, i) => (i === idx ? val : c))
                      }))
                    }}
                    placeholder={
                      isId ? `Syarat #${idx + 1} sebelum klik entry...` : `Condition #${idx + 1}...`
                    }
                  />
                  {form.checklistItems.length > 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          checklistItems: p.checklistItems.filter((_, i) => i !== idx)
                        }))
                      }
                      className="rounded-sm p-2 text-[var(--ink-muted)] hover:bg-[var(--semantic-loss-soft)] hover:text-[var(--semantic-loss)]"
                    >
                      <Trash size={14} />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--ink-primary)]">
                {isId ? "Contoh Chart Ideal (Opsional)" : "Ideal Example Charts (Optional)"}
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]">
                <UploadSimple size={13} />
                <span>
                  {uploadingChart
                    ? isId
                      ? "Mengunggah..."
                      : "Uploading..."
                    : isId
                      ? "Unggah Chart"
                      : "Upload Chart"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleUploadExampleCharts(e.target.files)
                    e.target.value = ""
                  }}
                />
              </label>
            </div>
            {form.exampleCharts.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {form.exampleCharts.map((c, idx) => (
                  <div
                    key={idx}
                    className="relative overflow-hidden rounded-md border border-[var(--border-subtle)]"
                  >
                    <img
                      src={c.thumbUrl || c.imageUrl}
                      alt={`Example ${idx + 1}`}
                      className="h-24 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          exampleCharts: p.exampleCharts.filter((_, i) => i !== idx)
                        }))
                      }
                      className="absolute top-1 right-1 rounded-sm bg-black/70 p-1 text-white"
                    >
                      <Trash size={12} />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {isId ? "Batal" : "Cancel"}
            </Button>
            <Button type="submit" disabled={saveMutation.isPending || uploadingChart}>
              {saveMutation.isPending
                ? t.common.loading
                : isId
                  ? "Simpan Playbook"
                  : "Save Playbook"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={isId ? "Hapus Playbook ini?" : "Delete this Playbook?"}
        description={
          isId
            ? `Playbook "${deleteTarget?.name ?? ""}" akan dihapus. Jurnal yang sudah tersimpan tetap aman.`
            : `Playbook "${deleteTarget?.name ?? ""}" will be deleted. Saved trade journals remain intact.`
        }
        confirmLabel={isId ? "Hapus" : "Delete"}
        cancelLabel={t.common.cancel}
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
